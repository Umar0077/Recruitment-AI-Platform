import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Optional, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { AccountStatus, CandidateTrack, Prisma, RoleCode } from "@prisma/client";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from "class-validator";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../../database/prisma.service";
import { RequirePermissions } from "../../common/decorators";
import { PERMISSIONS } from "../../common/constants/permissions";
import { AccessScope } from "../../common/access-scope";
import { Ctx, Paged, type RequestContext } from "../../common/http";
import { conflict, forbidden, notFound, unprocessable } from "../../common/errors";
import { PageQueryDto, pageArgs, pageMeta } from "../../common/pagination";
import type { AuthUser } from "../../common/auth-user";
import { AuditService } from "../audit/audit.module";
import { NotificationsService } from "../notifications/notifications.module";
import { FirebaseAdminService, isRealFirebaseUid } from "../../integrations/firebase/firebase-admin.service";
import { AdminAuthService, checkPassword, passwordHash } from "../auth/admin-auth.service";

const STAFF_ROLES: RoleCode[] = ["HR_MANAGER", "RECRUITER", "REVIEWER"];
const toBool = ({ value }: { value: unknown }) => value === true || value === "true";

class UserQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: RoleCode }) @IsOptional() @IsEnum(RoleCode) role?: RoleCode;
  @ApiPropertyOptional({ enum: AccountStatus }) @IsOptional() @IsEnum(AccountStatus) status?: AccountStatus;
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() includeDeleted?: boolean;
}

class CreateUserDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) displayName!: string;
  @ApiProperty() @IsEmail() @MaxLength(200) email!: string;
  @ApiProperty({ enum: RoleCode }) @IsEnum(RoleCode) role!: RoleCode;
  @ApiPropertyOptional({ description: "Password for Firebase candidate (8+ chars optional) or local staff (8+ chars required)." })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;
  @ApiPropertyOptional({ enum: CandidateTrack }) @IsOptional() @IsEnum(CandidateTrack) category?: CandidateTrack;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) location?: string;
  @ApiPropertyOptional({ format: "uuid" }) @IsOptional() @IsUUID() jobRoleId?: string;
  @ApiPropertyOptional({ format: "uuid" }) @IsOptional() @IsUUID() assignedRecruiterId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() createFirebaseUser?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() createApplication?: boolean;
}

class UpdateUserDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) displayName?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() @MaxLength(200) email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) location?: string;
  @ApiPropertyOptional({ enum: CandidateTrack }) @IsOptional() @IsEnum(CandidateTrack) category?: CandidateTrack;
}

class SetRolesDto {
  @ApiProperty({ enum: RoleCode, isArray: true })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(5)
  @IsEnum(RoleCode, { each: true })
  roles!: RoleCode[];
}

class SetStatusDto {
  @ApiProperty({ enum: AccountStatus }) @IsEnum(AccountStatus) status!: AccountStatus;
}

class LinkCandidateDto {
  @ApiProperty({ format: "uuid", nullable: true }) @ValidateIf((_, v) => v !== null) @IsUUID() candidateId!: string | null;
}

