import { Injectable, OnApplicationBootstrap, OnModuleDestroy, HttpStatus } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { RecordingStorage } from "../../integrations/storage/recording-storage";
import { AccessScope } from "../../common/access-scope";
import { AppError, forbidden, notFound, conflict } from "../../common/errors";
import type { AuthUser } from "../../common/auth-user";
import type { EnvironmentVariables } from "../../config/env.validation";
import { AuditService } from "../audit/audit.module";
import { requireRecordingConsent, RECORDING_CONSENT_VERSION } from "./consent";
import { BeginRecordingDto, PartDto, CompleteRecordingDto, RecordingEventDto, TECHNICAL_EVENT_TYPES } from "./recordings.dto";

const PART_BYTES = 5 * 1024 * 1024;

const TECHNICAL_EVENTS = new Set<string>(TECHNICAL_EVENT_TYPES);

const select = {
  id: true,
  status: true,
  contentType: true,
  sizeBytes: true,
  durationMs: true,
  consentAt: true,
  consentId: true,
  segmentIndex: true,
  recordingType: true,
  missingChunks: true,
  interruptionReason: true,
  cameraStatus: true,
  cameraPermission: true,
  lastUploadAt: true,
  startedAt: true,
  endedAt: true,
  policyReference: true,
  monitoringConsent: true,
  cameraConsent: true,
  systemAudioConsent: true,
  displaySurface: true,
  retentionUntil: true,
  completedAt: true,
  deletedAt: true,
  createdAt: true,
  _count: { select: { segments: true } },
} satisfies Prisma.InterviewRecordingSelect;

type Tx = Parameters<Parameters<PrismaService["$transaction"]>[0]>[0];

