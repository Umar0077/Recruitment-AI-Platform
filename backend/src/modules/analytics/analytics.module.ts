import { Controller, Get, Module, Optional, Query } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { InterviewStatus, Prisma } from "@prisma/client";
import { Transform, Type } from "class-transformer";
import { IsBoolean, IsDateString, IsInt, IsOptional, Max, Min } from "class-validator";
import { PrismaService } from "../../database/prisma.service";
import { RequirePermissions } from "../../common/decorators";
import { PERMISSIONS } from "../../common/constants/permissions";
import { RECRUITMENT_STATUS_LABELS, RECRUITMENT_STATUS_ORDER } from "../../common/constants/recruitment";
import { AccessScope } from "../../common/access-scope";
import { Ctx, type RequestContext } from "../../common/http";
import type { EnvironmentVariables } from "../../config/env.validation";

class OverviewQueryDto {
  @ApiPropertyOptional({ format: "date-time" }) @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional({ format: "date-time" }) @IsOptional() @IsDateString() to?: string;
  /** Sample (seed) records are excluded by default in production and included elsewhere. */
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => value === true || value === "true") @IsBoolean() includeSample?: boolean;
}

class ActivityQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 52, default: 12 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(52) weeks = 12;
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => value === true || value === "true") @IsBoolean() includeSample?: boolean;
}