class DeleteUserDto {
  @ApiProperty() @IsIn([true], { message: "Explicit confirmation (confirm: true) is required." }) confirm!: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

class DeletionRequestDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

const userSelect = {
  id: true,
  firebaseUid: true,
  email: true,
  emailVerified: true,
  displayName: true,
  status: true,
  lastLoginAt: true,
  deletedAt: true,
  createdAt: true,
  roles: { select: { role: { select: { code: true } }, assignedAt: true } },
  identities: { select: { provider: true } },
  adminCredential: { select: { id: true, mustChangePassword: true } },
  candidate: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      location: true,
      category: true,
      applications: {
        orderBy: { submittedAt: "desc" as const },
        take: 3,
        select: {
          id: true,
          status: true,
          assignedRecruiterId: true,
          jobRole: { select: { title: true } },
          interviews: {
            orderBy: { createdAt: "desc" as const },
            take: 1,
            select: { id: true, status: true, _count: { select: { answers: true, recordings: true } } },
          },
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

type ShapedSource = Prisma.UserGetPayload<{ select: typeof userSelect }>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Optional() private readonly scope?: AccessScope,
    @Optional() private readonly firebase?: FirebaseAdminService,
    @Optional() private readonly adminAuth?: AdminAuthService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async list(q: UserQueryDto) {
    const where: Prisma.UserWhereInput = {
      ...(q.includeDeleted ? {} : { deletedAt: null }),
      status: q.status,
      ...(q.role ? { roles: { some: { role: { code: q.role } } } } : {}),
      ...(q.search
        ? {
            OR: [
              { email: { contains: q.search, mode: "insensitive" } },
              { displayName: { contains: q.search, mode: "insensitive" } },
              { candidate: { fullName: { contains: q.search, mode: "insensitive" } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, orderBy: { createdAt: q.sortDir }, ...pageArgs(q), select: userSelect }),
      this.prisma.user.count({ where }),
    ]);
    return new Paged(rows.map(this.shape), pageMeta(q, total));
  }

  /** Active staff assignable to recruitment applications (accessible to recruiters/managers). */
  async listAssignees() {
    const rows = await this.prisma.user.findMany({
      where: {
        status: "ACTIVE",
        deletedAt: null,
        roles: { some: { role: { code: { in: ["SUPER_ADMIN", "HR_MANAGER", "RECRUITER"] } } } },
      },
      orderBy: [{ displayName: "asc" }, { email: "asc" }],
      take: 100,
      select: {
        id: true,
        displayName: true,
        email: true,
        roles: { select: { role: { select: { code: true } } } },
      },
    });
    return rows.map((u) => ({
      id: u.id,
      displayName: u.displayName,
      email: u.email,
      roles: u.roles.map((r) => r.role.code),
    }));
  }

  async getDetail(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user) throw notFound("User");
    let applications: unknown[] = [];
    if (user.candidate) {
      applications = await this.prisma.application.findMany({
        where: { candidateId: user.candidate.id },
        orderBy: { submittedAt: "desc" },
        include: {
          jobRole: { select: { id: true, title: true, track: true } },
          assignedRecruiter: { select: { id: true, displayName: true, email: true } },
          interviews: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              status: true,
              invitedAt: true,
              startedAt: true,
              submittedAt: true,
              _count: { select: { answers: true, questions: true, recordings: true } },
            },
          },
          reviews: { select: { id: true, status: true, reviewedAt: true } },
        },
      });
    }
    const preview = await this.buildDeletionPreview(id).catch(() => null);
    return { ...this.shape(user), applications, historySummary: preview?.counts ?? null };
  }

  async create(dto: CreateUserDto, ctx: RequestContext) {
    const email = dto.email.trim().toLowerCase();
    const displayName = dto.displayName.trim();

    if (dto.role === "SUPER_ADMIN") {
      throw forbidden("Super Admin accounts cannot be created through user management. Use server bootstrap only.");
    }

    const existingUser = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, deletedAt: null },
      select: { id: true },
    });
    if (existingUser) throw conflict("CONFLICT", "An account with this email already exists.");

    // Staff path (reuses local admin credential store; never touches Firebase Auth)
    if (STAFF_ROLES.includes(dto.role)) {
      if (!dto.password) {
        throw unprocessable("VALIDATION_FAILED", "A temporary password (8+ characters) is required when creating a staff account.");
      }
      checkPassword(dto.password);
      const hash = await passwordHash(dto.password);
      const created = await this.prisma.$transaction(async (tx) => {
        const roleRow = await tx.role.findUniqueOrThrow({ where: { code: dto.role } });
        const identity = await tx.user.create({
          data: {
            firebaseUid: `admin-local:${randomUUID()}`,
            email,
            displayName,
            emailVerified: true,
            status: "ACTIVE",
            roles: { create: { roleId: roleRow.id, assignedById: ctx.user.id } },
          },
        });
        const cred = await tx.adminCredential.create({
          data: { userId: identity.id, email, passwordHash: hash, mustChangePassword: true },
        });
        await this.audit.record(
          {
            actorUserId: ctx.user.id,
            action: "user.staff_created",
            entityType: "user",
            entityId: identity.id,
            summary: { role: dto.role, credentialId: cred.id },
            requestId: ctx.requestId,
          },
          tx,
        );
        return tx.user.findUniqueOrThrow({ where: { id: identity.id }, select: userSelect });
      });
      return this.shape(created);
    }

    // Candidate path
    if (dto.role !== "CANDIDATE") throw unprocessable("VALIDATION_FAILED", "Unsupported role.");

