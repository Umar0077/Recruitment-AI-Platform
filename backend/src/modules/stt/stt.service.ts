import { HttpStatus, Injectable, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../../database/prisma.service";
import type { AuthUser } from "../../common/auth-user";
import { AppError, conflict, forbidden, notFound, unprocessable } from "../../common/errors";
import type { EnvironmentVariables } from "../../config/env.validation";
import { AuditService } from "../audit/audit.module";
import { VoiceSettingsService } from "../voice-settings/voice-settings.service";
import { buildDeepgramListenUrl, type DeepgramConfigSlice } from "./deepgram-config";

export interface SttTicketPayload {
  ticket: string;
  userId: string;
  candidateId: string;
  interviewId: string;
  questionCode: string;
  expiresAt: number;
}

const TICKET_TTL_MS = 45_000;
const MAX_CONCURRENT_PER_CANDIDATE = 2;

@Injectable()
export class SttService {
  private readonly tickets = new Map<string, SttTicketPayload>();
  private readonly activeConnections = new Map<string, Set<{ sessionKey: string; close: (reason?: string) => void }>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly audit: AuditService,
    @Optional() private readonly voiceSettings?: VoiceSettingsService,
  ) {}

  get settings(): DeepgramConfigSlice {
    const get = <K extends keyof EnvironmentVariables>(k: K) => this.config.get(k, { infer: true });
    return {
      DEEPGRAM_STT_ENABLED: get("DEEPGRAM_STT_ENABLED"),
      DEEPGRAM_API_KEY: get("DEEPGRAM_API_KEY"),
      DEEPGRAM_STT_MODEL: get("DEEPGRAM_STT_MODEL"),
      DEEPGRAM_STT_LANGUAGE: get("DEEPGRAM_STT_LANGUAGE"),
      DEEPGRAM_STT_INTERIM_RESULTS: get("DEEPGRAM_STT_INTERIM_RESULTS"),
      DEEPGRAM_STT_ENDPOINTING_MS: get("DEEPGRAM_STT_ENDPOINTING_MS"),
      DEEPGRAM_STT_SMART_FORMAT: get("DEEPGRAM_STT_SMART_FORMAT"),
      DEEPGRAM_STT_WS_URL: get("DEEPGRAM_STT_WS_URL"),
    };
  }

  get configured(): boolean {
    const s = this.settings;
    return s.DEEPGRAM_STT_ENABLED && s.DEEPGRAM_API_KEY.trim().length > 0;
  }

  health() {
    const s = this.settings;
    return {
      enabled: s.DEEPGRAM_STT_ENABLED,
      configured: this.configured,
      model: s.DEEPGRAM_STT_MODEL,
      language: s.DEEPGRAM_STT_LANGUAGE,
      encoding: "linear16" as const,
      sampleRate: 16000,
      channels: 1,
    };
  }

  buildUpstreamUrl(): string {
    return buildDeepgramListenUrl(this.settings);
  }

  async buildEffectiveUpstreamUrl(): Promise<string> {
    const base = this.settings;
    if (!this.voiceSettings) return buildDeepgramListenUrl(base);
    try {
      const cfg = await this.voiceSettings.getActiveConfig();
      return buildDeepgramListenUrl({
        ...base,
        DEEPGRAM_STT_LANGUAGE: cfg.sttLanguage || base.DEEPGRAM_STT_LANGUAGE,
        DEEPGRAM_STT_INTERIM_RESULTS: cfg.sttInterimResults,
        DEEPGRAM_STT_ENDPOINTING_MS: cfg.sttEndpointingMs,
        DEEPGRAM_STT_SMART_FORMAT: cfg.sttSmartFormat,
      });
    } catch {
      return buildDeepgramListenUrl(base);
    }
  }

  isAllowedOrigin(origin?: string): boolean {
    if (!origin) return true;
    const allowed = this.config
      .get("FRONTEND_ORIGINS", { infer: true })
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
    return allowed.includes(origin);
  }

  async issueTicket(interviewId: string, questionCode: string, user: AuthUser, requestId?: string) {
    if (!this.configured) {
      throw new AppError("FEATURE_DISABLED", "Real-time Deepgram speech-to-text is not configured on this server.", HttpStatus.SERVICE_UNAVAILABLE);
    }
    if (!user.candidateId) throw forbidden("Candidate profile required.");
    const code = questionCode.trim().toUpperCase();

    const session = await this.prisma.interviewSession.findUnique({
      where: { id: interviewId },
      select: {
        id: true,
        candidateId: true,
        status: true,
        expiresAt: true,
        candidate: { select: { deletedAt: true } },
        questions: { where: { code }, select: { id: true, code: true, answer: { select: { id: true } } } },
      },
    });
    if (!session || session.candidateId !== user.candidateId || session.candidate.deletedAt) {
      throw notFound("Interview");
    }
    if (session.expiresAt <= new Date()) {
      throw new AppError("INTERVIEW_EXPIRED", "The completion window for this interview has closed.", HttpStatus.GONE);
    }
    if (session.status !== "IN_PROGRESS") {
      throw conflict("INTERVIEW_NOT_ACTIVE", `Speech-to-text requires an active IN_PROGRESS interview (currently ${session.status.toLowerCase()}).`);
    }
    const q = session.questions[0];
    if (!q) {
      throw unprocessable("QUESTION_NOT_IN_SESSION", "This question is not part of the interview.");
    }
    if (q.answer) {
      throw conflict("ANSWER_ALREADY_CONFIRMED", "This answer has already been confirmed.");
    }

    const now = Date.now();
    for (const [k, v] of this.tickets) {
      if (v.expiresAt <= now) this.tickets.delete(k);
    }

    const ticket = randomBytes(32).toString("hex");
    const expiresAt = now + TICKET_TTL_MS;
    this.tickets.set(ticket, {
      ticket,
      userId: user.id,
      candidateId: user.candidateId,
      interviewId,
      questionCode: code,
      expiresAt,
    });

    await this.audit.record({
      actorUserId: user.id,
      action: "stt.session_ticket_issued",
      entityType: "interview_session",
      entityId: interviewId,
      summary: { questionCode: code, model: this.settings.DEEPGRAM_STT_MODEL },
      requestId,
    });

    const prefix = this.config.get("API_PREFIX", { infer: true }).replace(/^\/+|\/+$/g, "");
    return {
      ticket,
      wsPath: `/${prefix}/stt/stream`,
      expiresAt: new Date(expiresAt).toISOString(),
      encoding: "linear16" as const,
      sampleRate: 16000,
      channels: 1,
      model: this.settings.DEEPGRAM_STT_MODEL,
      language: this.settings.DEEPGRAM_STT_LANGUAGE,
      interimResults: this.settings.DEEPGRAM_STT_INTERIM_RESULTS,
      smartFormat: this.settings.DEEPGRAM_STT_SMART_FORMAT,
    };
  }

  async consumeTicket(ticket: string, origin?: string): Promise<SttTicketPayload | null> {
    if (!this.isAllowedOrigin(origin)) return null;
    const entry = this.tickets.get(ticket);
    if (!entry) return null;
    this.tickets.delete(ticket);
    if (entry.expiresAt <= Date.now()) return null;

    const session = await this.prisma.interviewSession.findUnique({
      where: { id: entry.interviewId },
      select: { candidateId: true, status: true, expiresAt: true, candidate: { select: { deletedAt: true } } },
    });
    if (!session || session.candidateId !== entry.candidateId || session.candidate.deletedAt || session.status !== "IN_PROGRESS" || session.expiresAt <= new Date()) {
      return null;
    }
    return entry;
  }

  registerConnection(candidateId: string, sessionKey: string, close: (reason?: string) => void): () => void {
    let set = this.activeConnections.get(candidateId);
    if (!set) {
      set = new Set();
      this.activeConnections.set(candidateId, set);
    }
    // Close any overlapping stream for the same interview+question before registering the new one.
    for (const existing of [...set]) {
      if (existing.sessionKey === sessionKey) {
        existing.close("superseded");
        set.delete(existing);
      }
    }
    while (set.size >= MAX_CONCURRENT_PER_CANDIDATE) {
      const oldest = set.values().next().value;
      if (!oldest) break;
      oldest.close("concurrency_limit");
      set.delete(oldest);
    }
    const handle = { sessionKey, close };
    set.add(handle);
    const accessCheck = setInterval(() => {
      void Promise.resolve().then(() => this.prisma.candidate.findUnique({ where: { id: candidateId }, select: { deletedAt: true, user: { select: { status: true } } } })).then(candidate => {
        if (!candidate || candidate.deletedAt || candidate.user?.status === "DISABLED") { clearInterval(accessCheck); close("account_unavailable"); }
      }).catch(() => { clearInterval(accessCheck); close("access_check_failed"); });
    }, 5000);
    accessCheck.unref?.();
    return () => {
      clearInterval(accessCheck);
      const cur = this.activeConnections.get(candidateId);
      if (!cur) return;
      cur.delete(handle);
      if (cur.size === 0) this.activeConnections.delete(candidateId);
    };
  }
}
