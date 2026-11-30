import { apiRequest } from "./client";

export interface VoiceSettingsConfig {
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

export type UpdateVoiceSettingsPayload = Omit<VoiceSettingsConfig, "version" | "updatedAt" | "updatedByUserId">;

export const voiceSettingsApi = {
  getCandidateDefaults: async () => (await apiRequest<VoiceSettingsConfig>("/voice-settings", { notifyAuthFailure: false })).data,
  getAdminConfig: async () => (await apiRequest<VoiceSettingsConfig>("/admin/voice-settings", { admin: true, notifyAuthFailure: false })).data,
  updateAdminConfig: async (body: UpdateVoiceSettingsPayload) =>
    (await apiRequest<VoiceSettingsConfig>("/admin/voice-settings", { admin: true, method: "PUT", body })).data,
  resetAdminConfig: async () =>
    (await apiRequest<VoiceSettingsConfig>("/admin/voice-settings/reset", { admin: true, method: "POST" })).data,
};