    let roleRow: { id: string; track: CandidateTrack; isActive: boolean } | null = null;
    if (dto.jobRoleId) {
      roleRow = await this.prisma.jobRole.findUnique({ where: { id: dto.jobRoleId }, select: { id: true, track: true, isActive: true } });
      if (!roleRow || !roleRow.isActive) throw notFound("Job role");
      if (dto.category && roleRow.track !== dto.category) {
        throw unprocessable("VALIDATION_FAILED", "Candidate track does not match the selected job role.");
      }
    }

    const track: CandidateTrack = dto.category ?? roleRow?.track ?? "CSR_FRESHER";
    const duplicateCandidate = await this.prisma.candidate.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (duplicateCandidate?.userId) {
      throw conflict("CONFLICT", "A candidate profile with this email is already linked to a user account.");
    }

    if (dto.assignedRecruiterId) {
      const staff = await this.prisma.user.findFirst({
        where: { id: dto.assignedRecruiterId, status: "ACTIVE", deletedAt: null, roles: { some: { role: { code: { in: ["RECRUITER", "HR_MANAGER", "SUPER_ADMIN"] } } } } },
        select: { id: true },
      });
      if (!staff) throw unprocessable("VALIDATION_FAILED", "Selected recruiter assignee must be an active staff account.");
    }

    const wantFirebase = dto.createFirebaseUser !== false && !!this.firebase?.configured;
    const provisioned = wantFirebase
      ? await this.firebase!.provisionCandidateUser({ email, displayName, password: dto.password })
      : null;

