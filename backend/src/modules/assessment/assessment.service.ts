import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import type { EnvironmentVariables } from "../../config/env.validation";
import { analyze } from "./nlp";
import { PROMPT_VERSION, RUBRIC_SCHEMA, SYSTEM_PROMPT, validateFindings, validateSchema, type Rubric } from "./contracts";
import { combineFindings, compactQuestion, inputHash, QUESTION_SCHEMA, restoreCheckpoints, validateQuestion, type BatchInput, type Checkpoint } from "./question-batches";
import { computeOverallAnalysis, type NlpQuestionMetric } from "./overall-analysis";
import { OpenRouterService, ProviderFailure } from "./openrouter.service";
export const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

/** AssessmentReport is the durable job/outbox. BullMQ periodically drains it; local mode uses the same worker. */
@Injectable()
export class AssessmentService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AssessmentService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  constructor(private readonly db: PrismaService, private readonly provider: OpenRouterService, private readonly config: ConfigService<EnvironmentVariables, true>) { }
  onApplicationBootstrap() {
    if (this.config.get("JOBS_IN_PROCESS", { infer: true }) && this.config.get("NODE_ENV", { infer: true }) !== "test") {
      setTimeout(() => { void this.runOnce().catch(() => this.logger.error("Assessment drain failed; durable job retained")); }, 2000).unref();
      this.timer = setInterval(() => { void this.runOnce().catch(() => this.logger.error("Assessment drain failed; durable job retained")); }, 15000);
      this.timer.unref();
    }
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  async runOnce() {
    if (this.running) return;
    this.running = true;
    try {
      // A lost worker never leaves an assessment labelled as successfully generated.
      await this.db.assessmentReport.updateMany({ where: { status: "PROCESSING", processingAt: { lt: new Date(Date.now() - 300000) } }, data: { status: "FAILED", phase: "FAILED", failureReason: "WORKER_INTERRUPTED", processingAt: null } });
      const report = await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<{ id: string }[]>`SELECT r.id FROM assessment_reports r JOIN interview_sessions s ON s.id = r.session_id JOIN candidates c ON c.id = s.candidate_id WHERE r.status = 'PENDING' AND s.status = 'SUBMITTED' AND c.deleted_at IS NULL AND (r.next_attempt_at IS NULL OR r.next_attempt_at <= NOW()) ORDER BY r.created_at FOR UPDATE OF r SKIP LOCKED LIMIT 1`;
        if (!rows[0]) return null;
        return tx.assessmentReport.update({ where: { id: rows[0].id }, data: { status: "PROCESSING", phase: "NLP_PROCESSING", processingAt: new Date() } });
      });
      if (report) await this.process(report.id);
    } finally { this.running = false; }
  }
  async triggerReport(id: string) {
    await this.db.assessmentReport.updateMany({ where: { id, status: { in: ["PENDING", "FAILED"] }, session: { status: "SUBMITTED", candidate: { deletedAt: null } } }, data: { status: "PENDING", phase: "QUEUED", processingAt: null, nextAttemptAt: null, failureReason: null } });
    return this.db.assessmentReport.findUnique({ where: { id } });
  }

  async process(id: string) {
    let purpose = "assessment";
    let processingAt: Date | null | undefined;
    try {
      const report = await this.db.assessmentReport.findUniqueOrThrow({
        where: { id },
        include: {
          session: {
            include: {
              candidate: { select: { deletedAt: true } },
              questions: { orderBy: { position: "asc" } },
              answers: true,
              questionSetVersion: true,
              jobRole: true,
            },
          },
        },
      });
      if (report.status !== "PROCESSING" || report.session.status !== "SUBMITTED") return;
      processingAt = report.processingAt;
      if (report.session.candidate?.deletedAt) {
        await this.db.assessmentReport.update({
          where: { id },
          data: { status: "FAILED", phase: "CANCELLED_CANDIDATE_DELETED", failureReason: "CANDIDATE_DELETED", processingAt: null, nextAttemptAt: null },
        });
        return;
      }
      const s = report.session;
      if (!s.questions.length || s.questions.length > 4 || s.answers.filter(a => a.confirmed).length !== s.questions.length) throw new ProviderFailure("INVALID_CONFIRMED_ANSWERS");
      let snapshot = report.rubricSnapshot as { questionId: string; rubricId: string; version: number; content: Rubric }[] | null;
      if (!snapshot) {
        const approved = await this.db.referenceRubricVersion.findMany({ where: { questionId: { in: s.questions.map(q => q.questionId) }, status: "APPROVED" }, orderBy: { version: "desc" } });
        snapshot = [];
        for (const q of s.questions) {
          const rubric = approved.find(r => r.questionId === q.questionId);
          if (rubric) {
            validateSchema(rubric.content, RUBRIC_SCHEMA);
            snapshot.push({ questionId: q.code, rubricId: rubric.id, version: rubric.version, content: rubric.content as unknown as Rubric });
          } else {
            if (!s.questionSetVersion.publishedAt) throw new ProviderFailure("QUESTION_SET_NOT_PUBLISHED");
            const content: Rubric = { exampleAnswer: "", expectedConcepts: [], acceptableAlternatives: [], requiredKnowledge: [], factualInaccuracies: [], compliance: [], criteria: [q.textSnapshot, `Published category: ${q.categorySnapshot}`, "Assess relevance and completeness only. No objective factual reference is available."] };
            const baseline = await this.db.referenceRubricVersion.upsert({ where: { questionId_version: { questionId: q.questionId, version: 0 } }, create: { questionId: q.questionId, version: 0, status: "ACTIVE_BASELINE", content: json(content) }, update: {} });
            snapshot.push({ questionId: q.code, rubricId: baseline.id, version: 0, content: baseline.content as unknown as Rubric });
          }
        }
      }
      const input = s.questions.map(q => {
        const a = s.answers.find(a => a.sessionQuestionId === q.id && a.confirmed);
        const rubric = snapshot!.find(r => r.questionId === q.code);
        if (!a || !rubric) throw new ProviderFailure("INVALID_CONFIRMED_ANSWERS");
        // Only candidate-reviewed confirmed text is assessed. Original/cleanup variants stay separate.
        return { questionId: q.code, sessionQuestionId: q.id, question: q.textSnapshot, category: q.categorySnapshot, answer: a.transcript, answerId: a.id, rubric, nlp: analyze(q.code, a.transcript, [q.textSnapshot, rubric.content.exampleAnswer, ...rubric.content.expectedConcepts.map(c => c.name)].filter(Boolean).join("\n"), rubric.content.expectedConcepts), referenceVersion: `${s.questionSetVersion.versionCode}:${rubric.rubricId}:v${rubric.version}` };
      });
      await this.db.assessmentReport.update({ where: { id }, data: { nlp: json(input.map(i => ({ ...i.nlp, answerId: i.answerId, referenceVersion: i.referenceVersion }))), rubricSnapshot: json(snapshot), promptVersion: PROMPT_VERSION } });
      // isSample is not proof that free text is synthetic. Persisted interviews always require production approval.
      if (!this.provider.allowed(false)) throw new ProviderFailure("PROVIDER_CONFIGURATION_REQUIRED");
      const legacyAttempts = await this.db.lLMRequestUsage.count({ where: { reportId: id, purpose: "assessment" } });
      if (legacyAttempts > this.config.get("AI_MAX_RETRIES", { infer: true })) throw new ProviderFailure("RETRY_EXHAUSTED");
      await this.db.assessmentReport.update({ where: { id }, data: { phase: "LLM_PROCESSING" } });
      const sources: BatchInput[] = input.map(({ nlp: _nlp, ...q }) => q);
      let checkpoints: Checkpoint[];
      try { checkpoints = restoreCheckpoints(report.findings, sources, this.provider.settings.OPENROUTER_MODEL); }
      catch { throw new ProviderFailure("CHECKPOINT_INPUT_CHANGED"); }
      const next = sources.find(q => !checkpoints.some(c => c.source.questionId === q.questionId));
      if (next) {
        purpose = `assessment:${next.questionId}`;
        const attempts = await this.db.lLMRequestUsage.count({ where: { reportId: id, purpose } });
        if (attempts > this.config.get("AI_MAX_RETRIES", { infer: true })) throw new ProviderFailure("RETRY_EXHAUSTED");
        await this.provider.request({ system: SYSTEM_PROMPT, input: { track: s.jobRole.track, questionSetVersion: s.questionSetVersion.versionCode, question: compactQuestion(next) }, schema: QUESTION_SCHEMA, synthetic: false, purpose, reportId: id, attempt: attempts, validate: v => validateQuestion(v, next),
          persistValidated: async (tx, raw, requestId) => {
            const checkpoint = { inputHash: inputHash(next, this.provider.settings.OPENROUTER_MODEL), source: next, finding: validateQuestion(raw, next), requestId };
            const saved = [...checkpoints, checkpoint];
            const owned = await tx.assessmentReport.updateMany({ where: { id, status: "PROCESSING", processingAt, session: { status: "SUBMITTED", candidate: { deletedAt: null } } }, data: { findings: json({ ...combineFindings([]), checkpoints: saved }), phase: "LLM_PROCESSING" } });
            if (!owned.count) throw new ProviderFailure("ASSESSMENT_LEASE_LOST");
            checkpoints = saved;
          },
        });
      }
      // One provider request per durable worker claim. Restarts reuse committed findings.
      if (checkpoints.length < input.length) {
        await this.db.assessmentReport.updateMany({ where: { id, status: "PROCESSING", processingAt }, data: { status: "PENDING", phase: "QUESTION_BATCH_SAVED", processingAt: null, nextAttemptAt: null, failureReason: null } });
        return;
      }
      const findings = validateFindings(combineFindings(sources.map(q => checkpoints.find(c => c.source.questionId === q.questionId)!.finding)), input);
      const nlpRows = input.map(i => ({ ...i.nlp, answerId: i.answerId, referenceVersion: i.referenceVersion })) as unknown as NlpQuestionMetric[];
      const generatedAt = new Date();
      const overallAnalysis = computeOverallAnalysis({
        status: "COMPLETED",
        generatedAt,
        totalQuestions: s.questions.length,
        findings,
        nlp: nlpRows,
        rubricSnapshot: snapshot,
      });
      await this.db.$transaction(async tx => {
        const owned = await tx.assessmentReport.updateMany({ where: { id, status: "PROCESSING", processingAt: report.processingAt, session: { status: "SUBMITTED", candidate: { deletedAt: null } } }, data: { phase: "PERSISTING" } });
        if (!owned.count) return;
        await tx.assessmentReport.update({
          where: { id },
          data: {
            status: "COMPLETED",
            phase: "HUMAN_REVIEW_REQUIRED",
            findings: json({ ...findings, checkpoints, questions: findings.questions.map(q => ({ ...q, questionCode: q.questionId, sourceQuestionId: s.questions.find(sq => sq.code === q.questionId)!.questionId, originalQuestion: input.find(i => i.questionId === q.questionId)!.question, confirmedAnswer: input.find(i => i.questionId === q.questionId)!.answer, relevancePercentage: q.relevanceScore * 25 })), overallAnalysis }),
            provider: "OpenRouter",
            model: this.provider.settings.OPENROUTER_MODEL,
            generatedAt,
            failureReason: null,
            processingAt: null,
            nextAttemptAt: null,
            summary: "Evidence-based observations require human review. Factual claims are not independently verified.",
          },
        });
        await tx.assessmentCriterion.deleteMany({ where: { reportId: id } });
        for (let idx = 0; idx < s.questions.length; idx++) {
          const sq = s.questions[idx]!;
          const qf = findings.questions.find(q => q.questionId === sq.code);
          if (!qf) continue;
          await tx.assessmentCriterion.create({
            data: {
              reportId: id,
              code: sq.code,
              label: `${sq.code} · ${sq.categorySnapshot}`,
              position: sq.position ?? idx + 1,
              score: qf.relevanceScore,
              explanation: `Relevance ${qf.relevanceScore}/4 (${qf.relevance.replaceAll("_", " ")}) · ${qf.objectivelyAssessable && qf.accuracyScore !== null ? `Objective Accuracy ${qf.accuracyScore}%` : "Not objectively verifiable / Requires Human Review"}`,
            },
          });
        }
        await tx.assessmentObservation.deleteMany({ where: { reportId: id } });
        await tx.assessmentObservation.createMany({ data: findings.questions.flatMap(q => [...q.strengths.map(o => ({ reportId: id, questionCode: q.questionId, kind: "STRENGTH" as const, text: o.observation })), ...q.reviewPoints.map(o => ({ reportId: id, questionCode: q.questionId, kind: "REVIEW_AREA" as const, text: o.observation }))]) });
      });
    } catch (error) {
      const failure = error instanceof ProviderFailure ? error : new ProviderFailure("ANALYSIS_FAILED");
      const attempts = await this.db.lLMRequestUsage.count({ where: { reportId: id, purpose } });
      const current = await this.db.assessmentReport.findUnique({ where: { id }, select: { createdAt: true } });
      const expired = !current || Date.now() - current.createdAt.getTime() > 86400000;
      this.logger.warn(`Assessment ${id}: ${failure.code}`);
      if (failure.retryAt && !expired && attempts <= this.config.get("AI_MAX_RETRIES", { infer: true })) await this.pending(id, failure.code, failure.retryAt, processingAt);
      else await this.db.assessmentReport.updateMany({ where: { id, status: "PROCESSING", processingAt }, data: { status: "FAILED", phase: "FAILED", failureReason: failure.code, processingAt: null, nextAttemptAt: null } });
    }
  }
  private pending(id: string, phase: string, nextAttemptAt: Date, processingAt?: Date | null) {
    return this.db.assessmentReport.updateMany({ where: { id, status: "PROCESSING", processingAt }, data: { status: "PENDING", phase, nextAttemptAt, processingAt: null, failureReason: phase } });
  }
}
