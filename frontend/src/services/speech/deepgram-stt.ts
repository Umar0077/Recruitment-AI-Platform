"use client";
import { apiRequest } from "@/lib/api/client";
import { API_BASE_URL } from "@/lib/config/environment";
import { downsampleToPcm16 } from "./pcm-resampler";
import type { STTProvider } from "./stt-provider";
import type { RecognitionOptions, SpeechSnapshot, STTCallbacks, STTErrorCode } from "./types";

interface SttTicketResponse {
  ticket: string;
  wsPath: string;
  expiresAt: string;
  encoding: "linear16";
  sampleRate: number;
  channels: number;
  model: string;
  language: string;
}

type ServerEvent =
  | { type: "ready"; model: string; language: string; sampleRate: number; encoding: string }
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

interface FinalSegment {
  text: string;
  confidence?: number;
  start?: number | null;
}

export interface DeepgramStartOptions extends RecognitionOptions, STTCallbacks {
  interviewId: string;
  questionCode: string;
  getStream: () => MediaStream | null;
  onConnectionState?: (state: "idle" | "connecting" | "connected" | "disconnected") => void;
}

function wsOriginFromApiBase(): string {
  const configured=process.env.NEXT_PUBLIC_STT_WS_ORIGIN?.trim();
  if(configured){const url=new URL(configured);if(!["ws:","wss:"].includes(url.protocol))throw new Error("STT WebSocket origin must use ws or wss.");return url.origin;}
  try {
    if (typeof window !== "undefined" && API_BASE_URL.startsWith("/")) {
      return window.location.origin.replace(/^http/i, "ws");
    }
    return new URL(API_BASE_URL).origin.replace(/^http/i, "ws");
  } catch {
    return typeof window !== "undefined" ? window.location.origin.replace(/^http/i, "ws") : "ws://localhost:4000";
  }
}

function mapServerError(code: string): STTErrorCode {
  switch (code) {
    case "RATE_LIMITED":
    case "PROVIDER_UNAVAILABLE":
    case "PROVIDER_AUTH_FAILED":
    case "INVALID_AUDIO_ENCODING":
      return "network";
    case "PROVIDER_TIMEOUT":
      return "timeout";
    default:
      return "unknown";
  }
}

export class DeepgramSTT implements STTProvider {
  readonly id = "deepgram-nova-3";
  private ws: WebSocket | null = null;
  private audioCtx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private clonedStream: MediaStream | null = null;
  private callbacks: STTCallbacks & { onConnectionState?: (s: "idle" | "connecting" | "connected" | "disconnected") => void } = {};
  private finalSegments: FinalSegment[] = [];
  private interimText = "";
  private generation = 0;
  private stopPromise: Promise<string> | null = null;
  private stopResolve: ((text: string) => void) | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | undefined;
  private fatal = false;
  isActive = false;

  isSupported(): boolean {
    return typeof window !== "undefined" && typeof WebSocket !== "undefined" && (typeof AudioContext !== "undefined" || typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !== "undefined");
  }

  get snapshot(): SpeechSnapshot {
    const finalText = this.finalSegments.map((s) => s.text.trim()).filter(Boolean).join(" ");
    const interim = this.interimText.trim();
    const originalText = [finalText, interim].filter(Boolean).join(" ");
    return {
      rawFinalText: finalText,
      finalText,
      interimText: interim,
      originalText,
      hasUnfinalized: interim.length > 0,
      lowConfidence: this.finalSegments.some((s) => typeof s.confidence === "number" && s.confidence > 0 && s.confidence < 0.6),
    };
  }

  private publish() {
    const snap = this.snapshot;
    this.callbacks.onSnapshot?.(snap);
    this.callbacks.onFinal?.(snap.finalText);
    this.callbacks.onInterim?.(snap.interimText);
  }