    if (provisioned) {
      const uidConflict = await this.prisma.user.findUnique({ where: { firebaseUid: provisioned.uid }, select: { id: true } });
      if (uidConflict) {
        throw conflict("CONFLICT", "This Firebase Authentication identity is already registered in InterviewOS.");
      }
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const candidateRole = await tx.role.findUniqueOrThrow({ where: { code: "CANDIDATE" } });
        const user = await tx.user.create({
          data: {
            firebaseUid: provisioned ? provisioned.uid : `pending-invite:${randomUUID()}`,
            email,
            emailVerified: provisioned?.emailVerified ?? false,
            displayName,
            status: provisioned ? "ACTIVE" : "INVITED",
            roles: { create: { roleId: candidateRole.id, assignedById: ctx.user.id } },
            identities: provisioned ? { create: { provider: provisioned.provider, email } } : undefined,
          },
        });

        let candidateId = duplicateCandidate?.id;
        if (candidateId) {
          await tx.candidate.update({
            where: { id: candidateId },
            data: {
              userId: user.id,
              fullName: displayName,
              ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
              ...(dto.location !== undefined ? { location: dto.location.trim() || null } : {}),
              category: track,
            },
          });
        } else {
          const c = await tx.candidate.create({
            data: {
              userId: user.id,
              fullName: displayName,
              email,
              phone: dto.phone?.trim() || null,
              location: dto.location?.trim() || null,
              category: track,
            },
          });
          candidateId = c.id;
        }

        let applicationId: string | undefined;
        if (roleRow && dto.createApplication !== false) {
          const assignee =
            dto.assignedRecruiterId ??
            (ctx.user.roles.includes("RECRUITER") && !ctx.user.roles.some((r) => r === "SUPER_ADMIN" || r === "HR_MANAGER")
              ? ctx.user.id
              : null);
          const app = await tx.application.create({
            data: {
              candidateId,
              jobRoleId: roleRow.id,
              source: "MANUAL",
              submittedAt: new Date(),
              assignedRecruiterId: assignee,
              events: { create: { type: "APPLICATION_RECEIVED", toStatus: "APPLICATION_RECEIVED", actorUserId: ctx.user.id } },
            },
          });
          applicationId = app.id;
        }

        await this.audit.record(
          {
            actorUserId: ctx.user.id,
            action: "user.candidate_created",
            entityType: "user",
            entityId: user.id,
            summary: { candidateId, applicationId: applicationId ?? null, firebaseSynced: !!provisioned },
            requestId: ctx.requestId,
          },
          tx,
        );
        return tx.user.findUniqueOrThrow({ where: { id: user.id }, select: userSelect });
      });

      return this.shape(created);
    } catch (e) {
      if (provisioned?.createdInFirebase) {
        await this.firebase?.rollbackCreatedUser(provisioned.uid);
      }
      throw e;
    }
  }

  async updateProfile(id: string, dto: UpdateUserDto, ctx: RequestContext) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user || user.deletedAt) throw notFound("User");

    if (dto.email) {
      const nextEmail = dto.email.trim().toLowerCase();
      const dup = await this.prisma.user.findFirst({
        where: { id: { not: id }, email: { equals: nextEmail, mode: "insensitive" }, deletedAt: null },
        select: { id: true },
      });
      if (dup) throw conflict("CONFLICT", "Another account already uses this email address.");
    }

    return this.prisma.$transaction(async (tx) => {
      const nextEmail = dto.email?.trim().toLowerCase();
      const nextName = dto.displayName?.trim();
      await tx.user.update({
        where: { id },
        data: {
          ...(nextName !== undefined ? { displayName: nextName } : {}),
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        },
      });
      if (user.adminCredential && nextEmail !== undefined) {
        await tx.adminCredential.update({ where: { id: user.adminCredential.id }, data: { email: nextEmail } });
      }
      if (user.candidate) {
        await tx.candidate.update({
          where: { id: user.candidate.id },
          data: {
            ...(nextName !== undefined ? { fullName: nextName } : {}),
            ...(nextEmail !== undefined ? { email: nextEmail } : {}),
            ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
            ...(dto.location !== undefined ? { location: dto.location.trim() || null } : {}),
            ...(dto.category !== undefined ? { category: dto.category } : {}),
          },
        });
      }
      await this.audit.record(
        { actorUserId: ctx.user.id, action: "user.profile_updated", entityType: "user", entityId: id, summary: { fields: Object.keys(dto) }, requestId: ctx.requestId },
        tx,
      );
      return this.shape(await tx.user.findUniqueOrThrow({ where: { id }, select: userSelect }));
    });
  }

  async setRoles(id: string, dto: SetRolesDto, ctx: RequestContext) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user || user.deletedAt) throw notFound("User");
    if (await this.prisma.adminCredential.findUnique({ where: { userId: id } })) {
      throw conflict("CONFLICT", "Manage administrator credentials through Admin Accounts.");
    }
    const before = user.roles.map((r) => r.role.code);
    if (id === ctx.user.id && before.includes("SUPER_ADMIN") && !dto.roles.includes("SUPER_ADMIN")) {
      throw conflict("CONFLICT", "You cannot remove your own Super Admin role.");
    }
    if (dto.roles.includes("CANDIDATE") && dto.roles.some((r) => r !== "CANDIDATE")) {
      throw unprocessable("VALIDATION_FAILED", "A candidate account cannot also hold staff roles. Use a separate staff account.");
    }
    return this.prisma.$transaction(async (tx) => {
      if (before.includes("SUPER_ADMIN") && !dto.roles.includes("SUPER_ADMIN")) {
        const admins = await tx.userRole.count({ where: { role: { code: "SUPER_ADMIN" }, user: { status: "ACTIVE", deletedAt: null } } });
        if (admins <= 1) throw conflict("CONFLICT", "At least one active Super Admin must remain.");
      }
      const roles = await tx.role.findMany({ where: { code: { in: dto.roles } } });
      await tx.userRole.deleteMany({ where: { userId: id, roleId: { notIn: roles.map((r) => r.id) } } });
      await tx.userRole.createMany({ data: roles.map((r) => ({ userId: id, roleId: r.id, assignedById: ctx.user.id })), skipDuplicates: true });
      await this.audit.record(
        { actorUserId: ctx.user.id, action: "user.roles_changed", entityType: "user", entityId: id, summary: { from: before, to: dto.roles }, requestId: ctx.requestId },
        tx,
      );
      return this.shape(await tx.user.findUniqueOrThrow({ where: { id }, select: userSelect }));
    });
  }

  async setStatus(id: string, dto: SetStatusDto, ctx: RequestContext, allowScopedCandidate = false) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { ...userSelect, adminCredential: { select: { id: true } } },
    });
    if (!user || user.deletedAt) throw notFound("User");

    if (allowScopedCandidate && !ctx.user.permissions.has(PERMISSIONS.USERS_MANAGE)) {
      // Scoped recruiter path: target MUST be a candidate within recruiter's assigned scope
      if (!user.candidate || user.roles.some((r) => r.role.code !== "CANDIDATE")) {
        throw forbidden("Only Super Admins can change staff account status.");
      }
      await this.assertScopedCandidateAccess(user.candidate.id, ctx.user);
    } else if (user.adminCredential) {
      throw conflict("CONFLICT", "Manage administrator credentials through Admin Accounts.");
    }

    if (id === ctx.user.id && dto.status !== "ACTIVE") throw conflict("CONFLICT", "You cannot disable your own account.");
    const roleCodes = user.roles.map((r) => r.role.code);
    if (roleCodes.includes("SUPER_ADMIN") && dto.status !== "ACTIVE") {
      const activeAdmins = await this.prisma.userRole.count({ where: { role: { code: "SUPER_ADMIN" }, user: { status: "ACTIVE", deletedAt: null } } });
      if (activeAdmins <= 1) throw conflict("CONFLICT", "At least one active Super Admin must remain.");
    }

    let firebaseSync: { updated: boolean; reason?: string } = { updated: false, reason: "local_identity_only" };
    if (isRealFirebaseUid(user.firebaseUid) && dto.status !== "INVITED") {
      firebaseSync = (await this.firebase?.setDisabled(user.firebaseUid, dto.status === "DISABLED")) ?? firebaseSync;
    }

    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({ where: { id }, data: { status: dto.status }, select: userSelect });
      if (user.adminCredential && dto.status === "DISABLED") {
        await tx.adminSession.updateMany({ where: { credentialId: user.adminCredential.id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await this.audit.record(
        {
          actorUserId: ctx.user.id,
          action: "user.status_changed",
          entityType: "user",
          entityId: id,
          summary: { from: user.status, to: dto.status, firebaseSynced: firebaseSync.updated },
          requestId: ctx.requestId,
        },
        tx,
      );
      return this.shape(u);
    });
  }

  /** Manual candidate ↔ login link, for cases auto-linking by verified email cannot resolve. */
  async linkCandidate(id: string, dto: LinkCandidateDto, ctx: RequestContext) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user || user.deletedAt) throw notFound("User");
    if (!user.roles.some((r) => r.role.code === "CANDIDATE")) {
      throw unprocessable("VALIDATION_FAILED", "Only candidate accounts can be linked to a candidate record.");
    }
    return this.prisma.$transaction(async (tx) => {
      if (user.candidate) await tx.candidate.update({ where: { id: user.candidate.id }, data: { userId: null } });
      if (dto.candidateId) {
        const res = await tx.candidate.updateMany({ where: { id: dto.candidateId, userId: null }, data: { userId: id } });
        if (!res.count) throw conflict("CONFLICT", "That candidate does not exist or is already linked to another account.");
      }
      await this.audit.record(
        { actorUserId: ctx.user.id, action: "user.candidate_linked", entityType: "user", entityId: id, summary: { from: user.candidate?.id ?? null, to: dto.candidateId }, requestId: ctx.requestId },
        tx,
      );
      return this.shape(await tx.user.findUniqueOrThrow({ where: { id }, select: userSelect }));
    });
  }

  async deletionPreview(id: string, actor: AuthUser) {
    const preview = await this.buildDeletionPreview(id, actor);
    return preview;
  }

  async requestDeletion(id: string, dto: DeletionRequestDto, ctx: RequestContext) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user || user.deletedAt) throw notFound("User");
    if (!user.candidate || user.roles.some((r) => r.role.code !== "CANDIDATE")) {
      throw forbidden("Recruiters can only request deletion of candidate accounts.");
    }
    await this.assertScopedCandidateAccess(user.candidate.id, ctx.user);

    await this.audit.record({
      actorUserId: ctx.user.id,
      action: "user.deletion_requested",
      entityType: "user",
      entityId: id,
      summary: { candidateId: user.candidate.id, reason: dto.reason?.trim() || "recruiter_request" },
      requestId: ctx.requestId,
    });
    if (this.notifications) {
      await this.notifications.notifyStaff({
        type: "HR_REMARK_ADDED",
        title: "Candidate deletion requested",
        message: `${ctx.user.displayName ?? ctx.user.email ?? "Recruiter"} requested permanent removal of ${user.candidate.fullName}.`,
        entityType: "user",
        entityId: id,
        dedupeKey: `del-req:${id}:${Date.now()}`,
      });
    }
    return { requested: true };
  }

  async deleteUser(id: string, dto: DeleteUserDto, ctx: RequestContext) {
    const canManageUsers = ctx.user.permissions.has(PERMISSIONS.USERS_MANAGE);
    const hasExplicitDelete = (ctx.user.permissions as Set<string>).has("candidates:delete");
    if (!canManageUsers && !hasExplicitDelete) {
      throw forbidden("Permanent account deletion requires Super Admin or explicit deletion permission. Submit a deletion request instead.");
    }
    if (!dto.confirm) throw unprocessable("VALIDATION_FAILED", "Explicit confirmation is required before deleting an account.");

    const preview = await this.buildDeletionPreview(id, ctx.user);
    if (!canManageUsers && (preview.user.roles.some((r) => r !== "CANDIDATE") || !preview.candidate)) {
      throw forbidden("You may only delete candidate accounts within your assigned scope.");
    }
    if (preview.alreadyDeleted) {
      return { deleted: true, idempotent: true, strategy: "already_deleted", firebaseDeleted: false };
    }
    if (preview.blockers.length > 0) {
      throw conflict("CONFLICT", preview.blockers[0]!);
    }

    const userRow = await this.prisma.user.findUnique({ where: { id }, select: { id: true, firebaseUid: true, status: true, deletedAt: true } });
    if (!userRow) throw notFound("User");

    // Step 1: Remove Firebase Authentication user first when Firebase-backed (never for admin-local:/pending-invite:/deleted:)
    let firebaseResult: { deleted: boolean; alreadyMissing?: boolean } = { deleted: false, alreadyMissing: false };
    if (isRealFirebaseUid(userRow.firebaseUid)) {
      firebaseResult = await (this.firebase
        ? this.firebase.deleteUser(userRow.firebaseUid)
        : Promise.reject(conflict("CONFLICT", "Firebase Admin SDK is unavailable.")));
    }

    // Step 2: Retain/anonymize historical recruitment records, or hard-delete disposable empty records cleanly
    const reason = dto.reason?.trim() || "authorized_deletion";
    const now = new Date();
    const strategy = preview.strategy;

    await this.prisma.$transaction(async (tx) => {
      if (strategy === "hard_delete_disposable") {
        if (preview.candidate) {
          const candApps = await tx.application.findMany({ where: { candidateId: preview.candidate.id }, select: { id: true } });
          if (candApps.length) {
            const appIds = candApps.map((a) => a.id);
            await tx.recruitmentEvent.deleteMany({ where: { applicationId: { in: appIds } } });
            await tx.interviewSession.deleteMany({ where: { applicationId: { in: appIds } } });
            await tx.application.deleteMany({ where: { id: { in: appIds } } });
          }
          await tx.candidate.delete({ where: { id: preview.candidate.id } });
        }
        const cred = await tx.adminCredential.findUnique({ where: { userId: id }, select: { id: true } });
        if (cred) {
          await tx.adminSession.deleteMany({ where: { credentialId: cred.id } });
          await tx.adminCredential.delete({ where: { id: cred.id } });
        }
        await tx.notification.deleteMany({ where: { recipientId: id } });
        await tx.user.delete({ where: { id } });
        await this.audit.record(
          {
            actorUserId: ctx.user.id,
            action: "user.deleted_permanently",
            entityType: "user",
            entityId: id,
            summary: { strategy, firebaseDeleted: firebaseResult.deleted, reason },
            requestId: ctx.requestId,
          },
          tx,
        );
        return;
      }

      // Anonymize login & PII while preserving completed interviews, submitted answers, reviews, assessments, recordings & audit logs
      const cred = await tx.adminCredential.findUnique({ where: { userId: id }, select: { id: true } });
      if (cred) {
        await tx.adminSession.updateMany({ where: { credentialId: cred.id, revokedAt: null }, data: { revokedAt: now } });
        await tx.adminCredential.delete({ where: { id: cred.id } });
      }
      await tx.authIdentity.deleteMany({ where: { userId: id } });
      await tx.notification.deleteMany({ where: { recipientId: id } });
      await tx.user.update({
        where: { id },
        data: {
          firebaseUid: `deleted:${id}`,
          email: null,
          emailVerified: false,
          displayName: "Deleted Account",
          status: "DISABLED",
          deletedAt: now,
          deletedById: ctx.user.id,
          deletionReason: reason,
        },
      });
      if (preview.candidate) {
        await tx.candidate.update({
          where: { id: preview.candidate.id },
          data: {
            fullName: "Deleted Candidate",
            email: null,
            phone: null,
            location: null,
            deletedAt: now,
          },
        });
        await tx.assessmentReport?.updateMany({
          where: {
            session: { candidateId: preview.candidate.id },
            status: { in: ["PENDING", "PROCESSING"] },
          },
          data: {
            status: "FAILED",
            phase: "CANCELLED_CANDIDATE_DELETED",
            failureReason: "CANDIDATE_DELETED",
            nextAttemptAt: null,
          },
        });
      }
      await this.audit.record(
        {
          actorUserId: ctx.user.id,
          action: "user.anonymized_retained_history",
          entityType: "user",
          entityId: id,
          summary: {
            strategy,
            firebaseDeleted: firebaseResult.deleted,
            retained: preview.counts,
            reason,
          },
          requestId: ctx.requestId,
        },
        tx,
      );
    });

    return {
      deleted: true,
      idempotent: false,
      strategy,
      firebaseDeleted: firebaseResult.deleted,
      retainedCounts: strategy === "anonymize_retain_history" ? preview.counts : null,
    };
  }

  private async assertScopedCandidateAccess(candidateId: string, actor: AuthUser) {
    const scoped = this.scope?.applicationWhere(actor) ?? {};
    if (!Object.keys(scoped).length) return;
    const match = await this.prisma.application.findFirst({ where: { candidateId, ...scoped }, select: { id: true } });
    if (!match) throw forbidden("You do not have assignment access to this candidate.");
  }

  private async buildDeletionPreview(id: string, actor?: AuthUser) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user) throw notFound("User");

    if (actor && !actor.permissions.has(PERMISSIONS.USERS_MANAGE) && user.candidate) {
      await this.assertScopedCandidateAccess(user.candidate.id, actor);
    }

    const roleCodes = user.roles.map((r) => r.role.code);
    const candidateId = user.candidate?.id;

    const [applications, interviews, completedInterviews, answers, recordings, activeRecordings, hrReviews, assessments, authoredRemarks] =
      await Promise.all([
        candidateId ? this.prisma.application.count({ where: { candidateId } }) : 0,
        candidateId ? this.prisma.interviewSession.count({ where: { candidateId } }) : 0,
        candidateId ? this.prisma.interviewSession.count({ where: { candidateId, status: { in: ["COMPLETED", "SUBMITTED"] } } }) : 0,
        candidateId ? this.prisma.interviewAnswer.count({ where: { session: { candidateId } } }) : 0,
        candidateId ? this.prisma.interviewRecording.count({ where: { candidateId, deletedAt: null } }) : 0,
        candidateId ? this.prisma.interviewRecording.count({ where: { candidateId, status: { in: ["RECORDING", "UPLOADING"] } } }) : 0,
        candidateId ? this.prisma.hrReview.count({ where: { application: { candidateId } } }) : 0,
        candidateId ? this.prisma.assessmentReport.count({ where: { session: { candidateId } } }) : 0,
        this.prisma.hrRemark.count({ where: { authorId: id } }),
      ]);

    const hasHistory = completedInterviews > 0 || answers > 0 || recordings > 0 || hrReviews > 0 || assessments > 0 || authoredRemarks > 0;
    const blockers: string[] = [];

    if (actor && id === actor.id) blockers.push("You cannot delete your own signed-in account.");
    if (roleCodes.includes("SUPER_ADMIN")) {
      blockers.push("Protected Super Admin accounts cannot be deleted through user management.");
    }
    if (activeRecordings > 0) {
      blockers.push("An interview recording upload is currently active for this user.");
    }

    const canDirectDelete =
      !blockers.length &&
      (!actor ||
        actor.permissions.has(PERMISSIONS.USERS_MANAGE) ||
        ((actor.permissions as Set<string>).has("candidates:delete") && !!candidateId && roleCodes.every((r) => r === "CANDIDATE")));

    return {
      alreadyDeleted: !!user.deletedAt,
      user: {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        status: user.status,
        roles: roleCodes,
        isFirebaseBacked: isRealFirebaseUid(user.firebaseUid),
        isAdminCredential: !!user.adminCredential,
        deletedAt: user.deletedAt,
      },
      candidate: user.candidate ? { id: user.candidate.id, fullName: user.candidate.fullName } : null,
      counts: { applications, interviews, completedInterviews, answers, recordings, hrReviews, assessments },
      strategy: hasHistory ? ("anonymize_retain_history" as const) : ("hard_delete_disposable" as const),
      canDirectDelete,
      canRequestDeletion: !blockers.length && !!candidateId && roleCodes.every((r) => r === "CANDIDATE"),
      blockers,
    };
  }

  private shape = (u: ShapedSource) => ({
    id: u.id,
    email: u.email,
    emailVerified: u.emailVerified,
    displayName: u.displayName,
    status: u.status,
    lastLoginAt: u.lastLoginAt,
    deletedAt: u.deletedAt,
    createdAt: u.createdAt,
    roles: u.roles.map((r) => r.role.code),
    identities: u.identities.map((i) => i.provider),
    isFirebaseBacked: isRealFirebaseUid(u.firebaseUid),
    isAdminCredential: !!u.adminCredential,
    mustChangePassword: u.adminCredential?.mustChangePassword ?? false,
    candidate: u.candidate
      ? {
          id: u.candidate.id,
          fullName: u.candidate.fullName,
          phone: u.candidate.phone,
          location: u.candidate.location,
          category: u.candidate.category,
          applications: u.candidate.applications,
        }
      : null,
  });
}

