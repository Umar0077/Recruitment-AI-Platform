"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getBrowserSTT, isSpeechRecognitionSupported } from "@/services/speech/browser-stt";
import { DeepgramSTT } from "@/services/speech/deepgram-stt";
import type { SpeechSnapshot, STTErrorCode, STTStatus } from "@/services/speech/types";
import { useAudioSettings } from "./use-audio-settings";
const EMPTY: SpeechSnapshot = { finalText: "", interimText: "", originalText: "", hasUnfinalized: false };

export interface UseSpeechRecognitionOptions {
  mode?: "browser" | "deepgram";
  interviewId?: string;
  questionCode?: string;
  getStream?: () => MediaStream | null;
}

export function useSpeechRecognition(opts: UseSpeechRecognitionOptions = {}) {
  const mode = opts.mode ?? "browser";
  const browserStt = useMemo(() => getBrowserSTT(), []);
  const deepgramStt = useMemo(() => new DeepgramSTT(), []);
  const stt = mode === "deepgram" ? deepgramStt : browserStt;

  const lang = useAudioSettings(s => s.lang), maxAlternatives = useAudioSettings(s => s.maxAlternatives), maxRestarts = useAudioSettings(s => s.maxRestarts);
  const [supported, setSupported] = useState(true), [status, setStatus] = useState<STTStatus>("idle");
  const [snapshot, setSnapshot] = useState<SpeechSnapshot>(EMPTY);
  const [speechDetected, setSpeechDetected] = useState(false), [audioActive, setAudioActive] = useState(false);
  const [connectionState, setConnectionState] = useState<"idle" | "connecting" | "connected" | "disconnected">("idle");
  const [error, setError] = useState<{ code: STTErrorCode; message: string } | null>(null);
  const latestError = useRef<{code:STTErrorCode;message:string}|null>(null);
  const alive = useRef(true), generation = useRef(0);
  const pendingStart = useRef<Promise<boolean> | null>(null);
  const settleStart = useRef<((started: boolean) => void) | null>(null);
  const timings = useRef<{ startupMs?: number; finalizationMs?: number }>({});
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    const session = generation;
    alive.current = true;
    setSupported(mode === "deepgram" ? deepgramStt.isSupported() : isSpeechRecognitionSupported());
    return () => { alive.current = false; session.current++; settleStart.current?.(false); stt.abort(); };
  }, [stt, mode, deepgramStt]);

  const start = useCallback((): Promise<boolean> => {
    if (pendingStart.current) return pendingStart.current;
    if (stt.isActive) return Promise.resolve(true);
    if (!stt.isSupported()) { setStatus("unsupported"); return Promise.resolve(false); }
    const id = ++generation.current, began = performance.now();
    const current = () => alive.current && id === generation.current;
    latestError.current=null; setError(null); setSnapshot(EMPTY); setStatus("starting"); setSpeechDetected(false);
    const promise = new Promise<boolean>(resolve => {
      let settled = false;
      const settle = (value: boolean) => { if (!settled) { settled = true; resolve(value); } };
      settleStart.current = settle;
      const common = {
        lang,
        maxAlternatives,
        maxRestarts,
        onStart: () => { if (current()) { timings.current.startupMs = performance.now() - began; setStatus("listening"); settle(true); } },
        onSnapshot: (value: SpeechSnapshot) => { if (current()) setSnapshot(value); },
        onSpeechActivity: (value: boolean) => { if (current()) setSpeechDetected(value); },
        onAudioActivity: (value: boolean) => { if (current()) setAudioActive(value); },
        onError: (code: STTErrorCode, message: string) => { latestError.current={code,message}; if (current()) { setError({ code, message }); setStatus("error"); } settle(false); },
        onEnd: () => { if (current()) { setSnapshot(stt.snapshot); setStatus(value => value === "error" ? value : "idle"); } settle(false); },
      };

      if (mode === "deepgram") {
        deepgramStt.start({
          ...common,
          interviewId: optsRef.current.interviewId ?? "",
          questionCode: optsRef.current.questionCode ?? "",
          getStream: optsRef.current.getStream ?? (() => null),
          onConnectionState: (s) => { if (current()) setConnectionState(s); },
        });
      } else {
        browserStt.start(common);
      }
    });
    pendingStart.current = promise;
    void promise.finally(() => { if (pendingStart.current === promise) { pendingStart.current = null; settleStart.current = null; } });
    return promise;
  }, [stt, mode, deepgramStt, browserStt, lang, maxAlternatives, maxRestarts]);

  const stop = useCallback(async () => {
    const id = generation.current, began = performance.now(); setStatus("stopping");
    const text = await stt.stop();
    if (alive.current && id === generation.current) { timings.current.finalizationMs = performance.now() - began; setSnapshot(stt.snapshot); setStatus(value => value === "error" ? value : "idle"); }
    return text;
  }, [stt]);

  const abort = useCallback(() => {
    settleStart.current?.(false);
    stt.abort();
    if (alive.current) { setStatus("idle"); setSpeechDetected(false); setAudioActive(false); setConnectionState("idle"); }
  }, [stt]);

  const getSnapshot = useCallback(() => stt.snapshot, [stt]);
  return {
    getError: () => latestError.current,
    providerId: stt.id,
    supported,
    status,
    connectionState,
    interim: snapshot.interimText,
    finalText: snapshot.finalText,
    originalText: snapshot.originalText,
    hasUnfinalized: snapshot.hasUnfinalized,
    speechDetected,
    audioActive,
    error,
    start,
    stop,
    abort,
    getSnapshot,
    timings,
  };
}
