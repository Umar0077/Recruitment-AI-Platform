import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  Post,
  Put,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { PERMISSIONS } from "../../common/constants/permissions";
import { RequirePermissions } from "../../common/decorators";
import { forbidden } from "../../common/errors";
import { Ctx, type RequestContext } from "../../common/http";
import type { EnvironmentVariables } from "../../config/env.validation";
import type { AdminRequest } from "../auth/admin-auth.service";
import { UpdateVoiceSettingsDto } from "./voice-settings.dto";
import { VoiceSettingsService } from "./voice-settings.service";

@Injectable()
export class SuperAdminVoiceSettingsGuard implements CanActivate {
  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AdminRequest>();
    const user = req.user;
    if (!user || !user.providers.includes("admin-password") || !user.roles.includes("SUPER_ADMIN")) {
      throw forbidden("Global voice and speech settings are restricted to authorized Super Administrators.");
    }
    if (req.headers["x-admin-request"] !== "1") {
      throw forbidden("The administrator request header could not be verified.");
    }
    const origin = req.headers.origin;
    if (origin) {
      const allowedOrigins = this.config
        .get("FRONTEND_ORIGINS", { infer: true })
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      if (!allowedOrigins.includes(origin)) {
        throw forbidden("The administrator request origin could not be verified.");
      }
    }
    return true;
  }
}

/** Read-only active voice defaults for authenticated candidate & staff interview sessions. */
@ApiTags("voice-settings")
@Controller("voice-settings")
export class CandidateVoiceSettingsController {
  constructor(private readonly service: VoiceSettingsService) {}

  @Get()
  getActive(@Res({ passthrough: true }) res: Response) {
    res.setHeader("Cache-Control", "no-store");
    return this.service.getActiveConfig();
  }
}

/** Super Admin management endpoints for global AI Voice, Deepgram STT, and Microphone processing defaults. */
@ApiTags("admin-voice-settings")
@Controller("admin/voice-settings")
@RequirePermissions(PERMISSIONS.USERS_MANAGE)
@UseGuards(SuperAdminVoiceSettingsGuard)
export class AdminVoiceSettingsController {
  constructor(private readonly service: VoiceSettingsService) {}

  @Get()
  getConfig(@Res({ passthrough: true }) res: Response) {
    res.setHeader("Cache-Control", "no-store");
    return this.service.getActiveConfig();
  }

  @Put()
  updateConfig(
    @Body() dto: UpdateVoiceSettingsDto,
    @Ctx() ctx: RequestContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader("Cache-Control", "no-store");
    return this.service.updateConfig(dto, ctx);
  }

  @Post("reset")
  resetConfig(@Ctx() ctx: RequestContext, @Res({ passthrough: true }) res: Response) {
    res.setHeader("Cache-Control", "no-store");
    return this.service.resetConfig(ctx);
  }
}