  private appendFinalSegment(text: string, confidence?: number | null, start?: number | null) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const prev = this.finalSegments[this.finalSegments.length - 1];
    if (prev && prev.text === trimmed && (start === null || start === undefined || prev.start === start)) {
      return;
    }
    this.finalSegments.push({
      text: trimmed,
      confidence: typeof confidence === "number" ? confidence : undefined,
      start: start ?? null,
    });
  }

  start(options: DeepgramStartOptions): void {
    if (this.isActive) return;
    this.generation++;
    const gen = this.generation;
    this.callbacks = options;
    this.finalSegments = [];
    this.interimText = "";
    this.fatal = false;
    this.isActive = true;
    this.callbacks.onConnectionState?.("connecting");
    void this.connectAndStream(gen, options);
  }

  private async connectAndStream(gen: number, options: DeepgramStartOptions) {
    const current = () => this.isActive && gen === this.generation;
    try {
      const stream = options.getStream();
      const liveTrack = stream?.getAudioTracks().find((t) => t.readyState === "live");
      if (!liveTrack) {
        this.fail(gen, "no-microphone", "No live microphone track is available.");
        return;
      }

      const ticketRes = await apiRequest<SttTicketResponse>("/stt/sessions", {
        method: "POST",
        body: { interviewId: options.interviewId, questionCode: options.questionCode },
      });
      if (!current()) return;

      const wsUrl = `${wsOriginFromApiBase()}${ticketRes.data.wsPath}?ticket=${encodeURIComponent(ticketRes.data.ticket)}`;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      this.ws = ws;

      ws.onmessage = (event) => {
        if (gen !== this.generation || typeof event.data !== "string") return;
        let parsed: ServerEvent;
        try {
          parsed = JSON.parse(event.data) as ServerEvent;
        } catch {
          return;
        }
        if (parsed.type === "ready") {
          this.callbacks.onConnectionState?.("connected");
          this.callbacks.onAudioActivity?.(true);
          this.callbacks.onStart?.();
          return;
        }
        if (parsed.type === "speech_started") {
          this.callbacks.onSpeechActivity?.(true);
          return;
        }
        if (parsed.type === "utterance_end") {
          this.callbacks.onSpeechActivity?.(false);
          return;
        }
        if (parsed.type === "transcript") {
          if (parsed.isFinal) {
            this.appendFinalSegment(parsed.transcript, parsed.confidence, parsed.start);
            this.interimText = "";
          } else {
            this.interimText = parsed.transcript;
          }
          if (parsed.speechFinal) {
            this.callbacks.onSpeechActivity?.(false);
          }
          this.publish();
          return;
        }
        if (parsed.type === "error") {
          this.fail(gen, mapServerError(parsed.code), parsed.message);
          return;
        }
        if (parsed.type === "closed") {
          this.finishStop();
        }
      };

      ws.onerror = () => {
        if (gen !== this.generation || this.stopResolve) return;
        this.fail(gen, "network", "Speech-to-text connection failed. Captured words are preserved.");
      };

      ws.onclose = () => {
        if (gen !== this.generation) return;
        this.callbacks.onConnectionState?.("disconnected");
        this.callbacks.onAudioActivity?.(false);
        this.callbacks.onSpeechActivity?.(false);
        if (this.stopResolve) {
          this.finishStop();
        } else if (this.isActive && !this.fatal) {
          this.fail(gen, "network", "Speech-to-text connection closed unexpectedly. Captured words are preserved.");
        }
      };

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      if (ctx.state === "suspended") await ctx.resume();

      const cloned = typeof MediaStream !== "undefined" ? new MediaStream([liveTrack.clone()]) : stream!;
      this.clonedStream = cloned;
      const source = ctx.createMediaStreamSource(cloned);
      this.sourceNode = source;

      const sendPcm = (buf: ArrayBuffer) => {
        if (!current() || ws.readyState !== WebSocket.OPEN) return;
        ws.send(buf);
      };

      if (ctx.audioWorklet) {
        try {
          await ctx.audioWorklet.addModule("/worklets/pcm16-processor.js");
          if (!current()) return;
          const node = new AudioWorkletNode(ctx, "pcm16-processor");
          node.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => sendPcm(ev.data);
          source.connect(node);
          node.connect(ctx.destination);
          this.workletNode = node;
        } catch {
          this.attachScriptFallback(ctx, source, sendPcm);
        }
      } else {
        this.attachScriptFallback(ctx, source, sendPcm);
      }
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : "Could not start Deepgram speech-to-text.";
      this.fail(gen, "network", msg);
    }
  }

  private attachScriptFallback(ctx: AudioContext, source: MediaStreamAudioSourceNode, sendPcm: (buf: ArrayBuffer) => void) {
    const node = ctx.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = (ev) => {
      const pcm = downsampleToPcm16(ev.inputBuffer.getChannelData(0), ctx.sampleRate, 16000);
      if (pcm.length > 0) sendPcm(pcm.buffer as ArrayBuffer);
    };
    source.connect(node);
    node.connect(ctx.destination);
    this.scriptNode = node;
  }

  private releaseAudio() {
    try { this.workletNode?.disconnect(); } catch { /* ignore */ }
    try { this.scriptNode?.disconnect(); } catch { /* ignore */ }
    try { this.sourceNode?.disconnect(); } catch { /* ignore */ }
    this.workletNode = null;
    this.scriptNode = null;
    this.sourceNode = null;
    this.clonedStream?.getTracks?.().forEach((t) => t.stop());
    this.clonedStream = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
  }

  private fail(gen: number, code: STTErrorCode, message: string) {
    if (gen !== this.generation || this.fatal) return;
    this.fatal = true;
    this.isActive = false;
    this.releaseAudio();
    this.callbacks.onConnectionState?.("disconnected");
    try { this.ws?.close(); } catch { /* ignore */ }
    this.ws = null;
    this.callbacks.onError?.(code, message);
    this.finishStop();
  }

  private finishStop() {
    clearTimeout(this.stopTimer);
    this.stopTimer = undefined;
    this.isActive = false;
    this.releaseAudio();
    try {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.close();
    } catch { /* ignore */ }
    this.ws = null;
    const text = this.snapshot.finalText || this.snapshot.originalText;
    if (this.stopResolve) {
      const resolve = this.stopResolve;
      this.stopResolve = null;
      this.stopPromise = null;
      resolve(text);
    } else if (!this.fatal) {
      this.callbacks.onEnd?.(text);
    }
  }

  stop(): Promise<string> {
    if (this.stopPromise) return this.stopPromise;
    this.releaseAudio();
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      const text = this.snapshot.finalText || this.snapshot.originalText;
      this.isActive = false;
      this.ws = null;
      return Promise.resolve(text);
    }
    this.stopPromise = new Promise<string>((resolve) => {
      this.stopResolve = resolve;
      try {
        ws.send(JSON.stringify({ type: "finalize" }));
      } catch {
        this.finishStop();
        return;
      }
      this.stopTimer = setTimeout(() => this.finishStop(), 2500);
    });
    return this.stopPromise;
  }

  abort(): void {
    this.generation++;
    this.isActive = false;
    clearTimeout(this.stopTimer);
    this.stopTimer = undefined;
    this.releaseAudio();
    try {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "close" }));
      }
      this.ws?.close();
    } catch { /* ignore */ }
    this.ws = null;
    this.callbacks.onConnectionState?.("idle");
    if (this.stopResolve) {
      const resolve = this.stopResolve;
      this.stopResolve = null;
      this.stopPromise = null;
      resolve(this.snapshot.finalText || this.snapshot.originalText);
    }
  }
}
