import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Module, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, Query, Req, Res } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { Ctx, type RequestContext } from "../../common/http";
import { Public, RequirePermissions } from "../../common/decorators";
import { conflict } from "../../common/errors";
import { RecordingStorage } from "../../integrations/storage/recording-storage";
import { RecordingsService } from "./recordings.service";
import { RecoverRecordingDto, BeginRecordingDto, PartDto, CompleteRecordingDto, RecordingEventDto } from "./recordings.dto";

const MAX_CHUNK_BYTES = 16 * 1024 * 1024;

function resolveRequestOrigin(req: Request): string | undefined {
  const host = req.get("host");
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return undefined;
  const proto = req.protocol === "https" ? "https" : "http";
  return `${proto}://${host}`;
}

function readRawRequestBody(req: Request, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        if (!settled) {
          settled = true;
          req.destroy();
          reject(conflict("CONFLICT", "Uploaded chunk exceeds maximum allowed size."));
        }
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks, total));
      }
    });
    req.on("error", (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

@Controller("recordings")
export class RecordingsController {
  constructor(private service: RecordingsService) {}

  @Get("policy")
  policy() {
    return this.service.policy();
  }

  @Get()
  list(@Query("sessionId", ParseUUIDPipe) id: string, @Ctx() ctx: RequestContext) {
    return this.service.list(id, ctx.user);
  }

  @Post()
  @RequirePermissions("interviews:take")
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  begin(@Body() dto: BeginRecordingDto, @Ctx() ctx: RequestContext) {
    return this.service.begin(dto, ctx.user);
  }

  @Post(":id/parts")
  @RequirePermissions("interviews:take")
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  part(@Param("id", ParseUUIDPipe) id: string, @Body() dto: PartDto, @Ctx() ctx: RequestContext, @Req() req: Request) {
    return this.service.part(id, dto, ctx.user, resolveRequestOrigin(req));
  }

  @Public()
  @Put(":id/parts/:partNumber/blob")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 240, ttl: 60000 } })
  async uploadLocalPartBlob(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("partNumber", ParseIntPipe) partNumber: number,
    @Query("uploadId") uploadId = "",
    @Query("size") sizeStr = "",
    @Query("exp") exp = "",
    @Query("sig") sig = "",
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const declaredSize = Number(sizeStr);
    if (!uploadId || !Number.isInteger(declaredSize) || declaredSize <= 0 || declaredSize > MAX_CHUNK_BYTES) {
      throw conflict("CONFLICT", "Invalid chunk upload parameters.");
    }
    const bytes = await readRawRequestBody(req, declaredSize + 1024);
    const result = await this.service.uploadLocalPart(id, partNumber, uploadId, declaredSize, exp, sig, bytes);
    res.setHeader("ETag", result.etag);
    res.setHeader("Cache-Control", "no-store");
    res.status(HttpStatus.OK).json({ success: true, data: result });
  }

  @Post(":id/complete")
  @RequirePermissions("interviews:take")
  complete(@Param("id", ParseUUIDPipe) id: string, @Body() dto: CompleteRecordingDto, @Ctx() ctx: RequestContext) {
    return this.service.complete(id, dto, ctx.user);
  }

  @Post(":id/heartbeat")
  @RequirePermissions("interviews:take")
  heartbeat(@Param("id", ParseUUIDPipe) id: string, @Ctx() ctx: RequestContext) { return this.service.heartbeat(id, ctx.user); }

  @Post(":id/recover")
  @HttpCode(HttpStatus.OK)
  @RequirePermissions("interviews:take")
  recover(@Param("id", ParseUUIDPipe) id: string, @Body() dto: RecoverRecordingDto, @Ctx() ctx: RequestContext) {
    return this.service.recover(id, ctx.user, "candidate_reconnected_recovery", dto.clientId);
  }

  @Post(":id/events")
  @RequirePermissions("interviews:take")
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  event(@Param("id", ParseUUIDPipe) id: string, @Body() dto: RecordingEventDto, @Ctx() ctx: RequestContext) {
    return this.service.event(id, dto, ctx.user);
  }

  @Get(":id/playback")
  @RequirePermissions("interviews:review")
  playback(
    @Param("id", ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    return this.service.playback(id, ctx.user, resolveRequestOrigin(req));
  }

  @Public()
  @Get(":id/stream")
  @Throttle({ default: { limit: 240, ttl: 60000 } })
  async streamLocal(
    @Param("id", ParseUUIDPipe) id: string,
    @Query("exp") exp = "",
    @Query("sig") sig = "",
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const opened = await this.service.streamLocal(id, exp, sig, req.headers.range);
    const chunkSize = opened.end - opened.start + 1;
    res.setHeader("Content-Type", opened.contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(chunkSize));
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Content-Disposition", "inline");
    if (opened.isPartial) {
      res.setHeader("Content-Range", `bytes ${opened.start}-${opened.end}/${opened.totalSize}`);
      res.status(HttpStatus.PARTIAL_CONTENT);
    } else {
      res.status(HttpStatus.OK);
    }
    opened.stream.on("error", () => {
      if (!res.headersSent) res.status(HttpStatus.INTERNAL_SERVER_ERROR).end();
      else res.destroy();
    });
    opened.stream.pipe(res);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string, @Ctx() ctx: RequestContext) {
    return this.service.remove(id, ctx.user);
  }
}

@Module({ controllers: [RecordingsController], providers: [RecordingsService, RecordingStorage] })
export class RecordingsModule {}
