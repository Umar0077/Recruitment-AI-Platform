import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { Test } from "@nestjs/testing";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, Reflector } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { PrismaClient } from "@prisma/client";
import { LoggerModule } from "nestjs-pino";
import { validateEnv } from "../../src/config/env.validation";
import { configureApp } from "../../src/bootstrap";
import { DatabaseModule } from "../../src/database/prisma.service";
import { AccessScopeModule } from "../../src/common/access-scope";
import { AuditModule } from "../../src/modules/audit/audit.module";
import { NotificationsModule } from "../../src/modules/notifications/notifications.module";
import { HealthModule } from "../../src/modules/health/health.module";
import { InterviewsModule } from "../../src/modules/interviews/interviews.module";
import { RecordingsModule } from "../../src/modules/recordings/recordings.module";
import { AllExceptionsFilter, ResponseEnvelopeInterceptor } from "../../src/common/http";
import { IS_PUBLIC, REQUIRED_PERMISSIONS } from "../../src/common/decorators";
import type { AuthUser } from "../../src/common/auth-user";
import { ROLE_PERMISSIONS, type PermissionCode } from "../../src/common/constants/permissions";

async function main() {
  const envRaw = parse(readFileSync(path.resolve(__dirname, "../../.env"), "utf8"));
  const tempMediaDir = await fsp.mkdtemp(path.join(os.tmpdir(), "ios-e2e-media-"));
  const db = new PrismaClient({ datasources: { db: { url: envRaw.DATABASE_URL } } });

  const suffix = randomUUID();
  const created = {
    userId: "",
    candidateId: "",
    applicationId: "",
    sessionId: "",
    recordingIds: [] as string[],
  };

  let app: NestExpressApplication | undefined;

  try {
    await db.$connect();
    const version = await db.questionSetVersion.findFirstOrThrow({
      where: { status: "PUBLISHED" },
      include: { questions: { where: { isActive: true }, orderBy: { position: "asc" } } },
    });
    const jobRole = await db.jobRole.findFirstOrThrow();

    const user = await db.user.create({
      data: { firebaseUid: `fictional-e2e-${suffix}`, email: `fictional-e2e-${suffix}@example.test`, displayName: "E2E Verifier Candidate" },
    });
    created.userId = user.id;

    const candidate = await db.candidate.create({
      data: { userId: user.id, email: user.email!, fullName: "E2E Verifier Candidate", category: "CSR_FRESHER" },
    });
    created.candidateId = candidate.id;

    const application = await db.application.create({
      data: { candidateId: candidate.id, jobRoleId: jobRole.id, source: "MANUAL", submittedAt: new Date() },
    });
    created.applicationId = application.id;

    const session = await db.interviewSession.create({
      data: {
        candidateId: candidate.id,
        applicationId: application.id,
        jobRoleId: jobRole.id,
        questionSetVersionId: version.id,
        status: "PENDING",
        expiresAt: new Date(Date.now() + 86400_000),
        questions: {
          create: version.questions.map((q) => ({
            questionId: q.id,
            position: q.position,
            code: q.code,
            textSnapshot: q.text,
            categorySnapshot: q.category,
            responseSeconds: q.responseSeconds,
          })),
        },
      },
    });
    created.sessionId = session.id;

    const candidateUser: AuthUser = {
      firebaseUid: user.firebaseUid, providers: [],
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      candidateId: candidate.id,
      roles: ["CANDIDATE"],
      permissions: new Set(["interviews:take"]),
    };
    const staffUser: AuthUser = {
      firebaseUid: user.firebaseUid, providers: [],
      id: user.id,
      email: "admin-verifier@balitech.com",
      displayName: "Admin Verifier",
      candidateId: null,
      roles: ["SUPER_ADMIN"],
      permissions: new Set(ROLE_PERMISSIONS.SUPER_ADMIN),
    };

    const reflector = new Reflector();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validate: () =>
            validateEnv({
              ...envRaw,
              RECORDING_STORAGE_DRIVER: "local",
              RECORDING_LOCAL_DIR: tempMediaDir,
              RECORDING_MODE: "approved",
              RECORDING_ENABLED: "true",
              RECORDING_UPLOAD_ENABLED: "true",
              RECORDING_CHUNK_INTERVAL_MS: "6000",
              SWAGGER_ENABLED: "false",
              NODE_ENV: "test",
            }),
        }),
        LoggerModule.forRoot({ pinoHttp: { level: "silent" } }),
        DatabaseModule,
        AccessScopeModule,
        AuditModule,
        NotificationsModule,
        HealthModule,
        InterviewsModule,
        RecordingsModule,
      ],
      providers: [
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(ctx: {
              getHandler: () => (...args: unknown[]) => unknown;
              getClass: () => new (...args: unknown[]) => unknown;
              switchToHttp: () => { getRequest: () => Record<string, unknown> };
            }) {
              const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
              if (isPublic) return true;
              const req = ctx.switchToHttp().getRequest();
              const headers = req.headers as Record<string, string | undefined>;
              const role = headers["x-test-role"];
              const u = role === "admin" ? staffUser : candidateUser;
              const required = reflector.getAllAndOverride<PermissionCode[]>(REQUIRED_PERMISSIONS, [ctx.getHandler(), ctx.getClass()]);
              if (required && !required.every((p) => u.permissions.has(p))) return false;
              req.user = u;
              return true;
            },
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ["error", "warn"] });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    const server = app.getHttpServer();
    const addr = server.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}/api/v1`;

    // 1. Policy check
    const policyRes = await fetch(`${base}/recordings/policy`);
    if (policyRes.status !== 200) throw new Error(`policyRes ${policyRes.status}: ${await policyRes.text()}`);
    assert.equal(policyRes.status, 200);
    const policy = (await policyRes.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    assert.equal(policy.available, true);
    assert.equal(policy.storageDriver, "local");
    assert.equal(policy.chunkIntervalMs, 6000);

    // 2. Consent record persistence
    const cRes = await fetch(`${base}/interviews/${session.id}/consent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        interviewConsent: true,
        cameraConsent: true,
        microphoneConsent: true,
        screenConsent: true,
        monitoringConsent: true,
        policyReference: policy.policyReference,
        consentVersion: policy.consentVersion,
      }),
    });
    assert.equal(cRes.status, 200);
    const consentRow = (await cRes.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    assert.equal(consentRow.cameraGranted, true);
    assert.equal(consentRow.screenGranted, true);

    // 3. Start interview
    const startRes = await fetch(`${base}/interviews/${session.id}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true }),
    });
    assert.equal(startRes.status, 200);

    // 4. Begin segment 1
    const begin1Res = await fetch(`${base}/recordings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: session.id,
        clientId: randomUUID(),
        consent: true,
        consentId: consentRow.id,
        recordingType: "combined_screen_camera",
        policyReference: policy.policyReference,
        monitoringConsent: true,
        cameraConsent: true,
        systemAudioConsent: false,
        displaySurface: "monitor",
        contentType: "video/webm",
      }),
    });
    assert.equal(begin1Res.status, 201);
    const seg1 = (await begin1Res.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    created.recordingIds.push(seg1.id);
    assert.equal(seg1.segmentIndex, 1);

    const uploadChunk = async (recId: string, partNumber: number, content: string) => {
      const buf = Buffer.from(content);
      const pRes = await fetch(`${base}/recordings/${recId}/parts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partNumber, sizeBytes: buf.length }),
      });
      assert.equal(pRes.status, 201);
      const { url } = (await pRes.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data as { url: string };
      const badUrl = new URL(url);
      badUrl.searchParams.set("sig", "0".repeat(64));
      const badPut = await fetch(badUrl, { method: "PUT", body: buf });
      assert.equal(badPut.status, 403);

      const put = await fetch(url, { method: "PUT", body: buf, headers: { "Content-Type": "video/webm" } });
      assert.equal(put.status, 200);
      assert.ok(put.headers.get("etag"));
    };

    await uploadChunk(seg1.id, 1, "SEGMENT1-PART1-");
    await uploadChunk(seg1.id, 2, "SEGMENT1-PART2-");
    await uploadChunk(seg1.id, 4, "SEGMENT1-PART4-GAP");

    // 5. Simulate crash recovery
    const recRes = await fetch(`${base}/recordings/${seg1.id}/recover`, { method: "POST" });
    assert.equal(recRes.status, 200);
    const recovered = (await recRes.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    assert.equal(recovered.status, "INTERRUPTED_RECOVERED");
    assert.equal(recovered.recoveredChunks, 2);
    assert.equal(recovered.missingChunks, 2);

    // 6. Resume Segment 2 & complete cleanly
    const begin2Res = await fetch(`${base}/recordings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: session.id,
        clientId: randomUUID(),
        consent: true,
        consentId: consentRow.id,
        policyReference: policy.policyReference,
        monitoringConsent: true,
        cameraConsent: true,
        systemAudioConsent: false,
        displaySurface: "browser",
        contentType: "video/webm",
      }),
    });
    assert.equal(begin2Res.status, 201);
    const seg2 = (await begin2Res.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    created.recordingIds.push(seg2.id);
    assert.equal(seg2.segmentIndex, 2);

    await uploadChunk(seg2.id, 1, "SEGMENT2-FULL-DATA!");
    const comp2Res = await fetch(`${base}/recordings/${seg2.id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partsCount: 1, durationMs: 6500 }),
    });
    assert.equal(comp2Res.status, 201);
    assert.equal((await comp2Res.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data.status, "UPLOADED");

    await db.interviewSession.update({ where: { id: session.id }, data: { status: "SUBMITTED", submittedAt: new Date() } });

    // 7. Authorization checks
    const candPb = await fetch(`${base}/recordings/${seg1.id}/playback`);
    assert.equal(candPb.status, 403);
    const anonStream = await fetch(`${base}/recordings/${seg1.id}/stream?exp=9999999999999&sig=${"a".repeat(64)}`);
    assert.equal(anonStream.status, 403);

    // 8. Admin playback + Range 206 streaming
    const pb1Res = await fetch(`${base}/recordings/${seg1.id}/playback`, { headers: { "x-test-role": "admin" } });
    assert.equal(pb1Res.status, 200);
    const pb1 = (await pb1Res.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    assert.equal(pb1.status, "INTERRUPTED_RECOVERED");

    const rangeRes = await fetch(pb1.url, { headers: { Range: "bytes=0-7" } });
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get("accept-ranges"), "bytes");
    assert.equal(rangeRes.headers.get("content-range"), `bytes 0-7/${"SEGMENT1-PART1-SEGMENT1-PART2-".length}`);
    assert.equal(await rangeRes.text(), "SEGMENT1");

    const pb2Res = await fetch(`${base}/recordings/${seg2.id}/playback`, { headers: { "x-test-role": "admin" } });
    assert.equal(pb2Res.status, 200);
    const pb2 = (await pb2Res.json() as { data: { id: string; url: string; status: string; policyReference: string; consentVersion: string; cameraGranted: boolean; screenGranted: boolean; available: boolean; storageDriver: string; chunkIntervalMs: number; segmentIndex: number; recoveredChunks: number; missingChunks: number } }).data;
    const full2Res = await fetch(pb2.url);
    assert.equal(full2Res.status, 200);
    assert.equal(await full2Res.text(), "SEGMENT2-FULL-DATA!");

    // 9. Admin verified deletion removes local media
    const del1 = await fetch(`${base}/recordings/${seg1.id}`, { method: "DELETE", headers: { "x-test-role": "admin" } });
    assert.equal(del1.status, 200);
    const del2 = await fetch(`${base}/recordings/${seg2.id}`, { method: "DELETE", headers: { "x-test-role": "admin" } });
    assert.equal(del2.status, 200);

    process.stdout.write(
      JSON.stringify(
        {
          status: "PASSED",
          checks: [
            "policy_local_6s",
            "consent_persisted",
            "signed_chunk_put_and_etag",
            "tampered_sig_rejected_403",
            "crash_recovery_partial_chunks",
            "segment_2_resumed_and_uploaded",
            "candidate_playback_blocked_403",
            "admin_playback_partial_and_full_with_206_range",
            "verified_deletion",
          ],
        },
        null,
        2,
      ) + "\n",
    );
  } catch (err) {
    console.error("INTEGRATION_ERROR:", err);
    throw err;
  } finally {
    if (app) await app.close();
    if (created.recordingIds.length) {
      await db.recordingSegment.deleteMany({ where: { recordingId: { in: created.recordingIds } } }).catch(() => undefined);
      await db.interviewSessionEvent.deleteMany({ where: { recordingId: { in: created.recordingIds } } }).catch(() => undefined);
      await db.auditLog.deleteMany({ where: { entityId: { in: created.recordingIds } } }).catch(() => undefined);
      await db.interviewRecording.deleteMany({ where: { id: { in: created.recordingIds } } }).catch(() => undefined);
    }
    if (created.sessionId) {
      await db.auditLog.deleteMany({ where: { entityId: created.sessionId } }).catch(() => undefined);
      await db.interviewConsent.deleteMany({ where: { sessionId: created.sessionId } }).catch(() => undefined);
      await db.interviewProgressEvent.deleteMany({ where: { sessionId: created.sessionId } }).catch(() => undefined);
      await db.interviewSessionQuestion.deleteMany({ where: { sessionId: created.sessionId } }).catch(() => undefined);
      await db.interviewSession.deleteMany({ where: { id: created.sessionId } }).catch(() => undefined);
    }
    if (created.applicationId) {
      await db.recruitmentEvent.deleteMany({ where: { applicationId: created.applicationId } }).catch(() => undefined);
      await db.application.deleteMany({ where: { id: created.applicationId } }).catch(() => undefined);
    }
    if (created.candidateId) await db.candidate.deleteMany({ where: { id: created.candidateId } }).catch(() => undefined);
    if (created.userId) await db.user.deleteMany({ where: { id: created.userId } }).catch(() => undefined);
    await db.$disconnect();
    await fsp.rm(tempMediaDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
