import { Module } from "@nestjs/common";
import {
  AdminVoiceSettingsController,
  CandidateVoiceSettingsController,
  SuperAdminVoiceSettingsGuard,
} from "./voice-settings.controller";
import { VoiceSettingsService } from "./voice-settings.service";

@Module({
  controllers: [CandidateVoiceSettingsController, AdminVoiceSettingsController],
  providers: [VoiceSettingsService, SuperAdminVoiceSettingsGuard],
  exports: [VoiceSettingsService],
})
export class VoiceSettingsModule {}
