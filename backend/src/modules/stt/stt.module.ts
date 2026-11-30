import { Module } from "@nestjs/common";
import { VoiceSettingsModule } from "../voice-settings/voice-settings.module";
import { SttController } from "./stt.controller";
import { SttGateway } from "./stt.gateway";
import { SttService } from "./stt.service";

@Module({
  imports: [VoiceSettingsModule],
  controllers: [SttController],
  providers: [SttService, SttGateway],
  exports: [SttService, SttGateway],
})
export class SttModule {}