@Injectable()
export class RecordingsService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private cleaning = false;

  constructor(
    private db: PrismaService,
    private config: ConfigService<EnvironmentVariables, true>,
    private storage: RecordingStorage,
    private scope: AccessScope,
    private audit: AuditService,
  ) {}

  private get<K extends keyof EnvironmentVariables>(key: K) {
    return this.config.get(key, { infer: true });
  }

  async policy() {
    const blockers: string[] = [];
    if (!this.get("RECORDING_ENABLED")) blockers.push("recording_disabled");
    if (!this.get("RECORDING_UPLOAD_ENABLED")) blockers.push("upload_disabled");
    if (!this.get("RECORDING_RETENTION_DAYS")) blockers.push("retention_missing");
    if (!this.get("RECORDING_POLICY_REFERENCE").trim()) blockers.push("policy_reference_missing");
    if (!this.get("RECORDING_SUPPORT_EMAIL").trim()) blockers.push("support_contact_missing");
    if (!this.storage.configured) blockers.push("storage_configuration_missing");

    const configured =
      this.get("RECORDING_ENABLED") &&
      this.get("RECORDING_UPLOAD_ENABLED") &&
      this.get("RECORDING_RETENTION_DAYS") > 0 &&
      !!this.get("RECORDING_POLICY_REFERENCE").trim() &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.get("RECORDING_SUPPORT_EMAIL"));
    const available = configured && (await this.storage.ready());
    if (configured && !available) blockers.push(this.storage.readinessIssue ?? "storage_not_ready");

    return {
      available,
      mode: this.get("RECORDING_MODE"),
      storageDriver: this.storage.storageDriver ?? "s3",
      blockers: [...new Set(blockers)],
      reason: available
        ? null
        : "Recording is unavailable until approved privacy, retention and private storage settings are ready. You may continue the existing interview without recording or request an alternative assessment.",
      policyReference: this.get("RECORDING_POLICY_REFERENCE"),
      consentVersion: RECORDING_CONSENT_VERSION,
      retentionDays: this.get("RECORDING_RETENTION_DAYS"),
      supportEmail: this.get("RECORDING_SUPPORT_EMAIL"),
      screenRequirement: this.get("RECORDING_SCREEN_REQUIREMENT"),
      cameraEnabled: this.get("RECORDING_CAMERA_ENABLED"),
      monitoringEnabled: this.get("RECORDING_MONITORING_ENABLED"),
      partBytes: PART_BYTES,
      chunkIntervalMs: this.get("RECORDING_CHUNK_INTERVAL_MS") ?? 6000,
      maxBytes: this.get("RECORDING_MAX_MB") * 1024 * 1024,
      width: this.get("RECORDING_WIDTH"),
      height: this.get("RECORDING_HEIGHT"),
      fps: this.get("RECORDING_FPS"),
      videoBitsPerSecond: this.get("RECORDING_VIDEO_BITRATE"),
    };
  }

  private async session(id: string, user: AuthUser, owner = false) {
    const candidate = user.roles.includes("CANDIDATE");
    if ((owner && !candidate) || (!candidate && !user.permissions.has("interviews:read"))) throw forbidden();
    const session = await this.db.interviewSession.findFirst({
      where: {
        id,
        ...(candidate
          ? { candidateId: user.candidateId ?? "00000000-0000-0000-0000-000000000000" }
          : { application: this.scope.applicationWhere(user) }),
      },
    });
    if (!session) throw notFound("Interview");
    return session;
  }

  private async recording(id: string, user: AuthUser, owner = false) {
    const r = await this.db.interviewRecording.findUnique({ where: { id } });
    if (!r) throw notFound("Recording");
    await this.session(r.sessionId, user, owner);
    return r;
  }

  private async recoverInsideTx(
    tx: Tx,
    row: { id: string; objectKey: string; uploadId: string | null; status: string; missingChunks?: number },
    actorUserId: string | null,
    reason: string,
  ) {
    if (["UPLOADED", "INTERRUPTED_RECOVERED", "CANCELLED", "DELETED"].includes(row.status)) {
      return { id: row.id, status: row.status, recoveredChunks: 0, totalBytes: 0, missingChunks: row.missingChunks ?? 0 };
    }

    if (this.storage.storageDriver === "local" && row.uploadId) {
      const result = await this.storage.assemblePartialLocal(row.objectKey, row.uploadId);
      const missingCount = result.missingChunks.length;
      const now = new Date();
      if (result.recoveredChunks > 0) {
        await tx.interviewRecording.update({
          where: { id: row.id },
          data: {
            status: "INTERRUPTED_RECOVERED",
            sizeBytes: result.totalBytes,
            missingChunks: missingCount,
            interruptionReason: reason,
            endedAt: now,
            completedAt: now,
            uploadId: null,
          },
        });
        await this.audit.record(
          {
            actorUserId,
            action: "recording.interrupted_recovered",
            entityType: "recording",
            entityId: row.id,
            summary: { recoveredChunks: result.recoveredChunks, missingChunks: missingCount, reason },
          },
          tx,
        );
        return { id: row.id, status: "INTERRUPTED_RECOVERED", recoveredChunks: result.recoveredChunks, totalBytes: result.totalBytes, missingChunks: missingCount };
      }

      await tx.interviewRecording.update({
        where: { id: row.id },
        data: {
          status: "CANCELLED",
          interruptionReason: reason,
          missingChunks: missingCount,
          endedAt: now,
          deletedAt: now,
          uploadId: null,
        },
      });
      await tx.recordingSegment.deleteMany({ where: { recordingId: row.id } });
      await this.audit.record(
        { actorUserId, action: "recording.interrupted_empty", entityType: "recording", entityId: row.id, summary: { reason } },
        tx,
      );
      return { id: row.id, status: "CANCELLED", recoveredChunks: 0, totalBytes: 0, missingChunks: missingCount };
    }

    // S3 multipart fallback: abort unfinished upload safely without false completion.
    if (row.uploadId) {
      await this.storage.abort(row.objectKey, row.uploadId).catch(() => undefined);
    }
    const now = new Date();
    await tx.interviewRecording.update({
      where: { id: row.id },
      data: { status: "CANCELLED", interruptionReason: reason, endedAt: now, deletedAt: now, uploadId: null },
    });
    await tx.recordingSegment.deleteMany({ where: { recordingId: row.id } });
    return { id: row.id, status: "CANCELLED", recoveredChunks: 0, totalBytes: 0, missingChunks: 0 };
  }

  async begin(dto: BeginRecordingDto, user: AuthUser) {
    const session = await this.session(dto.sessionId, user, true);
    if (this.get("RECORDING_MODE") === "local_test" && !user.email?.endsWith("@example.test")) {
      throw forbidden("The local recording lab accepts fictional example.test identities only.");
    }
    const policy = await this.policy();
    if (
      !policy.available ||
      !dto.consent ||
      dto.policyReference !== policy.policyReference ||
      (dto.cameraConsent && !policy.cameraEnabled) ||
      (dto.monitoringConsent && !policy.monitoringEnabled)
    ) {
      throw forbidden("Recording consent or approved policy is unavailable.");
    }
    if (!policy.cameraEnabled && dto.cameraConsent) {
      throw forbidden("Camera recording is disabled by policy.");
    }
    if (policy.screenRequirement === "full_display" && dto.displaySurface !== "monitor") {
      throw forbidden("This recording requires sharing an entire display. Use the alternative assessment if unavailable.");
    }
    if (session.status !== "IN_PROGRESS" || session.expiresAt <= new Date()) {
      throw conflict("CONFLICT", "Start or resume the interview before recording.");
    }

    let external: { key: string; uploadId: string } | undefined;
    try {
      return await this.db.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM interview_sessions WHERE id = ${session.id}::uuid FOR NO KEY UPDATE`;
          const currentSession = await tx.interviewSession.findUniqueOrThrow({ where: { id: session.id } });
          if (currentSession.status !== "IN_PROGRESS" || currentSession.expiresAt <= new Date()) {
            throw conflict("CONFLICT", "The interview is no longer active.");
          }

          if (!dto.consentId) throw new AppError("RECORDING_CONSENT_REQUIRED", "Review recording consent before starting capture.", HttpStatus.CONFLICT);
          const latest = await tx.interviewConsent.findFirst({ where: { sessionId: session.id }, orderBy: [{ consentedAt: "desc" }, { id: "desc" }] });
          const consent = requireRecordingConsent(latest, session.id, session.candidateId, policy.policyReference, policy.cameraEnabled, dto.consentId);
          if ((dto.monitoringConsent && !consent.monitoringGranted) || (dto.cameraConsent && !consent.cameraGranted) || (dto.systemAudioConsent && !consent.systemAudioGranted) || (policy.cameraEnabled && !dto.cameraConsent)) throw forbidden("The requested recording sources do not match your saved consent.");
          const prior = await tx.interviewRecording.findUnique({ where: { clientId: dto.clientId } });
          if (prior) {
            if (prior.sessionId !== session.id || prior.consentId !== consent.id) throw forbidden();
            return { id: prior.id, status: prior.status, segmentIndex: prior.segmentIndex ?? 1 };
          }

          const existingRows = await tx.interviewRecording.findMany({
            where: { sessionId: session.id },
            select: { id: true, objectKey: true, uploadId: true, status: true, segmentIndex: true, missingChunks: true, updatedAt: true },
          });

          if (existingRows.length >= 20) {
            throw conflict("CONFLICT", "Recording attempt limit reached. Contact support; confirmed answers are preserved.");
          }

          // An open segment may belong to another live tab. Never finalize it as a side effect of a new request.
          if (existingRows.some(row => ["RECORDING", "UPLOADING"].includes(row.status))) throw new AppError("RECORDING_ALREADY_ACTIVE", "A recording segment is still open. Return to its tab, or wait for recovery before retrying setup.", HttpStatus.CONFLICT);
          // Older segments are recovered explicitly before creating another segment.


          const nextSegmentIndex = existingRows.reduce((max, item) => Math.max(max, item.segmentIndex ?? 1), 0) + 1;
          const id = randomUUID();
          const key = `interviews/${session.id}/${id}`;
          const now = new Date();

          // No media bytes enter PostgreSQL. Abort external work if the transaction fails.
          const r = await tx.interviewRecording.create({
            data: {
              id,
              sessionId: session.id,
              candidateId: session.candidateId,
              consentId: consent.id,
              segmentIndex: nextSegmentIndex,
              recordingType: dto.recordingType ?? (dto.cameraConsent ? "combined_screen_camera" : "screen_only"),
              startedAt: now,
              clientId: dto.clientId,
              objectKey: key,
              contentType: dto.contentType,
              policyReference: policy.policyReference,
              monitoringConsent: dto.monitoringConsent,
              cameraConsent: dto.cameraConsent,
              systemAudioConsent: dto.systemAudioConsent,
              cameraStatus: dto.cameraStatus ?? (dto.cameraConsent ? "connected" : "off"),
              cameraPermission: dto.cameraPermission ?? (dto.cameraConsent ? "granted" : "not_requested"),
              displaySurface: dto.displaySurface,
              retentionUntil: new Date(Date.now() + policy.retentionDays * 86400000),
            },
          });

          const uploadId = await this.storage.begin(key, dto.contentType);
          external = { key, uploadId };
          try {
            await tx.interviewRecording.update({ where: { id }, data: { uploadId } });
            await this.audit.record(
              {
                actorUserId: user.id,
                action: "recording.consent",
                entityType: "recording",
                entityId: id,
                summary: { policy: policy.policyReference, monitoring: dto.monitoringConsent, segmentIndex: nextSegmentIndex },
              },
              tx,
            );
          } catch (e) {
            await this.storage.abort(key, uploadId).catch(() => undefined);
            throw e;
          }
          return { id: r.id, status: r.status, segmentIndex: r.segmentIndex ?? nextSegmentIndex };
        },
        { timeout: 45000 },
      );
    } catch (e) {
      if (external) await this.storage.abort(external.key, external.uploadId).catch(() => undefined);
      throw e;
    }
  }

  async part(id: string, dto: PartDto, user: AuthUser, requestOrigin?: string) {
    await this.recording(id, user, true);
    const fixedPartSize = this.storage.requiresFixedPartSize !== false;
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM interview_recordings WHERE id = ${id}::uuid FOR UPDATE`;
      const r = await tx.interviewRecording.findUniqueOrThrow({ where: { id }, include: { segments: true } });
      if (!r.uploadId || r.status !== "RECORDING" || r.retentionUntil <= new Date() || Date.now() - r.createdAt.getTime() > 24 * 3600000) {
        throw conflict("CONFLICT", "Recording upload is no longer open.");
      }

      const consent = r.consentId ? await tx.interviewConsent.findFirst({ where: { sessionId: r.sessionId }, orderBy: { consentedAt: "desc" } }) : null;
      requireRecordingConsent(consent, r.sessionId, r.candidateId, this.get("RECORDING_POLICY_REFERENCE"), this.get("RECORDING_CAMERA_ENABLED"), r.consentId ?? "");
      const maxBytes = this.get("RECORDING_MAX_MB") * 1024 * 1024;
      if (fixedPartSize) {
        if ((dto.partNumber - 1) * PART_BYTES + dto.sizeBytes > maxBytes) throw forbidden("Recording size limit reached.");
      } else {
        const existingBytes = (r.segments ?? [])
          .filter((s) => s.partNumber !== dto.partNumber)
          .reduce((sum, s) => sum + s.sizeBytes, 0);
        if (existingBytes + dto.sizeBytes > maxBytes) throw forbidden("Recording size limit reached.");
      }

      await tx.recordingSegment.upsert({
        where: { recordingId_partNumber: { recordingId: id, partNumber: dto.partNumber } },
        create: { recordingId: id, ...dto },
        update: { sizeBytes: dto.sizeBytes },
      });
      return { url: await this.storage.partUrl(r.objectKey, r.uploadId, dto.partNumber, dto.sizeBytes, requestOrigin, id), expiresInSeconds: 60 };
    });
  }

  async uploadLocalPart(id: string, partNumber: number, uploadId: string, declaredSize: number, exp: string, sig: string, bytes: Buffer) {
    return this.db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM interview_recordings WHERE id=${id}::uuid FOR UPDATE`;
    const r = await tx.interviewRecording.findUnique({ where: { id } });
    if (!r || r.deletedAt || r.status !== "RECORDING" || r.uploadId !== uploadId || r.retentionUntil <= new Date()) {
      throw conflict("CONFLICT", "Recording upload is not open.");
    }
    const consent = r.consentId ? await tx.interviewConsent.findFirst({ where: { sessionId: r.sessionId }, orderBy: { consentedAt: "desc" } }) : null;
    requireRecordingConsent(consent, r.sessionId, r.candidateId, this.get("RECORDING_POLICY_REFERENCE"), this.get("RECORDING_CAMERA_ENABLED"), r.consentId ?? "");
    try {
      const result = await this.storage.writeLocalPart(id, uploadId, partNumber, declaredSize, exp, sig, bytes);
      await tx.interviewRecording.update({ where: { id }, data: { lastUploadAt: new Date() } }).catch(() => undefined);
      return result;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg === "INVALID_PART_SIGNATURE") throw forbidden("Signed upload chunk link is invalid or expired.");
      if (msg === "PART_SIZE_MISMATCH") throw conflict("CONFLICT", "Uploaded chunk size mismatch.");
      throw e;
    }
    }, { timeout: 15000 });
  }

  async complete(id: string, dto: CompleteRecordingDto, user: AuthUser) {
    await this.recording(id, user, true);
    const fixedPartSize = this.storage.requiresFixedPartSize !== false;
    return this.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM interview_recordings WHERE id = ${id}::uuid FOR UPDATE`;
        const r = await tx.interviewRecording.findUniqueOrThrow({ where: { id }, include: { segments: { orderBy: { partNumber: "asc" } } } });
        if (r.status === "UPLOADED" || r.status === "INTERRUPTED_RECOVERED") return { status: r.status, segmentIndex: r.segmentIndex ?? 1 };
        if (r.status !== "RECORDING" || r.retentionUntil <= new Date() || !r.uploadId) {
          throw conflict("CONFLICT", "Recording cannot be completed.");
        }
        if (
          r.segments.length !== dto.partsCount ||
          r.segments.some((p, i) => p.partNumber !== i + 1 || (fixedPartSize && i < dto.partsCount - 1 && p.sizeBytes !== PART_BYTES))
        ) {
          throw conflict("CONFLICT", "Recording parts are incomplete.");
        }
        const expectedSize = r.segments.reduce((sum, p) => sum + p.sizeBytes, 0);
        if (!expectedSize || expectedSize > this.get("RECORDING_MAX_MB") * 1024 * 1024) {
          throw forbidden("Recording size limit exceeded.");
        }
        let object = await this.storage.head(r.objectKey);
        if (!object) {
          const parts = await this.storage.parts(r.objectKey, r.uploadId);
          if (parts.length !== dto.partsCount || parts.some((p, i) => p.partNumber !== i + 1 || p.size !== r.segments[i]?.sizeBytes)) {
            throw conflict("CONFLICT", "Storage has not confirmed all recording parts.");
          }
          await this.storage.complete(r.objectKey, r.uploadId, parts);
          object = await this.storage.head(r.objectKey);
        }
        if (!object || object.size !== expectedSize || object.type !== r.contentType) {
          throw new AppError("CONFLICT", "Storage verification failed. Retry or contact support.", HttpStatus.CONFLICT);
        }

        const nextStatus = dto.interrupted ? "INTERRUPTED_RECOVERED" : "UPLOADED";
        const now = new Date();
        await tx.interviewRecording.update({
          where: { id },
          data: {
            status: nextStatus,
            sizeBytes: object.size,
            durationMs: dto.durationMs,
            interruptionReason: dto.interrupted ? dto.interruptionReason ?? "candidate_interrupted" : null,
            endedAt: now,
            completedAt: now,
            lastUploadAt: r.lastUploadAt ?? now,
            uploadId: null,
          },
        });
        await this.audit.record(
          {
            actorUserId: user.id,
            action: dto.interrupted ? "recording.interrupted_recovered" : "recording.upload_verified",
            entityType: "recording",
            entityId: id,
          },
          tx,
        );
        return { status: nextStatus, segmentIndex: r.segmentIndex ?? 1 };
      },
      { timeout: 45000 },
    );
  }

  async heartbeat(id: string, user: AuthUser) {
    const recording = await this.recording(id, user, true);
    return this.db.$transaction(async tx => {
      // Serialize consent/session writers without blocking the KEY SHARE lock
      // acquired by event foreign keys while their recording row is locked.
      await tx.$queryRaw`SELECT id FROM interview_sessions WHERE id = ${recording.sessionId}::uuid FOR NO KEY UPDATE`;
      const consent = await tx.interviewConsent.findFirst({ where: { sessionId: recording.sessionId }, orderBy: [{ consentedAt: "desc" }, { id: "desc" }] });
      requireRecordingConsent(consent, recording.sessionId, recording.candidateId, this.get("RECORDING_POLICY_REFERENCE"), this.get("RECORDING_CAMERA_ENABLED"), recording.consentId ?? "");
      const updated = await tx.interviewRecording.updateMany({ where: { id, status: "RECORDING", deletedAt: null }, data: { updatedAt: new Date() } });
      if (!updated.count) throw conflict("RECORDING_NOT_ACTIVE", "Recording is no longer active. Retry setup.");
      return { active: true };
    });
  }

  async recover(id: string, user: AuthUser, reason = "unexpected_interruption", clientId?: string) {
    await this.recording(id, user, true);
    return this.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM interview_recordings WHERE id = ${id}::uuid FOR UPDATE`;
        const r = await tx.interviewRecording.findUniqueOrThrow({ where: { id }, include: { segments: { orderBy: { partNumber: "asc" } } } });
        if (["RECORDING", "UPLOADING"].includes(r.status) && Date.now() - r.updatedAt.getTime() < 45000 && clientId !== r.clientId) throw new AppError("RECORDING_STILL_ACTIVE", "This recording may still be active in another tab. Close that capture and retry recovery after 45 seconds.", HttpStatus.CONFLICT);
        return this.recoverInsideTx(tx, r, user.id, reason);
      },
      { timeout: 45000 },
    );
  }

  async list(sessionId: string, user: AuthUser) {
    await this.session(sessionId, user);
    const recordings = await this.db.interviewRecording.findMany({
      where: { sessionId },
      select,
      orderBy: [{ segmentIndex: "asc" }, { createdAt: "asc" }],
      take: 20,
    });
    const isStaff = !user.roles.includes("CANDIDATE") && user.permissions.has("interviews:read");
    const enriched = await Promise.all(
      recordings.map(async (r) => {
        if (!isStaff || !["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status)) {
          return { ...r, mediaAvailable: ["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status) };
        }
        const head = await this.storage.head(`interviews/${sessionId}/${r.id}`).catch(() => null);
        return { ...r, mediaAvailable: !!head && head.size > 0 };
      }),
    );
    return {
      recordings: enriched,
      events: await this.db.interviewSessionEvent.findMany({
        where: { sessionId },
        select: { id: true, recordingId: true, type: true, occurredAt: true, receivedAt: true, durationMs: true, captureState: true },
        orderBy: { occurredAt: "asc" },
        take: 1000,
      }),
    };
  }

  async event(id: string, dto: RecordingEventDto, user: AuthUser) {
    const r = await this.recording(id, user, true);
    const isTechnical = TECHNICAL_EVENTS.has(dto.type);
    if ((!r.monitoringConsent && !isTechnical) || ["DELETED", "CANCELLED"].includes(r.status) || r.retentionUntil <= new Date()) {
      throw forbidden("Session event consent is not active.");
    }
    const occurredAt = new Date(dto.occurredAt);
    if (occurredAt.getTime() < r.createdAt.getTime() - 60000 || occurredAt.getTime() > Date.now() + 60000) {
      throw forbidden("Invalid session event time.");
    }
    const derivedCameraStatus =
      dto.cameraStatus ??
      (dto.type === "CAMERA_CONNECTED" || dto.type === "CAMERA_PREVIEW_ACTIVE"
        ? "connected"
        : dto.type === "CAMERA_PERMISSION_REVOKED" || dto.type === "CAMERA_PERMISSION_DENIED"
          ? "permission_revoked"
          : dto.type === "CAMERA_INTERRUPTED"
            ? "disconnected"
            : dto.type === "CAMERA_PREVIEW_UNAVAILABLE"
              ? "preview_unavailable"
              : undefined);
    const derivedPermission =
      dto.cameraPermission ??
      (dto.type === "CAMERA_PERMISSION_GRANTED"
        ? "granted"
        : dto.type === "CAMERA_PERMISSION_REVOKED"
          ? "revoked"
          : dto.type === "CAMERA_PERMISSION_DENIED"
            ? "denied"
            : undefined);

    // Serialize quota/deduplication; client timestamps are observations, not evidence of misconduct.
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM interview_recordings WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.interviewRecording.findUniqueOrThrow({ where: { id } });
      if (current.deletedAt || current.retentionUntil <= new Date() || occurredAt.getTime() > (current.completedAt?.getTime() ?? current.createdAt.getTime() + 4 * 3600000) + 60000) {
        throw forbidden("Session event window has ended.");
      }
      if ((await tx.interviewSessionEvent.count({ where: { recordingId: id } })) >= 1000) {
        throw forbidden("Session event limit reached.");
      }
      const { cameraStatus: _cs, cameraPermission: _cp, ...eventRow } = dto;
      void _cs;
      void _cp;
      await tx.interviewSessionEvent.createMany({ data: [{ ...eventRow, occurredAt, sessionId: r.sessionId, recordingId: id }], skipDuplicates: true });
      if (derivedCameraStatus || derivedPermission || dto.type === "UPLOAD_CHUNK_CONFIRMED") {
        await tx.interviewRecording.update({
          where: { id },
          data: {
            ...(derivedCameraStatus ? { cameraStatus: derivedCameraStatus } : {}),
            ...(derivedPermission ? { cameraPermission: derivedPermission } : {}),
            ...(dto.type === "UPLOAD_CHUNK_CONFIRMED" ? { lastUploadAt: occurredAt } : {}),
          },
        });
      }
      return { accepted: true };
    });
  }

  async playback(id: string, user: AuthUser, requestOrigin?: string) {
    const r = await this.recording(id, user);
    if (user.roles.includes("CANDIDATE") || !user.permissions.has("interviews:review")) throw forbidden();
    if (!["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status) || r.retentionUntil <= new Date()) throw notFound("Recording");
    const session = await this.session(r.sessionId, user);
    if (!["COMPLETED", "SUBMITTED", "EXPIRED"].includes(session.status)) {
      throw conflict("CONFLICT", "Playback becomes available after the interview ends.");
    }
    if (!(await this.storage.head(r.objectKey))) throw notFound("Recording");
    await this.audit.record({ actorUserId: user.id, action: "recording.playback_authorized", entityType: "recording", entityId: id });
    return {
      url: await this.storage.playback(r.objectKey, requestOrigin, id),
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      contentType: r.contentType,
      status: r.status,
      segmentIndex: r.segmentIndex ?? 1,
      missingChunks: r.missingChunks ?? 0,
    };
  }

  async streamLocal(id: string, exp: string, sig: string, rangeHeader?: string) {
    const r = await this.db.interviewRecording.findUnique({ where: { id } });
    if (!r || r.deletedAt || !["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status) || r.retentionUntil <= new Date()) {
      throw notFound("Recording");
    }
    if (!this.storage.verifyStreamSignature(id, r.objectKey, exp, sig)) {
      throw forbidden("Signed playback link expired or invalid.");
    }
    const session = await this.db.interviewSession.findUnique({ where: { id: r.sessionId }, select: { status: true } });
    if (!session || !["COMPLETED", "SUBMITTED", "EXPIRED"].includes(session.status)) {
      throw conflict("CONFLICT", "Playback becomes available after the interview ends.");
    }
    try {
      const opened = await this.storage.openLocalStream(r.objectKey, rangeHeader);
      if (!opened) throw notFound("Recording");
      return opened;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg === "INVALID_RANGE" || msg === "RANGE_NOT_SATISFIABLE") {
        throw new AppError("RANGE_NOT_SATISFIABLE", "Requested byte range is outside recording bounds.", HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE);
      }
      throw e;
    }
  }

  async remove(id: string, user: AuthUser) {
    const r = await this.recording(id, user);
    const ownerCancel = user.roles.includes("CANDIDATE") && !["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status);
    if (!ownerCancel && !user.permissions.has("users:manage")) throw forbidden();
    await this.purge(id, user.id, ownerCancel ? "CANCELLED" : "DELETED", ownerCancel);
    return { deleted: true };
  }

  private async purge(id: string, actor: string | null, status = "DELETED", incompleteOnly = false) {
    await this.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM interview_recordings WHERE id = ${id}::uuid FOR UPDATE`;
        const r = await tx.interviewRecording.findUniqueOrThrow({ where: { id } });
        if (r.deletedAt) return;
        if (incompleteOnly && ["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status)) {
          throw forbidden("Only authorized staff can delete a completed recording.");
        }
        if (r.uploadId) await this.storage.abort(r.objectKey, r.uploadId);
        await this.storage.remove(r.objectKey);
        await tx.interviewRecording.update({ where: { id }, data: { status, deletedAt: new Date(), uploadId: null } });
        await tx.interviewSessionEvent.deleteMany({ where: { recordingId: id } });
        await tx.recordingSegment.deleteMany({ where: { recordingId: id } });
        await this.audit.record({ actorUserId: actor, action: "recording.deletion_verified", entityType: "recording", entityId: id }, tx);
      },
      { timeout: 45000 },
    );
  }

  async cleanup() {
    if (this.cleaning || !this.storage.configured) return;
    this.cleaning = true;
    try {
      if (this.get("RECORDING_MODE") === "local_test") await this.storage.cleanupAbandonedUploads();
      const expired = await this.db.interviewRecording.findMany({
        where: { deletedAt: null, retentionUntil: { lte: new Date() } },
        select: { id: true },
        take: 50,
      });
      for (const r of expired) await this.purge(r.id, null).catch(() => undefined);

      // Auto-recover stale local active recordings older than 12 hours instead of deleting recoverable video.
      const stale = await this.db.interviewRecording.findMany({
        where: { deletedAt: null, status: { in: ["RECORDING", "UPLOADING"] }, createdAt: { lt: new Date(Date.now() - 12 * 3600000) } },
        select: { id: true, objectKey: true, uploadId: true, status: true, missingChunks: true },
        take: 25,
      });
      for (const row of stale) {
        await this.db.$transaction((tx) => this.recoverInsideTx(tx, row, null, "stale_session_auto_recovered")).catch(() => undefined);
      }
    } finally {
      this.cleaning = false;
    }
  }

  onApplicationBootstrap() {
    if (this.get("NODE_ENV") !== "test" && this.storage.configured) {
      this.timer = setInterval(() => void this.cleanup().catch(() => undefined), 300000);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
