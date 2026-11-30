import type { EnvironmentVariables } from "../../config/env.validation";

export type DeepgramConfigSlice = Pick<
  EnvironmentVariables,
  | "DEEPGRAM_STT_ENABLED"
  | "DEEPGRAM_API_KEY"
  | "DEEPGRAM_STT_MODEL"
  | "DEEPGRAM_STT_LANGUAGE"
  | "DEEPGRAM_STT_INTERIM_RESULTS"
  | "DEEPGRAM_STT_ENDPOINTING_MS"
  | "DEEPGRAM_STT_SMART_FORMAT"
  | "DEEPGRAM_STT_WS_URL"
>;

export type SttClientEvent =
  | { type: "ready"; model: string; language: string; sampleRate: number; encoding: "linear16" }
  | {
      type: "transcript";
      transcript: string;
      isFinal: boolean;
      speechFinal: boolean;
      confidence: number | null;
      start: number | null;
      duration: number | null;
    }
  | { type: "speech_started" }
  | { type: "utterance_end" }
  | { type: "error"; code: string; message: string }
  | { type: "closed"; reason: string };

export function buildDeepgramListenUrl(cfg: DeepgramConfigSlice): string {
  const base = cfg.DEEPGRAM_STT_WS_URL.trim() || "wss://api.deepgram.com/v1/listen";
  const url = new URL(base);
  url.searchParams.set("model", cfg.DEEPGRAM_STT_MODEL);
  url.searchParams.set("language", cfg.DEEPGRAM_STT_LANGUAGE);
  url.searchParams.set("encoding", "linear16");
  url.searchParams.set("sample_rate", "16000");
  url.searchParams.set("channels", "1");
  url.searchParams.set("interim_results", String(cfg.DEEPGRAM_STT_INTERIM_RESULTS));
  url.searchParams.set("endpointing", String(cfg.DEEPGRAM_STT_ENDPOINTING_MS));
  url.searchParams.set("smart_format", String(cfg.DEEPGRAM_STT_SMART_FORMAT));
  url.searchParams.set("punctuate", "true");
  url.searchParams.set("vad_events", "true");
  return url.toString();
}

export function mapDeepgramErrorCode(detail: string): { code: string; message: string } {
  const lower = detail.toLowerCase();
  if (lower.includes("401") || lower.includes("403") || lower.includes("unauthorized") || lower.includes("invalid credentials")) {
    return { code: "PROVIDER_AUTH_FAILED", message: "Speech-to-text service authentication failed. Use typing fallback." };
  }
  if (lower.includes("429") || lower.includes("rate") || lower.includes("quota") || lower.includes("credit")) {
    return { code: "RATE_LIMITED", message: "Speech-to-text service is temporarily busy. Use typing fallback or retry shortly." };
  }
  if (lower.includes("400") || lower.includes("encoding") || lower.includes("sample_rate")) {
    return { code: "INVALID_AUDIO_ENCODING", message: "Audio stream format was rejected. Please retry or use typing fallback." };
  }
  if (lower.includes("timeout")) {
    return { code: "PROVIDER_TIMEOUT", message: "Speech-to-text connection timed out. Captured words are preserved." };
  }
  return { code: "PROVIDER_UNAVAILABLE", message: "Speech-to-text service is temporarily unavailable. Captured words are preserved." };
}

export function mapDeepgramMessage(raw: string): SttClientEvent | null {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }

  const msgType = typeof parsed.type === "string" ? parsed.type : "";
  if (msgType === "SpeechStarted") {
    return { type: "speech_started" };
  }
  if (msgType === "UtteranceEnd") {
    return { type: "utterance_end" };
  }
  if (msgType === "Error" || typeof parsed.err_code === "string") {
    const errText = `${String(parsed.err_code ?? "")} ${String(parsed.err_msg ?? parsed.message ?? "")}`;
    const mapped = mapDeepgramErrorCode(errText);
    return { type: "error", ...mapped };
  }
  if (msgType === "Results" || parsed.channel) {
    const channel = parsed.channel as { alternatives?: { transcript?: string; confidence?: number }[] } | undefined;
    const alt = channel?.alternatives?.[0];
    const transcript = typeof alt?.transcript === "string" ? alt.transcript : "";
    const confidence = typeof alt?.confidence === "number" ? alt.confidence : null;
    const isFinal = parsed.is_final === true;
    const speechFinal = parsed.speech_final === true;
    const start = typeof parsed.start === "number" ? parsed.start : null;
    const duration = typeof parsed.duration === "number" ? parsed.duration : null;
    if (!transcript && !isFinal && !speechFinal) return null;
    return {
      type: "transcript",
      transcript,
      isFinal,
      speechFinal,
      confidence,
      start,
      duration,
    };
  }
  return null;
}
