"use client";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { voiceSettingsApi } from "@/lib/api/voice-settings";
import { isApiMode } from "@/lib/config/environment";
import type { AudioSettings } from "@/services/speech/types";

/** Audio configuration state. Global defaults are controlled by Super Admin in API mode; candidate keeps mute & local mic selection. */
interface AudioSettingsState extends AudioSettings {
  ttsVoiceName?: string | null;
  micNoiseSuppression?: boolean;
  micEchoCancellation?: boolean;
  micAutoGainControl?: boolean;
  set: (patch: Partial<AudioSettingsState>) => void;
}

export const useAudioSettings = create<AudioSettingsState>()(
  persist(
    (set) => ({
      voiceId: undefined,
      ttsVoiceName: null,
      rate: 0.95,
      pitch: 1,
      volume: 1,
      muted: false,
      micDeviceId: undefined,
      lang: "en-US",
      maxAlternatives: 3,
      maxRestarts: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
      set: (patch) => set(patch),
    }),
    { name: "interviewos-audio-settings", storage: createJSONStorage(() => localStorage) },
  ),
);

/** Loads the active Super Admin voice & speech defaults once at session initialization (never mid-interview). */
export function useSyncAdminVoiceSettings(enabled = true) {
  const loaded = useRef(false);
  const set = useAudioSettings((s) => s.set);

  useEffect(() => {
    if (!enabled || !isApiMode || loaded.current) return;
    loaded.current = true;
    void voiceSettingsApi
      .getCandidateDefaults()
      .then((cfg) => {
        set({
          ttsVoiceName: cfg.ttsVoiceName,
          voiceId: undefined,
          rate: cfg.ttsRate,
          pitch: cfg.ttsPitch,
          volume: cfg.ttsVolume,
          lang: cfg.sttLanguage,
          maxRestarts: cfg.sttMaxReconnects,
          micNoiseSuppression: cfg.micNoiseSuppression,
          micEchoCancellation: cfg.micEchoCancellation,
          micAutoGainControl: cfg.micAutoGainControl,
        });
      })
      .catch(() => undefined);
  }, [enabled, set]);
}

export const RECOGNITION_LANGUAGES = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "en-IN", label: "English (India)" },
];
