"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LockKeyhole, Mic, RotateCcw, Save, Sliders, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/overlays";
import { Badge, CardHeader, GlassCard, Label, SkeletonPage, Switch } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { ApiErrorPanel } from "@/components/api/query-state";
import { useAuth } from "@/lib/auth/auth-provider";
import { isApiMode } from "@/lib/config/environment";
import {
  voiceSettingsApi,
  type UpdateVoiceSettingsPayload,
  type VoiceSettingsConfig,
} from "@/lib/api/voice-settings";
import { VOICE_SAMPLE } from "@/hooks/speech/use-text-to-speech";
import { getBrowserTTS, rankVoices } from "@/services/speech/browser-tts";
import type { TTSVoice } from "@/services/speech/types";

const VOICE_LANGUAGES = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "en-AU", label: "English (Australia)" },
  { value: "en-CA", label: "English (Canada)" },
  { value: "en-IN", label: "English (India)" },
];

const STT_LANGUAGES = [
  ...VOICE_LANGUAGES,
  { value: "en", label: "English (Multi-accent)" },
];

const DEFAULT_DRAFT: UpdateVoiceSettingsPayload = {
  ttsVoiceName: null,
  ttsLanguage: "en-US",
  ttsAccent: "en-US",
  ttsRate: 0.95,
  ttsPitch: 1.0,
  ttsVolume: 1.0,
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
};

function toDraft(cfg: VoiceSettingsConfig): UpdateVoiceSettingsPayload {
  return {
    ttsVoiceName: cfg.ttsVoiceName,
    ttsLanguage: cfg.ttsLanguage,
    ttsAccent: cfg.ttsAccent,
    ttsRate: cfg.ttsRate,
    ttsPitch: cfg.ttsPitch,
    ttsVolume: cfg.ttsVolume,
    sttProvider: cfg.sttProvider,
    sttLanguage: cfg.sttLanguage,
    sttInterimResults: cfg.sttInterimResults,
    sttEndpointingMs: cfg.sttEndpointingMs,
    sttSmartFormat: cfg.sttSmartFormat,
    sttConnectionTimeoutMs: cfg.sttConnectionTimeoutMs,
    sttMaxReconnects: cfg.sttMaxReconnects,
    micNoiseSuppression: cfg.micNoiseSuppression,
    micEchoCancellation: cfg.micEchoCancellation,
    micAutoGainControl: cfg.micAutoGainControl,
  };
}

