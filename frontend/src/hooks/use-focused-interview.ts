"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener?: (type: string, fn: () => void) => void };

/** Fullscreen is voluntary, supports optional Wake Lock, and never blocks or punishes exiting. */
export function useFocusedInterview() {
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState("");
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [exitedUnexpectedly, setExitedUnexpectedly] = useState(false);
  const intentionalExit = useRef(false);
  const wasActive = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      await wakeLockRef.current.release().catch(() => undefined);
      wakeLockRef.current = null;
    }
    setWakeLockActive(false);
  }, []);

  const requestWakeLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };
      if (!nav.wakeLock?.request || document.visibilityState !== "visible") return;
      const sentinel = await nav.wakeLock.request("screen");
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener?.("release", () => {
        wakeLockRef.current = null;
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  useEffect(() => {
    const canFs = !!document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function";
    setSupported(canFs);
    const changed = () => {
      const nowActive = !!document.fullscreenElement;
      setActive(nowActive);
      if (wasActive.current && !nowActive) {
        if (!intentionalExit.current) {
          setExitedUnexpectedly(true);
        }
        intentionalExit.current = false;
        void releaseWakeLock();
      } else if (nowActive) {
        setExitedUnexpectedly(false);
        void requestWakeLock();
      }
      wasActive.current = nowActive;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && document.fullscreenElement && !wakeLockRef.current) {
        void requestWakeLock();
      }
    };
    changed();
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("visibilitychange", onVisibility);
      void releaseWakeLock();
    };
  }, [releaseWakeLock, requestWakeLock]);

  const enter = useCallback(async () => {
    setError("");
    setExitedUnexpectedly(false);
    if (!supported) {
      setError("Fullscreen is unavailable. Your interview can continue normally.");
      return false;
    }
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      await requestWakeLock();
      return true;
    } catch {
      setError("Fullscreen could not open. Your interview can continue normally.");
      return false;
    }
  }, [requestWakeLock, supported]);

  const exit = useCallback(async () => {
    setError("");
    setExitedUnexpectedly(false);
    intentionalExit.current = true;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exit errors
    } finally {
      await releaseWakeLock();
    }
  }, [releaseWakeLock]);

  const toggle = useCallback(async () => {
    if (document.fullscreenElement) {
      await exit();
    } else {
      await enter();
    }
  }, [enter, exit]);

  const dismissExitNotice = useCallback(() => setExitedUnexpectedly(false), []);

  return { active, supported, error, wakeLockActive, exitedUnexpectedly, enter, exit, toggle, dismissExitNotice };
}
