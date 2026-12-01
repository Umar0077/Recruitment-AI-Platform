import "reflect-metadata";
import { randomUUID } from "node:crypto";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { ConfigService } from "@nestjs/config";
import { RecordingStorage } from "../../src/integrations/storage/recording-storage";
import { RecordingsService } from "../../src/modules/recordings/recordings.service";
import { EnvironmentVariables } from "../../src/config/env.validation";
import { AccessScope } from "../../src/common/access-scope";
import type { PrismaService } from "../../src/database/prisma.service";
import type { AuditService } from "../../src/modules/audit/audit.module";
import type { AuthUser } from "../../src/common/auth-user";

const owner = { id: randomUUID(), candidateId: randomUUID(), roles: ["CANDIDATE"], permissions: new Set(["interviews:take"]) } as AuthUser;
const reviewer = { id: randomUUID(), candidateId: null, roles: ["RECRUITER"], permissions: new Set(["interviews:read", "interviews:review"]) } as AuthUser;

async function makeTempLocalConfig() {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "ios-rec-test-"));
  const cfg = new ConfigService<EnvironmentVariables, true>({
    ...new EnvironmentVariables(),
    NODE_ENV: "test",
    PORT: 4000,
    RECRUITER_SCOPE: "all",
    RECORDING_ENABLED: true,
    RECORDING_UPLOAD_ENABLED: true,
    RECORDING_MODE: "approved",
    RECORDING_STORAGE_DRIVER: "local",
    RECORDING_LOCAL_DIR: dir,
    RECORDING_SIGNING_SECRET: "local-test-signing-secret-at-least-32-chars",
    RECORDING_POLICY_REFERENCE: "BALITECH-INT-REC-V2",
    RECORDING_SUPPORT_EMAIL: "privacy@balitech.com",
    RECORDING_RETENTION_DAYS: 30,
    RECORDING_CHUNK_INTERVAL_MS: 6000,
    RECORDING_MAX_MB: 64,
  });
  return { dir, cfg, storage: new RecordingStorage(cfg) };
}

async function consumeStream(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of stream) {
    chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  }
  return Buffer.concat(chunks);
}