/** Aggregates only — counts and durations computed by SQL. No individual candidate data. */
@ApiTags("analytics")
@ApiBearerAuth()
@Controller("analytics")
export class AnalyticsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    @Optional() private readonly scope?: AccessScope,
  ) {}

  /** Scoped dashboard summary metrics computed by SQL. Respects RECRUITER_SCOPE=assigned. */
  @Get("summary")
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  async summary(@Ctx() ctx?: RequestContext) {
    const includeSample = this.config.get("NODE_ENV", { infer: true }) !== "production";
    const sample = includeSample ? {} : { isSample: false };
    const appScope = ctx?.user && this.scope ? this.scope.applicationWhere(ctx.user) : {};
    const scopedCandidateFilter: Prisma.CandidateWhereInput = {
      ...sample,
      deletedAt: null,
      ...(Object.keys(appScope).length ? { applications: { some: appScope } } : {}),
    };
    const scopedInterviewFilter: Prisma.InterviewSessionWhereInput = {
      ...sample,
      candidate: { deletedAt: null },
      ...(Object.keys(appScope).length ? { application: appScope } : {}),
    };

    const [candidates, completed, pending, selected, applications, activeInterviews, pendingInterviews, availableRecordings, totalUsers] =
      await Promise.all([
        this.prisma.candidate.count({ where: scopedCandidateFilter }),
        this.prisma.interviewSession.count({ where: { ...scopedInterviewFilter, status: "SUBMITTED" } }),
        this.prisma.hrReview.count({
          where: {
            status: { in: ["PENDING_REVIEW", "IN_REVIEW", "FURTHER_REVIEW_REQUIRED"] },
            application: { ...appScope, candidate: { deletedAt: null } },
            interviewSession: sample,
          },
        }),
        this.prisma.candidate.count({
          where: {
            ...sample,
            deletedAt: null,
            applications: {
              some: {
                ...appScope,
                status: { in: ["SELECTED", "OFFER_RELEASED", "OFFER_ACCEPTED", "DOCUMENTATION_ONBOARDING", "PRODUCTION_ONBOARDING", "JOINED"] },
              },
            },
          },
        }),
        this.prisma.application?.count
          ? this.prisma.application.count({ where: { ...appScope, candidate: { ...sample, deletedAt: null } } })
          : Promise.resolve(0),
        this.prisma.interviewSession.count({ where: { ...scopedInterviewFilter, status: { in: ["IN_PROGRESS", "INTERRUPTED"] } } }),
        this.prisma.interviewSession.count({ where: { ...scopedInterviewFilter, status: "PENDING" } }),
        this.prisma.interviewRecording?.count
          ? this.prisma.interviewRecording.count({
              where: {
                deletedAt: null,
                status: { in: ["UPLOADED", "INTERRUPTED_RECOVERED"] },
                session: {
                  candidate: { deletedAt: null },
                  ...(Object.keys(appScope).length ? { application: appScope } : {}),
                },
              },
            })
          : Promise.resolve(0),
        ctx?.user?.permissions.has(PERMISSIONS.USERS_MANAGE) && this.prisma.user?.count
          ? this.prisma.user.count({ where: { deletedAt: null } })
          : Promise.resolve(null),
      ]);

    return {
      includeSample,
      candidates: { total: candidates, selected },
      applications: { total: applications },
      interviews: { completed, active: activeInterviews, pending: pendingInterviews },
      reviews: { pending },
      recordings: { available: availableRecordings },
      ...(totalUsers !== null ? { users: { total: totalUsers } } : {}),
    };
  }

  /**
   * Weekly activity for the last N weeks (Monday-start weeks, UTC), computed in SQL:
   * applications submitted, interviews submitted, and HR reviews marked REVIEWED.
   */
  @Get("activity")
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  async activity(@Query() q: ActivityQueryDto, @Ctx() ctx?: RequestContext) {
    const includeSample = q.includeSample ?? this.config.get("NODE_ENV", { infer: true }) !== "production";
    const weeks = q.weeks;
    const appScope = ctx?.user && this.scope ? this.scope.applicationWhere(ctx.user) : {};
    const recruiterId = typeof appScope.assignedRecruiterId === "string" ? appScope.assignedRecruiterId : null;
    const rows = await this.prisma.$queryRaw<{ week_start: Date; applications: number; interviews: number; reviews: number }[]>`
      WITH w AS (
        SELECT utc_week AT TIME ZONE 'UTC' AS week_start,
               (utc_week + interval '1 week') AT TIME ZONE 'UTC' AS week_end
        FROM generate_series(date_trunc('week', now() AT TIME ZONE 'UTC') - make_interval(weeks => ${weeks - 1}::int),
          date_trunc('week', now() AT TIME ZONE 'UTC'), interval '1 week') AS utc_week
      )
      SELECT w.week_start,
        (SELECT count(*)::int FROM applications a JOIN candidates c ON c.id = a.candidate_id
          WHERE a.submitted_at >= w.week_start AND a.submitted_at < w.week_end AND c.deleted_at IS NULL AND (${includeSample} OR c.is_sample = false)
            AND (${recruiterId}::uuid IS NULL OR a.assigned_recruiter_id = ${recruiterId}::uuid)) AS applications,
        (SELECT count(*)::int FROM interview_sessions s JOIN applications a ON a.id = s.application_id JOIN candidates c ON c.id = s.candidate_id
          WHERE s.submitted_at >= w.week_start AND s.submitted_at < w.week_end AND c.deleted_at IS NULL AND (${includeSample} OR s.is_sample = false)
            AND (${recruiterId}::uuid IS NULL OR a.assigned_recruiter_id = ${recruiterId}::uuid)) AS interviews,
        (SELECT count(*)::int FROM hr_reviews r JOIN applications a ON a.id = r.application_id JOIN candidates c ON c.id = a.candidate_id LEFT JOIN interview_sessions s ON s.id = r.interview_session_id
          WHERE r.status = 'REVIEWED' AND r.reviewed_at >= w.week_start AND r.reviewed_at < w.week_end AND c.deleted_at IS NULL AND (${includeSample} OR s.is_sample = false)
            AND (${recruiterId}::uuid IS NULL OR a.assigned_recruiter_id = ${recruiterId}::uuid)) AS reviews
      FROM w ORDER BY w.week_start`;
    return { includeSample, weeks: rows.map((r) => ({ weekStart: r.week_start, applications: r.applications, interviews: r.interviews, reviews: r.reviews })) };
  }

  @Get("overview")
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  async overview(@Query() q: OverviewQueryDto, @Ctx() ctx?: RequestContext) {
    const includeSample = q.includeSample ?? this.config.get("NODE_ENV", { infer: true }) !== "production";
    const range = q.from || q.to ? { gte: q.from ? new Date(q.from) : undefined, lte: q.to ? new Date(q.to) : undefined } : undefined;
    const sample = includeSample ? {} : { isSample: false };
    const appScope = ctx?.user && this.scope ? this.scope.applicationWhere(ctx.user) : {};
    const recruiterId = typeof appScope.assignedRecruiterId === "string" ? appScope.assignedRecruiterId : null;
    const candWhere: Prisma.CandidateWhereInput = { ...sample, deletedAt: null, createdAt: range, ...(Object.keys(appScope).length ? { applications: { some: appScope } } : {}) };
    const appWhere: Prisma.ApplicationWhereInput = { ...appScope, submittedAt: range, candidate: { ...sample, deletedAt: null } };
    const ivWhere: Prisma.InterviewSessionWhereInput = { createdAt: range, ...sample, candidate: { deletedAt: null }, ...(Object.keys(appScope).length ? { application: appScope } : {}) };

    const [candidates, byStatus, byTrack, ivByStatus, reviewsPending, durations, selectedCandidates] = await Promise.all([
      this.prisma.candidate.count({ where: candWhere }),
      this.prisma.application.groupBy({ by: ["status"], where: appWhere, _count: { _all: true } }),
      this.prisma.candidate.groupBy({ by: ["category"], where: candWhere, _count: { _all: true } }),
      this.prisma.interviewSession.groupBy({ by: ["status"], where: ivWhere, _count: { _all: true } }),
      this.prisma.hrReview.count({
        where: {
          status: { in: ["PENDING_REVIEW", "IN_REVIEW", "FURTHER_REVIEW_REQUIRED"] },
          application: { ...appScope, candidate: { deletedAt: null } },
          interviewSession: ivWhere,
        },
      }),
      this.prisma.$queryRaw<{ avg_seconds: number | null; median_seconds: number | null }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM (s.submitted_at - s.started_at)))::float8 AS avg_seconds,
               PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (s.submitted_at - s.started_at)))::float8 AS median_seconds
        FROM interview_sessions s
        JOIN applications a ON a.id = s.application_id
        JOIN candidates c ON c.id = s.candidate_id
        WHERE s.status = 'SUBMITTED' AND s.started_at IS NOT NULL AND c.deleted_at IS NULL
          AND (${includeSample} OR s.is_sample = false)
          AND (${recruiterId}::uuid IS NULL OR a.assigned_recruiter_id = ${recruiterId}::uuid)
          AND (${range?.gte ?? null}::timestamptz IS NULL OR s.created_at >= ${range?.gte ?? null}::timestamptz)
          AND (${range?.lte ?? null}::timestamptz IS NULL OR s.created_at <= ${range?.lte ?? null}::timestamptz)`,
      this.prisma.candidate.count({
        where: {
          ...sample,
          deletedAt: null,
          applications: { some: { ...appScope, submittedAt: range, status: { in: ["SELECTED", "OFFER_RELEASED", "OFFER_ACCEPTED", "DOCUMENTATION_ONBOARDING", "PRODUCTION_ONBOARDING", "JOINED"] } } },
        },
      }),
    ]);

    const iv = Object.fromEntries(Object.values(InterviewStatus).map((s) => [s, 0])) as Record<InterviewStatus, number>;
    for (const g of ivByStatus) iv[g.status] = g._count._all;
    const issued = Object.values(iv).reduce((a, b) => a + b, 0);
    const finished = iv.SUBMITTED;
    const statusCounts = new Map(byStatus.map((g) => [g.status, g._count._all]));

    return {
      includeSample,
      range: { from: q.from ?? null, to: q.to ?? null },
      candidates: { total: candidates, selected: selectedCandidates, byTrack: Object.fromEntries(byTrack.map((g) => [g.category, g._count._all])) },
      applications: {
        total: byStatus.reduce((n, g) => n + g._count._all, 0),
        byStatus: RECRUITMENT_STATUS_ORDER.map((s) => ({ status: s, label: RECRUITMENT_STATUS_LABELS[s], count: statusCounts.get(s) ?? 0 })),
      },
      interviews: {
        issued,
        byStatus: iv,
        completionRate: issued ? Number((finished / issued).toFixed(4)) : null,
        averageDurationSeconds: durations[0]?.avg_seconds != null ? Math.round(durations[0].avg_seconds) : null,
        medianDurationSeconds: durations[0]?.median_seconds != null ? Math.round(durations[0].median_seconds) : null,
      },
      reviews: { pending: reviewsPending },
    };
  }
}

@Module({ controllers: [AnalyticsController] })
export class AnalyticsModule {}