@ApiTags("users")
@ApiBearerAuth()
@Controller("users")
export class UsersController {
  constructor(private readonly svc: UsersService) {}

  @Get("assignees")
  @RequirePermissions(PERMISSIONS.APPLICATIONS_READ)
  @ApiOperation({ summary: "Active staff accounts assignable to applications." })
  assignees() {
    return this.svc.listAssignees();
  }

  @Get()
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  list(@Query() q: UserQueryDto) {
    return this.svc.list(q);
  }

  @Get(":id")
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  detail(@Param("id", ParseUUIDPipe) id: string) {
    return this.svc.getDetail(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  @ApiOperation({ summary: "Create a candidate account (with optional Firebase sync & application) or local staff credential." })
  create(@Body() dto: CreateUserDto, @Ctx() ctx: RequestContext) {
    return this.svc.create(dto, ctx);
  }

  @Patch(":id")
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  updateProfile(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto, @Ctx() ctx: RequestContext) {
    return this.svc.updateProfile(id, dto, ctx);
  }

  @Patch(":id/roles")
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  roles(@Param("id", ParseUUIDPipe) id: string, @Body() dto: SetRolesDto, @Ctx() ctx: RequestContext) {
    return this.svc.setRoles(id, dto, ctx);
  }

  @Patch(":id/status")
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  status(@Param("id", ParseUUIDPipe) id: string, @Body() dto: SetStatusDto, @Ctx() ctx: RequestContext) {
    return this.svc.setStatus(id, dto, ctx);
  }

  @Patch(":id/candidate")
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  link(@Param("id", ParseUUIDPipe) id: string, @Body() dto: LinkCandidateDto, @Ctx() ctx: RequestContext) {
    return this.svc.linkCandidate(id, dto, ctx);
  }

  @Get(":id/deletion-preview")
  @RequirePermissions(PERMISSIONS.CANDIDATES_READ)
  deletionPreview(@Param("id", ParseUUIDPipe) id: string, @Ctx() { user }: RequestContext) {
    if (!user.permissions.has(PERMISSIONS.USERS_MANAGE) && !user.permissions.has(PERMISSIONS.CANDIDATES_WRITE)) {
      throw forbidden("Account deletion preview requires user management or candidate write permission.");
    }
    return this.svc.deletionPreview(id, user);
  }

  @Post(":id/deletion-request")
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.CANDIDATES_WRITE)
  requestDeletion(@Param("id", ParseUUIDPipe) id: string, @Body() dto: DeletionRequestDto, @Ctx() ctx: RequestContext) {
    return this.svc.requestDeletion(id, dto, ctx);
  }

  @Delete(":id")
  @RequirePermissions(PERMISSIONS.CANDIDATES_WRITE)
  remove(@Param("id", ParseUUIDPipe) id: string, @Body() dto: DeleteUserDto, @Ctx() ctx: RequestContext) {
    return this.svc.deleteUser(id, dto, ctx);
  }
}

@Module({ controllers: [UsersController], providers: [UsersService], exports: [UsersService] })
export class UsersModule {}