describe("Local RecordingStorage & Crash Recovery", () => {
  const cleanupDirs: string[] = [];

  afterEach(async () => {
    for (const dir of cleanupDirs.splice(0)) {
      await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  it("refuses public web folders and verifies private writable local storage", async () => {
    const base = await fsp.mkdtemp(path.join(os.tmpdir(), "ios-rec-pub-"));
    cleanupDirs.push(base);
    const pubCfg = new ConfigService<EnvironmentVariables, true>({
      ...new EnvironmentVariables(),
      NODE_ENV: "test",
      RECORDING_STORAGE_DRIVER: "local",
      RECORDING_LOCAL_DIR: path.join(base, "public", "videos"),
      RECORDING_SIGNING_SECRET: "local-test-signing-secret-at-least-32-chars",
    });
    const pubStorage = new RecordingStorage(pubCfg);
    expect(await pubStorage.ready()).toBe(false);
    expect(pubStorage.readinessIssue).toBe("local_storage_must_not_be_public");

    const ok = await makeTempLocalConfig();
    cleanupDirs.push(ok.dir);
    expect(await ok.storage.ready()).toBe(true);
    expect(ok.storage.requiresFixedPartSize).toBe(false);
  });

  it("writes signed variable-size chunks, completes, supports HTTP Range streaming, and verifies deletion", async () => {
    const { dir, storage } = await makeTempLocalConfig();
    cleanupDirs.push(dir);
    await storage.ready();

    const recId = randomUUID();
    const key = `interviews/${randomUUID()}/${recId}`;
    const uploadId = await storage.begin(key, "video/webm");

    const part1Buf = Buffer.from("0123456789abcdef");
    const part2Buf = Buffer.from("ghijklmnopqrstuvwxyz");
    const u1 = new URL(await storage.partUrl(key, uploadId, 1, part1Buf.length, "http://127.0.0.1:4000", recId));
    const u2 = new URL(await storage.partUrl(key, uploadId, 2, part2Buf.length, "http://127.0.0.1:4000", recId));

    // Reject tampered signature or wrong size
    await expect(
      storage.writeLocalPart(recId, uploadId, 1, part1Buf.length, u1.searchParams.get("exp")!, "0".repeat(64), part1Buf),
    ).rejects.toThrow(/INVALID_PART_SIGNATURE/);
    await expect(
      storage.writeLocalPart(recId, uploadId, 1, part1Buf.length + 1, u1.searchParams.get("exp")!, u1.searchParams.get("sig")!, part1Buf),
    ).rejects.toThrow(/INVALID_PART_SIGNATURE/);

    await storage.writeLocalPart(recId, uploadId, 1, part1Buf.length, u1.searchParams.get("exp")!, u1.searchParams.get("sig")!, part1Buf);
    await storage.writeLocalPart(recId, uploadId, 2, part2Buf.length, u2.searchParams.get("exp")!, u2.searchParams.get("sig")!, part2Buf);

    const stored = await storage.parts(key, uploadId);
    expect(stored).toHaveLength(2);
    await storage.complete(key, uploadId, stored);

    const head = await storage.head(key);
    expect(head).toEqual({ size: part1Buf.length + part2Buf.length, type: "video/webm" });

    // Range streaming
    const playbackUrl = new URL(await storage.playback(key, "http://127.0.0.1:4000", recId));
    expect(storage.verifyStreamSignature(recId, key, playbackUrl.searchParams.get("exp")!, playbackUrl.searchParams.get("sig")!)).toBe(true);

    const partial = await storage.openLocalStream(key, "bytes=10-20");
    expect(partial?.isPartial).toBe(true);
    expect(partial?.start).toBe(10);
    expect(partial?.end).toBe(20);
    const partialData = await consumeStream(partial!.stream);
    expect(partialData.toString()).toBe("abcdef" + "ghijk");

    await expect(storage.openLocalStream(key, "bytes=999-1005")).rejects.toThrow(/RANGE_NOT_SATISFIABLE/);

    await storage.remove(key);
    expect(await storage.head(key)).toBeNull();
  });

  it("recovers contiguous prefix chunks 1..k when crash leaves gap before trailing chunks", async () => {
    const { dir, storage } = await makeTempLocalConfig();
    cleanupDirs.push(dir);
    await storage.ready();

    const recId = randomUUID();
    const key = `interviews/${randomUUID()}/${recId}`;
    const uploadId = await storage.begin(key, "video/webm");

    for (const [partNo, content] of [
      [1, "chunk1-"],
      [2, "chunk2-"],
      [4, "chunk4-after-gap"],
    ] as const) {
      const buf = Buffer.from(content);
      const url = new URL(await storage.partUrl(key, uploadId, partNo, buf.length, "http://127.0.0.1:4000", recId));
      await storage.writeLocalPart(recId, uploadId, partNo, buf.length, url.searchParams.get("exp")!, url.searchParams.get("sig")!, buf);
    }

    const recovery = await storage.assemblePartialLocal(key, uploadId);
    expect(recovery.recoveredChunks).toBe(2);
    expect(recovery.missingChunks).toEqual([3, 4]);
    expect(recovery.totalBytes).toBe("chunk1-chunk2-".length);

    const head = await storage.head(key);
    expect(head?.size).toBe(recovery.totalBytes);
  });

  it("recovers abandoned recording via RecordingsService.recover and authorizes INTERRUPTED_RECOVERED playback", async () => {
    const { dir, cfg, storage } = await makeTempLocalConfig();
    cleanupDirs.push(dir);
    await storage.ready();

    const sessionId = randomUUID();
    const recId = randomUUID();
    const key = `interviews/${sessionId}/${recId}`;
    const uploadId = await storage.begin(key, "video/webm");
    const buf = Buffer.from("recoverable-video-bytes");
    const u = new URL(await storage.partUrl(key, uploadId, 1, buf.length, "http://127.0.0.1:4000", recId));
    await storage.writeLocalPart(recId, uploadId, 1, buf.length, u.searchParams.get("exp")!, u.searchParams.get("sig")!, buf);

    const session = { id: sessionId, candidateId: owner.candidateId, status: "SUBMITTED", expiresAt: new Date(Date.now() + 86400000) };
    const row = {
      id: recId,
      sessionId,
      candidateId: owner.candidateId,
      status: "RECORDING", updatedAt: new Date(Date.now() - 60000),
      objectKey: key,
      uploadId,
      contentType: "video/webm",
      segmentIndex: 1,
      missingChunks: 0,
      retentionUntil: new Date(Date.now() + 86400000),
      segments: [{ partNumber: 1, sizeBytes: buf.length }],
    };

    const db = {
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
      interviewSession: { findFirst: jest.fn().mockResolvedValue(session) },
      interviewRecording: {
        findUnique: jest.fn().mockResolvedValue(row),
        findUniqueOrThrow: jest.fn().mockResolvedValue(row),
        update: jest.fn().mockImplementation(async ({ data }) => Object.assign(row, data)),
      },
      recordingSegment: { deleteMany: jest.fn() },
    };
    db.$transaction.mockImplementation((fn) => fn(db));
    const audit = { record: jest.fn() };
    const service = new RecordingsService(db as unknown as PrismaService, cfg, storage, new AccessScope(cfg), audit as unknown as AuditService);

    const recovered = await service.recover(recId, owner, "browser_crash");
    expect(recovered.status).toBe("INTERRUPTED_RECOVERED");
    expect(recovered.recoveredChunks).toBe(1);
    expect(row.status).toBe("INTERRUPTED_RECOVERED");

    const pb = await service.playback(recId, reviewer, "http://127.0.0.1:4000");
    expect(pb.url).toContain(`/api/v1/recordings/${recId}/stream?exp=`);
    expect(pb.status).toBe("INTERRUPTED_RECOVERED");
  });

  it("tracks non-biometric technical camera health events and lastUploadAt independently of focus monitoring", async () => {
    const { dir, cfg, storage } = await makeTempLocalConfig();
    cleanupDirs.push(dir);
    await storage.ready();

    const recId = randomUUID();
    const sessionId = randomUUID();
    const now = new Date();
    const row = {
      id: recId,
      sessionId,
      candidateId: owner.candidateId,
      status: "RECORDING", updatedAt: new Date(Date.now() - 60000),
      objectKey: `interviews/${sessionId}/${recId}`,
      uploadId: await storage.begin(`interviews/${sessionId}/${recId}`, "video/webm"),
      contentType: "video/webm",
      segmentIndex: 1,
      missingChunks: 0,
      monitoringConsent: false,
      cameraStatus: "connected",
      cameraPermission: "granted",
      lastUploadAt: null as Date | null,
      createdAt: now,
      retentionUntil: new Date(Date.now() + 86400000),
      deletedAt: null,
    };

    const db = {
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
      interviewSession: { findFirst: jest.fn().mockResolvedValue({ id: sessionId, candidateId: owner.candidateId, status: "IN_PROGRESS", expiresAt: new Date(Date.now() + 86400000) }) },
      interviewRecording: {
        findUnique: jest.fn().mockResolvedValue(row),
        findUniqueOrThrow: jest.fn().mockResolvedValue(row),
        update: jest.fn().mockImplementation(async ({ data }) => Object.assign(row, data)),
      },
      interviewSessionEvent: { count: jest.fn().mockResolvedValue(0), createMany: jest.fn() },
    };
    db.$transaction.mockImplementation((fn) => fn(db));
    const service = new RecordingsService(db as unknown as PrismaService, cfg, storage, new AccessScope(cfg), { record: jest.fn() } as unknown as AuditService);

    await service.event(
      recId,
      { id: randomUUID(), type: "CAMERA_PERMISSION_REVOKED", occurredAt: new Date().toISOString(), captureState: "INTERRUPTED" },
      owner,
    );
    expect(row.cameraStatus).toBe("permission_revoked");
    expect(row.cameraPermission).toBe("revoked");
    expect(db.interviewSessionEvent.createMany).toHaveBeenCalledTimes(1);

    await expect(
      service.event(recId, { id: randomUUID(), type: "TAB_HIDDEN", occurredAt: new Date().toISOString(), captureState: "RECORDING" }, owner),
    ).rejects.toThrow(/consent/i);
  });
});