export function VoiceSettingsView() {
  const { status: authStatus, profile } = useAuth();
  const isSuperAdmin = Boolean(profile?.roles?.includes("SUPER_ADMIN") && profile?.permissions?.includes("users:manage"));

  const [saved, setSaved] = useState<VoiceSettingsConfig | null>(null);
  const [draft, setDraft] = useState<UpdateVoiceSettingsPayload>(DEFAULT_DRAFT);
  const [voices, setVoices] = useState<TTSVoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const loadConfig = useCallback(async () => {
    if (!isApiMode || !isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const cfg = await voiceSettingsApi.getAdminConfig();
      setSaved(cfg);
      setDraft(toDraft(cfg));
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Could not load voice settings."));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (authStatus === "signedIn" && isSuperAdmin) {
      void loadConfig();
    } else if (authStatus !== "loading") {
      setLoading(false);
    }
  }, [authStatus, isSuperAdmin, loadConfig]);

  useEffect(() => {
    const tts = getBrowserTTS();
    if (!tts.isSupported()) return undefined;
    let alive = true;
    const syncVoices = () => void tts.loadVoices().then((list) => {
      if (alive) setVoices(rankVoices(list, draft.ttsLanguage));
    });
    syncVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", syncVoices);
    return () => {
      alive = false;
      window.speechSynthesis.removeEventListener?.("voiceschanged", syncVoices);
    };
  }, [draft.ttsLanguage]);

  const dirty = useMemo(() => (saved ? JSON.stringify(draft) !== JSON.stringify(toDraft(saved)) : false), [draft, saved]);

  const voiceOptions = useMemo(() => {
    const list = voices.slice(0, 40).map((v) => ({
      value: v.name,
      label: `${v.name.replace(/^Microsoft /, "").replace(/ - English.*$/, "")} · ${v.lang}${v.likelyFemale ? " · female" : ""}`,
    }));
    if (draft.ttsVoiceName && !list.some((v) => v.value === draft.ttsVoiceName)) {
      list.unshift({ value: draft.ttsVoiceName, label: `${draft.ttsVoiceName} (configured · not installed on this device)` });
    }
    return [{ value: "__auto__", label: "Auto (clearest supported female / English voice)" }, ...list];
  }, [draft.ttsVoiceName, voices]);

  const testVoice = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error("Browser SpeechSynthesis is unavailable here.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(VOICE_SAMPLE);
    utter.lang = draft.ttsLanguage;
    utter.rate = draft.ttsRate;
    utter.pitch = draft.ttsPitch;
    utter.volume = draft.ttsVolume;
    const rawVoices = window.speechSynthesis.getVoices();
    const match =
      (draft.ttsVoiceName ? rawVoices.find((v) => v.name === draft.ttsVoiceName) : undefined) ??
      rawVoices.find((v) => v.lang.toLowerCase() === draft.ttsLanguage.toLowerCase()) ??
      rawVoices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (match) utter.voice = match;
    window.speechSynthesis.speak(utter);
  };

  if (isApiMode && (authStatus === "loading" || loading)) return <SkeletonPage />;
  if (isApiMode && !isSuperAdmin) {
    return (
      <EmptyState
        icon={<LockKeyhole />}
        title="Super Admin access required"
        description="Only Super Administrators can configure global AI interviewer voice, Deepgram STT, and microphone defaults."
      />
    );
  }
  if (error) return <ApiErrorPanel error={error} onRetry={() => void loadConfig()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Voice & Speech Settings"
        description="Global AI interviewer voice, Deepgram Nova-3 STT, and microphone processing defaults applied to new interviews."
        eyebrow={<Badge tone="cyan">Version {saved?.version ?? 1}</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={!isApiMode || saving}
              onClick={async () => {
                setSaving(true);
                try {
                  const reset = await voiceSettingsApi.resetAdminConfig();
                  setSaved(reset);
                  setDraft(toDraft(reset));
                  toast.success("Voice & speech settings reset to approved defaults.");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Failed to reset settings.");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <RotateCcw />
              Reset to Approved Defaults
            </Button>
            <Button
              disabled={!isApiMode || saving || !dirty}
              loading={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  const updated = await voiceSettingsApi.updateAdminConfig(draft);
                  setSaved(updated);
                  setDraft(toDraft(updated));
                  toast.success(`Saved voice configuration (v${updated.version}).`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Failed to save settings.");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Save />
              Save Settings
            </Button>
          </div>
        }
      />

      {/* A. AI Interviewer Voice */}
      <GlassCard className="p-6">
        <CardHeader
          title="AI Interviewer Voice (TTS)"
          description="Controls default browser speech synthesis voice, language, speed, pitch, and volume."
          icon={<Volume2 />}
        />
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 [&>div]:min-w-0">
          <div className="md:col-span-2">
            <Label>Default Interviewer Voice</Label>
            <Select
              label="Default Interviewer Voice"
              value={draft.ttsVoiceName ?? "__auto__"}
              onValueChange={(v) => setDraft((d) => ({ ...d, ttsVoiceName: v === "__auto__" ? null : v }))}
              options={voiceOptions}
            />
            <p className="mt-2 text-xs text-fg-muted">
              Browser SpeechSynthesis voices depend on the candidate&apos;s device and browser. If the configured voice is unavailable on a candidate&apos;s device, InterviewOS falls back to the clearest supported female/English voice. Identical cross-device voice output requires server-side TTS.
            </p>
          </div>

          <div>
            <Label>Voice Language</Label>
            <Select
              label="Voice Language"
              value={draft.ttsLanguage}
              onValueChange={(v) => setDraft((d) => ({ ...d, ttsLanguage: v }))}
              options={VOICE_LANGUAGES}
            />
          </div>
          <div>
            <Label>Voice Accent</Label>
            <Select
              label="Voice Accent"
              value={draft.ttsAccent}
              onValueChange={(v) => setDraft((d) => ({ ...d, ttsAccent: v }))}
              options={VOICE_LANGUAGES}
            />
          </div>

          <div>
            <Label htmlFor="admin-tts-rate">Speech Speed · {draft.ttsRate.toFixed(2)}×</Label>
            <input
              id="admin-tts-rate"
              type="range"
              min={0.8}
              max={1.15}
              step={0.01}
              value={draft.ttsRate}
              onChange={(e) => setDraft((d) => ({ ...d, ttsRate: Number(e.target.value) }))}
              className="mt-2 w-full"
            />
          </div>
          <div>
            <Label htmlFor="admin-tts-pitch">Voice Pitch · {draft.ttsPitch.toFixed(2)}</Label>
            <input
              id="admin-tts-pitch"
              type="range"
              min={0.5}
              max={1.5}
              step={0.05}
              value={draft.ttsPitch}
              onChange={(e) => setDraft((d) => ({ ...d, ttsPitch: Number(e.target.value) }))}
              className="mt-2 w-full"
            />
          </div>
          <div>
            <Label htmlFor="admin-tts-volume">Voice Volume · {Math.round(draft.ttsVolume * 100)}%</Label>
            <input
              id="admin-tts-volume"
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={draft.ttsVolume}
              onChange={(e) => setDraft((d) => ({ ...d, ttsVolume: Number(e.target.value) }))}
              className="mt-2 w-full"
            />
          </div>
          <div className="flex items-end">
            <Button type="button" variant="secondary" onClick={testVoice}>
              <Volume2 />
              Test Voice
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* B. Deepgram Nova-3 STT */}
      <GlassCard className="p-6">
        <CardHeader
          title="Deepgram Nova-3 Speech-to-Text"
          description="Server-side streaming STT parameters. API credentials remain strictly server-side."
          icon={<Sliders />}
        />
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 [&>div]:min-w-0">
          <div>
            <Label>STT Provider</Label>
            <div className="mt-2 rounded-xl border border-subtle bg-overlay/[0.03] px-3.5 py-2.5 text-sm font-medium text-fg">
              Deepgram Nova-3 (Streaming WebSocket)
            </div>
          </div>
          <div>
            <Label>Recognition Language</Label>
            <Select
              label="Recognition Language"
              value={draft.sttLanguage}
              onValueChange={(v) => setDraft((d) => ({ ...d, sttLanguage: v }))}
              options={STT_LANGUAGES}
            />
          </div>
          <div>
            <Label htmlFor="stt-endpointing">Endpointing Silence · {draft.sttEndpointingMs} ms</Label>
            <input
              id="stt-endpointing"
              type="number"
              min={100}
              max={5000}
              step={50}
              value={draft.sttEndpointingMs}
              onChange={(e) => setDraft((d) => ({ ...d, sttEndpointingMs: Math.max(100, Math.min(5000, Number(e.target.value) || 400)) }))}
              className="mt-2 w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-sm text-fg"
            />
          </div>
          <div>
            <Label htmlFor="stt-timeout">Connection Timeout · {draft.sttConnectionTimeoutMs} ms</Label>
            <input
              id="stt-timeout"
              type="number"
              min={3000}
              max={30000}
              step={500}
              value={draft.sttConnectionTimeoutMs}
              onChange={(e) => setDraft((d) => ({ ...d, sttConnectionTimeoutMs: Math.max(3000, Math.min(30000, Number(e.target.value) || 12000)) }))}
              className="mt-2 w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-sm text-fg"
            />
          </div>
          <div>
            <Label htmlFor="stt-reconnects">Connection Retry Attempts</Label>
            <input
              id="stt-reconnects"
              type="number"
              min={0}
              max={5}
              value={draft.sttMaxReconnects}
              onChange={(e) => setDraft((d) => ({ ...d, sttMaxReconnects: Math.max(0, Math.min(5, Number(e.target.value) || 0)) }))}
              className="mt-2 w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-sm text-fg"
            />
          </div>
          <div className="space-y-3 pt-2">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>Interim live transcription</span>
              <Switch
                checked={draft.sttInterimResults}
                onCheckedChange={(v) => setDraft((d) => ({ ...d, sttInterimResults: v }))}
                aria-label="Interim live transcription"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>Deepgram smart formatting</span>
              <Switch
                checked={draft.sttSmartFormat}
                onCheckedChange={(v) => setDraft((d) => ({ ...d, sttSmartFormat: v }))}
                aria-label="Deepgram smart formatting"
              />
            </label>
          </div>
        </div>
      </GlassCard>

      {/* C. Microphone Processing Defaults */}
      <GlassCard className="p-6">
        <CardHeader
          title="Microphone Processing Defaults"
          description="Browser/hardware-dependent audio constraints applied when candidates grant microphone permission."
          icon={<Mic />}
        />
        <div className="mt-5 space-y-3">
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Noise suppression</span>
            <Switch
              checked={draft.micNoiseSuppression}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, micNoiseSuppression: v }))}
              aria-label="Noise suppression"
            />
          </label>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Echo cancellation</span>
            <Switch
              checked={draft.micEchoCancellation}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, micEchoCancellation: v }))}
              aria-label="Echo cancellation"
            />
          </label>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Automatic gain control</span>
            <Switch
              checked={draft.micAutoGainControl}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, micAutoGainControl: v }))}
              aria-label="Automatic gain control"
            />
          </label>
          <p className="pt-2 text-xs text-fg-muted">
            Candidates select and authorize their working microphone on their own device. Candidate device IDs are never stored globally.
          </p>
        </div>
      </GlassCard>
    </div>
  );
}
