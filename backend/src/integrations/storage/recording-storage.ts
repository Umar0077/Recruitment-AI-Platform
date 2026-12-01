import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash, createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import * as fs from "node:fs";
import { Readable } from "node:stream";
import * as fsp from "node:fs/promises";
import * as path from "node:path";
import { S3Client, ListMultipartUploadsCommand, HeadBucketCommand, GetBucketVersioningCommand, GetBucketLifecycleConfigurationCommand, GetBucketPolicyCommand, GetBucketAclCommand, GetBucketCorsCommand, CreateMultipartUploadCommand, UploadPartCommand, ListPartsCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { EnvironmentVariables } from "../../config/env.validation";

export type StoredPart = { partNumber: number; size: number; etag: string };
export type RecordingStorageDriver = "s3" | "local";
export type LocalRecoveryResult = {
  recoveredChunks: number;
  totalBytes: number;
  missingChunks: number[];
  contentType: string;
};
export type LocalStreamResult = {
  totalSize: number;
  contentType: string;
  start: number;
  end: number;
  isPartial: boolean;
  stream: Readable;
};

type LocalUploadMeta = { key: string; contentType: string; createdAt: string };
type LocalObjectMeta = { contentType: string; size: number; completedAt: string; partial?: boolean; chunksCount?: number };

const UPLOAD_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;
const PART_FILE_RE = /^part-(\d{6})\.bin$/;

/** Private multipart object storage (S3/MinIO or isolated local filesystem). Controllers never accept object keys or upload IDs from clients. */
@Injectable()
export class RecordingStorage {
  private client!: S3Client;
  private bucket = "";
  private localDir = "";
  private signingSecret = "";
  readonly storageDriver: RecordingStorageDriver;
  readonly requiresFixedPartSize: boolean;
  readonly configured: boolean;
  readinessIssue = "not_checked";

  constructor(private config: ConfigService<EnvironmentVariables, true>) {
    const get = <K extends keyof EnvironmentVariables>(key: K) => config.get(key, { infer: true });
    this.storageDriver = get("RECORDING_STORAGE_DRIVER") === "local" ? "local" : "s3";
    this.requiresFixedPartSize = this.storageDriver === "s3";

    if (this.storageDriver === "local") {
      const configuredDir = get("RECORDING_LOCAL_DIR")?.trim() || "../recording-artifacts/private-media";
      this.localDir = path.resolve(process.cwd(), configuredDir);
      this.signingSecret = get("RECORDING_SIGNING_SECRET")?.trim() || (get("NODE_ENV") === "test" ? "fictional-local-test-signing-secret-0123" : "");
      this.configured = !!(this.localDir && this.signingSecret.length >= 16);
      return;
    }

    const endpoint = get("RECORDING_S3_ENDPOINT");
    this.bucket = get("RECORDING_S3_BUCKET");
    // Scope playback capabilities separately from AWS signatures; every read rechecks deletion state.
    this.signingSecret = get("RECORDING_SIGNING_SECRET")?.trim() || createHash("sha256").update(`interviewos-private-playback:${get("RECORDING_S3_SECRET_KEY")}`).digest("hex");
    this.configured = !!(this.bucket && get("RECORDING_S3_ACCESS_KEY") && get("RECORDING_S3_SECRET_KEY"));
    this.client = new S3Client({
      endpoint: endpoint || undefined,
      region: get("RECORDING_S3_REGION"),
      forcePathStyle: get("RECORDING_S3_PATH_STYLE"),
      credentials: { accessKeyId: get("RECORDING_S3_ACCESS_KEY"), secretAccessKey: get("RECORDING_S3_SECRET_KEY") },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      maxAttempts: 2,
      requestHandler: { requestTimeout: 15000, connectionTimeout: 5000 },
    });
  }

  private objectsRoot() { return path.join(this.localDir, "objects"); }
  private partsRoot() { return path.join(this.localDir, "parts"); }

  private resolveObjectPath(key: string) {
    if (!key || key.includes("\0") || path.isAbsolute(key) || !key.startsWith("interviews/")) {
      throw new Error("INVALID_STORAGE_KEY");
    }
    const root = path.resolve(this.objectsRoot());
    const target = path.resolve(root, key);
    if (!target.startsWith(`${root}${path.sep}`)) throw new Error("INVALID_STORAGE_KEY");
    return target;
  }

  private resolveUploadDir(uploadId: string) {
    if (!UPLOAD_ID_RE.test(uploadId)) throw new Error("INVALID_UPLOAD_ID");
    const root = path.resolve(this.partsRoot());
    const target = path.resolve(root, uploadId);
    if (!target.startsWith(`${root}${path.sep}`)) throw new Error("INVALID_UPLOAD_ID");
    return target;
  }

  private signPayload(payload: string) {
    return createHmac("sha256", this.signingSecret).update(payload).digest("hex");
  }

  private verifyHmac(payload: string, expStr: string, sig: string) {
    if (!this.signingSecret || !/^\d+$/.test(expStr) || !/^[a-f0-9]{64}$/i.test(sig)) return false;
    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || Date.now() > expMs) return false;
    const expected = this.signPayload(payload);
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(sig, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  }

  private defaultOrigin() {
    const port = this.config.get("PORT", { infer: true }) || 4000;
    return `http://127.0.0.1:${port}`;
  }

  private prefix() {
    const p = (this.config.get("API_PREFIX", { infer: true }) || "api/v1").replace(/^\/+|\/+$/g, "");
    return p ? `/${p}` : "";
  }

  private partFileName(partNumber: number) {
    return `part-${String(partNumber).padStart(6, "0")}.bin`;
  }

  async ready() {
    const fail = (issue: string) => { this.readinessIssue = issue; return false; };
    if (!this.configured) return fail("storage_configuration_missing");

    if (this.storageDriver === "local") {
      try {
        const lower = this.localDir.toLowerCase();
        if (lower.includes(`${path.sep}public${path.sep}`) || lower.endsWith(`${path.sep}public`) || lower.includes(`${path.sep}static${path.sep}`)) {
          return fail("local_storage_must_not_be_public");
        }
        await fsp.mkdir(this.objectsRoot(), { recursive: true });
        await fsp.mkdir(this.partsRoot(), { recursive: true });
        const probe = path.join(this.localDir, `.ready-${randomUUID()}.tmp`);
        await fsp.writeFile(probe, "ok");
        await fsp.unlink(probe);
        this.readinessIssue = "ready";
        return true;
      } catch {
        return fail("local_storage_unwritable");
      }
    }

    let stage = "bucket_unreachable";
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      // A delete marker is not deletion of old versions. Use a dedicated, never-versioned bucket.
      stage = "versioning_check_failed";
      if ((await this.client.send(new GetBucketVersioningCommand({ Bucket: this.bucket }))).Status) return fail("versioned_bucket_unsupported");
      stage = "lifecycle_check_failed";
      const lifecycle = await this.client.send(new GetBucketLifecycleConfigurationCommand({ Bucket: this.bucket }));
      const rules = (lifecycle.Rules ?? []).filter(rule => rule.Status === "Enabled" && !rule.Filter?.Tag && !rule.Filter?.And && !rule.Filter?.ObjectSizeGreaterThan && !rule.Filter?.ObjectSizeLessThan && ["", "interviews/"].includes(rule.Filter?.Prefix ?? rule.Prefix ?? ""));
      const localCleanup = this.config.get("RECORDING_MODE", { infer: true }) === "local_test";
      if ((!localCleanup && !rules.some(rule => (rule.AbortIncompleteMultipartUpload?.DaysAfterInitiation ?? Infinity) <= 1)) || !rules.some(rule => (rule.Expiration?.Days ?? Infinity) <= this.config.get("RECORDING_RETENTION_DAYS", { infer: true }))) return fail("lifecycle_rules_missing");
      stage = "private_acl_check_failed";
      const acl = await this.client.send(new GetBucketAclCommand({ Bucket: this.bucket }));
      if (acl.Grants?.some(g => /AllUsers|AuthenticatedUsers/.test(g.Grantee?.URI ?? ""))) return fail("public_bucket_acl");
      stage = "private_policy_check_failed";
      try {
        const policy = await this.client.send(new GetBucketPolicyCommand({ Bucket: this.bucket }));
        const statements = (JSON.parse(policy.Policy ?? "{}") as { Statement?: { Effect?: string; Principal?: unknown; NotPrincipal?: unknown }[] }).Statement ?? [];
        if (statements.some(s => s.Effect === "Allow" && (s.NotPrincipal || JSON.stringify(s.Principal ?? "*").includes("*")))) return fail("public_bucket_policy");
      } catch (e) { if (!(e instanceof Error) || e.name !== "NoSuchBucketPolicy") throw e; }
      const origins = this.config.get("FRONTEND_ORIGINS", { infer: true }).split(",").map(s => s.trim());
      stage = "cors_check_failed";
      if (this.config.get("RECORDING_S3_CORS_MODE", { infer: true }) === "probe") {
        // MinIO Community implements global CORS, not S3 bucket CORS. Validate real HTTP behavior.
        // This path is allowed only by the strict isolated-lab environment validator.
        const url = await this.playback("interviews/.cors-readiness-probe");
        for (const origin of origins) {
          const preflight = await fetch(url, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type" }, signal: AbortSignal.timeout(5000), redirect: "error" });
          if (!preflight.ok || preflight.headers.get("access-control-allow-origin") !== origin || !preflight.headers.get("access-control-allow-methods")?.includes("PUT")) return fail("upload_cors_rejected");
          const get = await fetch(url, { headers: { Origin: origin }, signal: AbortSignal.timeout(5000), redirect: "error" });
          await get.body?.cancel();
          if (get.headers.get("access-control-allow-origin") !== origin || !get.headers.get("access-control-expose-headers")?.toLowerCase().split(",").some(h => h.trim() === "etag")) return fail("playback_cors_rejected");
        }
        const rejected = await fetch(url, { method: "OPTIONS", headers: { Origin: "https://untrusted.example.test", "Access-Control-Request-Method": "PUT" }, signal: AbortSignal.timeout(5000), redirect: "error" });
        if (rejected.headers.get("access-control-allow-origin")) return fail("untrusted_cors_origin_allowed");
      } else {
        const cors = await this.client.send(new GetBucketCorsCommand({ Bucket: this.bucket }));
        if (!origins.every(origin => cors.CORSRules?.some(rule => rule.AllowedOrigins?.includes(origin) && rule.AllowedMethods?.includes("PUT") && rule.AllowedMethods?.includes("GET") && rule.ExposeHeaders?.some(h => h.toLowerCase() === "etag")))) return fail("bucket_cors_rules_missing");
      }
      this.readinessIssue = "ready"; return true;
    } catch { return fail(stage); }
  }

  /** MinIO Community omits S3 AbortIncompleteMultipartUpload lifecycle rules. The local lab
   * also scans storage for orphaned uploads, including uploads with no surviving DB row. */
  async cleanupAbandonedUploads() {
    if (this.config.get("RECORDING_MODE", { infer: true }) !== "local_test") return;
    if (this.storageDriver === "local") {
      try {
        const entries = await fsp.readdir(this.partsRoot(), { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isDirectory() || !UPLOAD_ID_RE.test(entry.name)) continue;
          const dir = this.resolveUploadDir(entry.name);
          const stat = await fsp.stat(dir).catch(() => null);
          if (stat && stat.mtimeMs <= Date.now() - 86400000) {
            await fsp.rm(dir, { recursive: true, force: true });
          }
        }
      } catch {
        // Ignore missing parts root during cleanup
      }
      return;
    }

    let keyMarker: string | undefined, uploadIdMarker: string | undefined;
    for (let page = 0; page < 10; page++) {
      const result = await this.client.send(new ListMultipartUploadsCommand({ Bucket: this.bucket, Prefix: "interviews/", MaxUploads: 100, KeyMarker: keyMarker, UploadIdMarker: uploadIdMarker }));
      for (const upload of result.Uploads ?? []) {
        if (upload.Key?.startsWith("interviews/") && upload.UploadId && upload.Initiated && upload.Initiated.getTime() <= Date.now() - 86400000) await this.abort(upload.Key, upload.UploadId);
      }
      if (!result.IsTruncated) return;
      keyMarker = result.NextKeyMarker; uploadIdMarker = result.NextUploadIdMarker;
      if (!keyMarker) throw new Error("INCOMPLETE_UPLOAD_SCAN");
    }
  }

  async begin(key: string, contentType: string) {
    if (this.storageDriver === "local") {
      this.resolveObjectPath(key);
      const uploadId = randomUUID();
      const dir = this.resolveUploadDir(uploadId);
      await fsp.mkdir(dir, { recursive: true });
      const meta: LocalUploadMeta = { key, contentType, createdAt: new Date().toISOString() };
      await fsp.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
      return uploadId;
    }

    const r = await this.client.send(new CreateMultipartUploadCommand({ Bucket: this.bucket, Key: key, ContentType: contentType, CacheControl: "private, no-store" }));
    if (!r.UploadId) throw new Error("STORAGE_UNAVAILABLE"); return r.UploadId;
  }

  async partUrl(key: string, uploadId: string, partNumber: number, size: number, origin?: string, recordingId?: string) {
    if (this.storageDriver === "local") {
      const targetId = recordingId || encodeURIComponent(key);
      const exp = String(Date.now() + 60_000);
      const sig = this.signPayload(`part:${targetId}:${uploadId}:${partNumber}:${size}:${exp}`);
      const base = (origin || this.defaultOrigin()).replace(/\/+$/, "");
      return `${base}${this.prefix()}/recordings/${targetId}/parts/${partNumber}/blob?uploadId=${encodeURIComponent(uploadId)}&size=${size}&exp=${exp}&sig=${sig}`;
    }

    return getSignedUrl(this.client, new UploadPartCommand({ Bucket: this.bucket, Key: key, UploadId: uploadId, PartNumber: partNumber, ContentLength: size }), { expiresIn: 60, signableHeaders: new Set(["content-length"]) });
  }

  async writeLocalPart(recordingId: string, uploadId: string, partNumber: number, declaredSize: number, exp: string, sig: string, bytes: Buffer) {
    if (this.storageDriver !== "local") throw new Error("LOCAL_STORAGE_NOT_ACTIVE");
    if (!this.verifyHmac(`part:${recordingId}:${uploadId}:${partNumber}:${declaredSize}:${exp}`, exp, sig)) {
      throw new Error("INVALID_PART_SIGNATURE");
    }
    if (bytes.length !== declaredSize || declaredSize <= 0) {
      throw new Error("PART_SIZE_MISMATCH");
    }
    const dir = this.resolveUploadDir(uploadId);
    await fsp.access(path.join(dir, "meta.json"));
    const partPath = path.join(dir, this.partFileName(partNumber));
    const tmpPath = `${partPath}.${randomUUID()}.tmp`;
    await fsp.writeFile(tmpPath, bytes);
    await fsp.rename(tmpPath, partPath);
    const etag = `"${createHash("sha256").update(bytes).digest("hex")}"`;
    return { etag, size: bytes.length };
  }

  async parts(key: string, uploadId: string): Promise<StoredPart[]> {
    if (this.storageDriver === "local") {
      const dir = this.resolveUploadDir(uploadId);
      let entries: string[];
      try {
        entries = await fsp.readdir(dir);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
      }
      const matched = entries
        .map(name => ({ name, m: PART_FILE_RE.exec(name) }))
        .filter((x): x is { name: string; m: RegExpExecArray } => x.m !== null)
        .map(x => ({ name: x.name, partNumber: Number(x.m[1]) }))
        .sort((a, b) => a.partNumber - b.partNumber);
      const out: StoredPart[] = [];
      for (const item of matched) {
        const buf = await fsp.readFile(path.join(dir, item.name));
        const etag = `"${createHash("sha256").update(buf).digest("hex")}"`;
        out.push({ partNumber: item.partNumber, size: buf.length, etag });
      }
      return out;
    }

    const r = await this.client.send(new ListPartsCommand({ Bucket: this.bucket, Key: key, UploadId: uploadId, MaxParts: 1000 }));
    if (r.IsTruncated) throw new Error("UPLOAD_LIMIT");
    return (r.Parts ?? []).map(p => ({ partNumber: p.PartNumber!, size: p.Size!, etag: p.ETag! }));
  }

  private async concatLocalParts(key: string, uploadId: string, partNumbers: number[], contentType: string, partial = false) {
    const dest = this.resolveObjectPath(key);
    const dir = this.resolveUploadDir(uploadId);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    const tmpDest = `${dest}.${randomUUID()}.tmp`;
    let totalSize = 0;
    const handle = await fsp.open(tmpDest, "w");
    try {
      for (const n of partNumbers) {
        const chunk = await fsp.readFile(path.join(dir, this.partFileName(n)));
        await handle.write(chunk);
        totalSize += chunk.length;
      }
    } finally {
      await handle.close();
    }
    await fsp.rename(tmpDest, dest);
    const meta: LocalObjectMeta = { contentType, size: totalSize, completedAt: new Date().toISOString(), partial, chunksCount: partNumbers.length };
    await fsp.writeFile(`${dest}.meta.json`, JSON.stringify(meta));
    await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    return totalSize;
  }

  async complete(key: string, uploadId: string, parts: StoredPart[]) {
    if (this.storageDriver === "local") {
      const dir = this.resolveUploadDir(uploadId);
      const metaRaw = await fsp.readFile(path.join(dir, "meta.json"), "utf8");
      const meta = JSON.parse(metaRaw) as LocalUploadMeta;
      const ordered = [...parts].sort((a, b) => a.partNumber - b.partNumber).map(p => p.partNumber);
      await this.concatLocalParts(key, uploadId, ordered, meta.contentType, false);
      return;
    }

    await this.client.send(new CompleteMultipartUploadCommand({ Bucket: this.bucket, Key: key, UploadId: uploadId, MultipartUpload: { Parts: parts.map(p => ({ PartNumber: p.partNumber, ETag: p.etag })) } }));
  }

  /** Assembles contiguous uploaded chunks starting from chunk 1 for crash/interruption recovery. */
  async assemblePartialLocal(key: string, uploadId: string): Promise<LocalRecoveryResult> {
    if (this.storageDriver !== "local") throw new Error("PARTIAL_RECOVERY_LOCAL_ONLY");
    const dir = this.resolveUploadDir(uploadId);
    let contentType = "video/webm";
    try {
      const meta = JSON.parse(await fsp.readFile(path.join(dir, "meta.json"), "utf8")) as LocalUploadMeta;
      contentType = meta.contentType || contentType;
    } catch {
      return { recoveredChunks: 0, totalBytes: 0, missingChunks: [], contentType };
    }
    const uploaded = await this.parts(key, uploadId);
    const presentSet = new Set(uploaded.map(p => p.partNumber));
    const maxPresent = uploaded.reduce((max, p) => Math.max(max, p.partNumber), 0);
    const contiguous: number[] = [];
    for (let n = 1; n <= maxPresent; n++) {
      if (!presentSet.has(n)) break;
      contiguous.push(n);
    }
    const missingChunks: number[] = [];
    for (let n = 1; n <= maxPresent; n++) {
      if (!presentSet.has(n) || n > contiguous.length) missingChunks.push(n);
    }
    if (contiguous.length === 0) {
      await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
      return { recoveredChunks: 0, totalBytes: 0, missingChunks: uploaded.map(p => p.partNumber), contentType };
    }
    const totalBytes = await this.concatLocalParts(key, uploadId, contiguous, contentType, true);
    return { recoveredChunks: contiguous.length, totalBytes, missingChunks, contentType };
  }

  async head(key: string) {
    if (this.storageDriver === "local") {
      try {
        const dest = this.resolveObjectPath(key);
        const stat = await fsp.stat(dest);
        const meta = JSON.parse(await fsp.readFile(`${dest}.meta.json`, "utf8")) as LocalObjectMeta;
        return { size: stat.size, type: meta.contentType || "video/webm" };
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    }

    try { const h = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key })); return { size: h.ContentLength ?? 0, type: h.ContentType ?? "" }; }
    catch (e) { if (e instanceof Error && ["NotFound", "NoSuchKey"].includes(e.name)) return null; throw e; }
  }

  async playback(key: string, origin?: string, recordingId?: string) {
    if (this.storageDriver === "local" || recordingId) {
      const targetId = recordingId || encodeURIComponent(key);
      const exp = String(Date.now() + 60_000);
      const sig = this.signPayload(`stream:${targetId}:${key}:${exp}`);
      const base = (origin || this.defaultOrigin()).replace(/\/+$/, "");
      return `${base}${this.prefix()}/recordings/${targetId}/stream?exp=${exp}&sig=${sig}`;
    }

    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key, ResponseCacheControl: "private, no-store", ResponseContentDisposition: "inline" }), { expiresIn: 60 });
  }

  verifyStreamSignature(recordingId: string, key: string, exp: string, sig: string) {
    return this.verifyHmac(`stream:${recordingId}:${key}:${exp}`, exp, sig);
  }

  async openLocalStream(key: string, rangeHeader?: string): Promise<LocalStreamResult | null> {
    const head = await this.head(key);
    if (!head || head.size <= 0) return null;
    const totalSize = head.size;
    let start = 0;
    let end = totalSize - 1;
    let isPartial = false;

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
      if (!match) {
        throw new Error("INVALID_RANGE");
      }
      const [, startStr, endStr] = match;
      if (startStr === "" && endStr === "") throw new Error("INVALID_RANGE");
      if (startStr === "") {
        const suffix = Number(endStr);
        if (!Number.isFinite(suffix) || suffix <= 0) throw new Error("INVALID_RANGE");
        start = Math.max(0, totalSize - suffix);
      } else {
        start = Number(startStr);
        end = endStr ? Math.min(totalSize - 1, Number(endStr)) : totalSize - 1;
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalSize || end < start) {
        throw new Error("RANGE_NOT_SATISFIABLE");
      }
      isPartial = true;
    }

    let stream: Readable;
    if (this.storageDriver === "local") {
      const dest = this.resolveObjectPath(key);
      stream = fs.createReadStream(dest, { start, end });
    } else {
      const object = await this.client.send(new GetObjectCommand({Bucket:this.bucket,Key:key,Range:`bytes=${start}-${end}`}));
      if (!(object.Body instanceof Readable)) throw new Error("STORAGE_STREAM_UNAVAILABLE");
      stream = object.Body;
    }
    return { totalSize, contentType: head.type || "video/webm", start, end, isPartial, stream };
  }

  async abort(key: string, uploadId: string) {
    if (this.storageDriver === "local") {
      const dir = this.resolveUploadDir(uploadId);
      await fsp.rm(dir, { recursive: true, force: true });
      const stillExists = await fsp.access(dir).then(() => true).catch(() => false);
      if (stillExists) throw new Error("ABORT_NOT_VERIFIED");
      return;
    }

    try { await this.client.send(new AbortMultipartUploadCommand({ Bucket: this.bucket, Key: key, UploadId: uploadId })); }
    catch (e) { if (!(e instanceof Error) || e.name !== "NoSuchUpload") throw e; }
    // Concurrent in-flight parts may survive an abort. Never report deletion without verification.
    try { if ((await this.parts(key, uploadId)).length) throw new Error("ABORT_NOT_VERIFIED"); }
    catch (e) { if (!(e instanceof Error) || e.name !== "NoSuchUpload") throw e; }
  }

  async remove(key: string) {
    if (this.storageDriver === "local") {
      const dest = this.resolveObjectPath(key);
      await fsp.rm(dest, { force: true });
      await fsp.rm(`${dest}.meta.json`, { force: true });
      if (await this.head(key)) throw new Error("DELETION_NOT_VERIFIED");
      return;
    }

    if ((await this.client.send(new GetBucketVersioningCommand({ Bucket: this.bucket }))).Status) throw new Error("VERSIONED_DELETION_UNSUPPORTED");
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    if (await this.head(key)) throw new Error("DELETION_NOT_VERIFIED");
  }
}
