import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { RequestContext } from "../../common/http";
import type { EnvironmentVariables } from "../../config/env.validation";
import { PrismaService } from "../../database/prisma.service";
import { AuditService } from "../audit/audit.module";
import type { UpdateVoiceSettingsDto } from "./voice-settings.dto";

export interface VoiceSettingsPayload {
  version: number;
  ttsVoiceName: string | null;
  ttsLanguage: string;
  ttsAccent: string;
  ttsRate: number;
  ttsPitch: number;
  ttsVolume: number;
  sttProvider: "deepgram-nova-3";
  sttLanguage: string;
  sttInterimResults: boolean;
  sttEndpointingMs: number;
  sttSmartFormat: boolean;
  sttConnectionTimeoutMs: number;
  sttMaxReconnects: number;
  micNoiseSuppression: boolean;
  micEchoCancellation: boolean;
  micAutoGainControl: boolean;
  updatedAt: string | null;
  updatedByUserId: string | null;
}

@Injectable()
export class VoiceSettingsService {
  constructor(
    private readonly db: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly audit: AuditService,
  ) {}

  defaultConfig(): Omit<VoiceSettingsPayload, "version" | "updatedAt" | "updatedByUserId"> {
    const sttLang = this.config.get("DEEPGRAM_STT_LANGUAGE", { infer: true });
    return {
      ttsVoiceName: null,
      ttsLanguage: "en-US",
      ttsAccent: "en-US",
      ttsRate: 0.95,
      ttsPitch: 1.0,
      ttsVolume: 1.0,
      sttProvider: "deepgram-nova-3",
      sttLanguage: ["en-US", "en-GB", "en-AU", "en-CA", "en-IN", "en"].includes(sttLang) ? sttLang : "en-US",
      sttInterimResults: this.config.get("DEEPGRAM_STT_INTERIM_RESULTS", { infer: true }),
      sttEndpointingMs: this.config.get("DEEPGRAM_STT_ENDPOINTING_MS", { infer: true }),
      sttSmartFormat: this.config.get("DEEPGRAM_STT_SMART_FORMAT", { infer: true }),
      sttConnectionTimeoutMs: 12000,
      sttMaxReconnects: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
    };
  }

  private mapRow(row: {
    version: number;
    ttsVoiceName: string | null;
    ttsLanguage: string;
    ttsAccent: string;
    ttsRate: number;
    ttsPitch: number;
    ttsVolume: number;
    sttProvider: string;
    sttLanguage: string;
    sttInterimResults: boolean;
    sttEndpointingMs: number;
    sttSmartFormat: boolean;
    sttConnectionTimeoutMs: number;
    sttMaxReconnects: number;
    micNoiseSuppression: boolean;
    micEchoCancellation: boolean;
    micAutoGainControl: boolean;
    updatedAt: Date;
    updatedByUserId: string | null;
  }): VoiceSettingsPayload {
    return {
      version: row.version,
      ttsVoiceName: row.ttsVoiceName,
      ttsLanguage: row.ttsLanguage,
      ttsAccent: row.ttsAccent,
      ttsRate: row.ttsRate,
      ttsPitch: row.ttsPitch,
      ttsVolume: row.ttsVolume,
      sttProvider: "deepgram-nova-3",
      sttLanguage: row.sttLanguage,
      sttInterimResults: row.sttInterimResults,
      sttEndpointingMs: row.sttEndpointingMs,
      sttSmartFormat: row.sttSmartFormat,
      sttConnectionTimeoutMs: row.sttConnectionTimeoutMs,
      sttMaxReconnects: row.sttMaxReconnects,
      micNoiseSuppression: row.micNoiseSuppression,
      micEchoCancellation: row.micEchoCancellation,
      micAutoGainControl: row.micAutoGainControl,
      updatedAt: row.updatedAt.toISOString(),
      updatedByUserId: row.updatedByUserId,
    };
  }

  async getActiveConfig(): Promise<VoiceSettingsPayload> {
    const existing = await this.db.interviewVoiceConfig.findUnique({ where: { key: "default" } });
    if (existing) return this.mapRow(existing);
    return {
      version: 1,
      ...this.defaultConfig(),
      updatedAt: null,
      updatedByUserId: null,
    };
  }

  async updateConfig(dto: UpdateVoiceSettingsDto, ctx: RequestContext): Promise<VoiceSettingsPayload> {
    const data = {
      ttsVoiceName: dto.ttsVoiceName?.trim() || null,
      ttsLanguage: dto.ttsLanguage,
      ttsAccent: dto.ttsAccent,
      ttsRate: dto.ttsRate,
      ttsPitch: dto.ttsPitch,
      ttsVolume: dto.ttsVolume,
      sttProvider: dto.sttProvider,
      sttLanguage: dto.sttLanguage,
      sttInterimResults: dto.sttInterimResults,
      sttEndpointingMs: dto.sttEndpointingMs,
      sttSmartFormat: dto.sttSmartFormat,
      sttConnectionTimeoutMs: dto.sttConnectionTimeoutMs,
      sttMaxReconnects: dto.sttMaxReconnects,
      micNoiseSuppression: dto.micNoiseSuppression,
      micEchoCancellation: dto.micEchoCancellation,
      micAutoGainControl: dto.micAutoGainControl,
      updatedByUserId: ctx.user.id,
    };

    const saved = await this.db.$transaction(async (tx) => {
      const existing = await tx.interviewVoiceConfig.findUnique({ where: { key: "default" } });
      const row = existing
        ? await tx.interviewVoiceConfig.update({
            where: { key: "default" },
            data: { ...data, version: { increment: 1 } },
          })
        : await tx.interviewVoiceConfig.create({
            data: { key: "default", version: 1, ...data },
          });
      await this.audit.record(
        {
          actorUserId: ctx.user.id,
          action: "voice_settings.updated",
          entityType: "interview_voice_config",
          entityId: row.id,
          summary: { version: row.version, sttLanguage: row.sttLanguage, ttsLanguage: row.ttsLanguage },
          requestId: ctx.requestId,
        },
        tx,
      );
      return row;
    });
    return this.mapRow(saved);
  }

  async resetConfig(ctx: RequestContext): Promise<VoiceSettingsPayload> {
    const defaults = this.defaultConfig();
    const saved = await this.db.$transaction(async (tx) => {
      const existing = await tx.interviewVoiceConfig.findUnique({ where: { key: "default" } });
      const row = existing
        ? await tx.interviewVoiceConfig.update({
            where: { key: "default" },
            data: { ...defaults, updatedByUserId: ctx.user.id, version: { increment: 1 } },
          })
        : await tx.interviewVoiceConfig.create({
            data: { key: "default", version: 1, ...defaults, updatedByUserId: ctx.user.id },
          });
      await this.audit.record(
        {
          actorUserId: ctx.user.id,
          action: "voice_settings.reset",
          entityType: "interview_voice_config",
          entityId: row.id,
          summary: { version: row.version },
          requestId: ctx.requestId,
        },
        tx,
      );
      return row;
    });
    return this.mapRow(saved);
  }
}
