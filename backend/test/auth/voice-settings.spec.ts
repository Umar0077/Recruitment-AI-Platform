import "reflect-metadata";
import { ConfigService } from "@nestjs/config";
import type { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { PERMISSIONS } from "../../src/common/constants/permissions";
import { REQUIRED_PERMISSIONS } from "../../src/common/decorators";
import type { EnvironmentVariables } from "../../src/config/env.validation";
import type { AdminRequest } from "../../src/modules/auth/admin-auth.service";
import { AuthGuard } from "../../src/modules/auth/auth.guard";
import type { AuthService } from "../../src/modules/auth/auth.service";
import type { TokenVerifier } from "../../src/integrations/firebase/token-verifier";
import { SuperAdminVoiceSettingsGuard } from "../../src/modules/voice-settings/voice-settings.controller";
import { UpdateVoiceSettingsDto } from "../../src/modules/voice-settings/voice-settings.dto";
import { VoiceSettingsService } from "../../src/modules/voice-settings/voice-settings.service";
import type { PrismaService } from "../../src/database/prisma.service";
import type { AuditService } from "../../src/modules/audit/audit.module";
import type { RequestContext } from "../../src/common/http";

function makeConfig() {
  return new ConfigService<EnvironmentVariables, true>({
    NODE_ENV: "development",
    FRONTEND_ORIGINS: "http://localhost:3000",
    AUTH_MODE: "firebase",
    AUTH_ALLOWED_PROVIDERS: "google.com,password",
    DEEPGRAM_STT_LANGUAGE: "en-US",
    DEEPGRAM_STT_INTERIM_RESULTS: true,
    DEEPGRAM_STT_ENDPOINTING_MS: 400,
    DEEPGRAM_STT_SMART_FORMAT: true,
  });
}

describe("Super Admin Voice & Speech Settings authorization, validation, and persistence", () => {
  function makeGuardSetup(user: { roles: string[]; permissions: string[]; providers: string[] } | null, headers: Record<string, string>) {
    const req = {
      path: "/api/v1/admin/voice-settings",
      method: "PUT",
      headers,
    } as unknown as AdminRequest;
    const handler = () => undefined;
    Reflect.defineMetadata(REQUIRED_PERMISSIONS, [PERMISSIONS.USERS_MANAGE], handler);
    const ctx = {
      getHandler: () => handler,
      getClass: () => class Dummy {},
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    const authGuard = new AuthGuard(
      new Reflector(),
      { configured: true, verify: jest.fn().mockResolvedValue({ ok: false, reason: "invalid" }) } as unknown as TokenVerifier,
      { resolve: jest.fn() } as unknown as AuthService,
      makeConfig(),
      {
        authenticate: jest.fn().mockResolvedValue(
          user
            ? {
                id: "u1",
                firebaseUid: "",
                email: "admin@balitech.com",
                displayName: "Admin",
                providers: user.providers,
                roles: user.roles,
                permissions: new Set(user.permissions),
                candidateId: null,
              }
            : null,
        ),
      } as unknown as never,
    );
    const superGuard = new SuperAdminVoiceSettingsGuard(makeConfig());
    return { authGuard, superGuard, ctx };
  }

  it("allows only SUPER_ADMIN with admin-password and valid origin/header", async () => {
    const ok = makeGuardSetup(
      { roles: ["SUPER_ADMIN"], permissions: [PERMISSIONS.USERS_MANAGE], providers: ["admin-password"] },
      { origin: "http://localhost:3000", "x-admin-request": "1" },
    );
    expect(await ok.authGuard.canActivate(ok.ctx)).toBe(true);
    expect(ok.superGuard.canActivate(ok.ctx)).toBe(true);

    const hr = makeGuardSetup(
      { roles: ["HR_MANAGER"], permissions: [PERMISSIONS.CANDIDATES_READ], providers: ["admin-password"] },
      { origin: "http://localhost:3000", "x-admin-request": "1" },
    );
    await expect(hr.authGuard.canActivate(hr.ctx)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(() => hr.superGuard.canActivate(hr.ctx)).toThrow();
  });

  it("validates allowed TTS/STT ranges and rejects invalid values", () => {
    const valid = plainToInstance(UpdateVoiceSettingsDto, {
      ttsVoiceName: "Microsoft Aria Online (Natural) - English (United States)",
      ttsLanguage: "en-US",
      ttsAccent: "en-US",
      ttsRate: 1.0,
      ttsPitch: 1.05,
      ttsVolume: 0.9,
      sttProvider: "deepgram-nova-3",
      sttLanguage: "en-US",
      sttInterimResults: true,
      sttEndpointingMs: 400,
      sttSmartFormat: true,
      sttConnectionTimeoutMs: 12000,
      sttMaxReconnects: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
    });
    expect(validateSync(valid)).toHaveLength(0);

    const invalid = plainToInstance(UpdateVoiceSettingsDto, {
      ttsLanguage: "xx-INVALID",
      ttsAccent: "en-US",
      ttsRate: 3.5,
      ttsPitch: 1.0,
      ttsVolume: 1.0,
      sttProvider: "other-stt",
      sttLanguage: "en-US",
      sttInterimResults: true,
      sttEndpointingMs: 400,
      sttSmartFormat: true,
      sttConnectionTimeoutMs: 12000,
      sttMaxReconnects: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
    });
    expect(validateSync(invalid).length).toBeGreaterThan(0);
  });

  it("persists updates and resets to approved defaults with audit logging", async () => {
    let row: Record<string, unknown> | null = null;
    const mockDb = {
      interviewVoiceConfig: {
        findUnique: jest.fn(async () => row),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          row = { id: "cfg-1", ...data, updatedAt: new Date("2026-11-30T20:00:00Z") };
          return row;
        }),
        update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          row = { ...row, ...data, version: ((row?.version as number) ?? 1) + 1, updatedAt: new Date("2026-11-30T20:05:00Z") };
          return row;
        }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(mockDb)),
    } as unknown as PrismaService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const svc = new VoiceSettingsService(mockDb, makeConfig(), audit);

    const initial = await svc.getActiveConfig();
    expect(initial.sttProvider).toBe("deepgram-nova-3");
    expect(initial.ttsRate).toBe(0.95);

    const ctx = { user: { id: "super-1" }, requestId: "req-1" } as unknown as RequestContext;
    const updated = await svc.updateConfig(
      {
        ttsVoiceName: "Google US English",
        ttsLanguage: "en-US",
        ttsAccent: "en-US",
        ttsRate: 1.05,
        ttsPitch: 1.1,
        ttsVolume: 0.85,
        sttProvider: "deepgram-nova-3",
        sttLanguage: "en-GB",
        sttInterimResults: false,
        sttEndpointingMs: 500,
        sttSmartFormat: true,
        sttConnectionTimeoutMs: 15000,
        sttMaxReconnects: 3,
        micNoiseSuppression: true,
        micEchoCancellation: false,
        micAutoGainControl: true,
      },
      ctx,
    );
    expect(updated.version).toBe(1);
    expect(updated.ttsVoiceName).toBe("Google US English");
    expect(updated.sttLanguage).toBe("en-GB");

    const reset = await svc.resetConfig(ctx);
    expect(reset.version).toBe(2);
    expect(reset.ttsVoiceName).toBeNull();
    expect(reset.sttLanguage).toBe("en-US");
  });
});
