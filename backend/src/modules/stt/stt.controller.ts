import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { IsString, IsUUID, Matches } from "class-validator";
import { RequirePermissions } from "../../common/decorators";
import { PERMISSIONS } from "../../common/constants/permissions";
import { Ctx, type RequestContext } from "../../common/http";
import { SttService } from "./stt.service";

class CreateSttSessionDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  interviewId!: string;

  @ApiProperty({ example: "FE-001" })
  @IsString()
  @Matches(/^[A-Z]{2,5}-\d{3}$/i, { message: "questionCode must be a valid question code (e.g. FE-001)" })
  questionCode!: string;
}

@ApiTags("stt")
@ApiBearerAuth()
@Controller("stt")
export class SttController {
  constructor(private readonly stt: SttService) {}

  @Get("health")
  @RequirePermissions(PERMISSIONS.INTERVIEWS_TAKE)
  @ApiOperation({ summary: "Returns non-sensitive Deepgram Nova-3 STT readiness for candidates." })
  health() {
    return this.stt.health();
  }

  @Post("sessions")
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.INTERVIEWS_TAKE)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "Issue a short-lived, single-use WebSocket ticket for an active interview question." })
  createSession(@Body() dto: CreateSttSessionDto, @Ctx() ctx: RequestContext) {
    return this.stt.issueTicket(dto.interviewId, dto.questionCode, ctx.user, ctx.requestId);
  }
}
