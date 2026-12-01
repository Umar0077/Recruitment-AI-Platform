"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2, RefreshCw, ShieldAlert } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import type { InterviewConsentRecord } from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { InterviewOSLoader } from "@/components/ui/interviewos-loader";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/overlays";
import { useFocusedInterview } from "@/hooks/use-focused-interview";
import { validRecordingConsent } from "@/services/recording/consent";
import { RecordingController } from "@/services/recording/controller";
import type { RecordingPolicy, RecordingSnapshot } from "@/services/recording/types";

export interface RecordingSessionControls {
  stream?: MediaStream;
  snapshot?: RecordingSnapshot;
  focus: ReturnType<typeof useFocusedInterview>;
  reviewStatus: () => void;
  finish: (next: () => void) => void;
}

type ListedRecording = {
  id: string;
  status: string;
  segmentIndex?: number;
  sizeBytes?: number | null;
  missingChunks?: number;
  interruptionReason?: string | null;
};

export function deriveCameraHealthStatus(
  snapshot: RecordingSnapshot | undefined,
  recoveryNotice: string,
): string {
  if (!snapshot) return recoveryNotice ? "Camera Reconnecting" : "Camera Standby";
  if (snapshot.cameraPermission === "denied" || snapshot.cameraPermission === "revoked") return "Permission Denied";
  if (snapshot.uploadStatus === "error") return "Upload Failed";
  if (snapshot.state === "PERMISSION_PENDING" || snapshot.state === "SCREEN_READY") return "Camera Starting";
  if (snapshot.interrupted || snapshot.state === "INTERRUPTED") {
    return snapshot.cameraConnected === false ? "Camera Disconnected" : "Recording Interrupted";
  }
  if (snapshot.cameraMuted) return "Camera Muted";
  if (snapshot.state === "UPLOADING" || snapshot.state === "FINALIZING") return "Uploading Recording";
  if (snapshot.state === "RECORDING") return "Recording Active";
  if (snapshot.state === "CAPTURE_READY" && snapshot.cameraConnected) return "Camera Ready";
  if (snapshot.cameraConnected === false && snapshot.state === "FAILED") return "Camera Disconnected";
  return snapshot.state.replaceAll("_", " ");
}

export function RecordingSession({
  sessionId,
  latestConsent,
  children,
}: {
  sessionId: string;
  latestConsent?: InterviewConsentRecord | null;
  children: (controls: RecordingSessionControls) => ReactNode;
}) {
  const [policy, setPolicy] = useState<RecordingPolicy>();
  const focus = useFocusedInterview();
  const [error, setError] = useState("");
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const [allowed, setAllowed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [systemAudio, setSystemAudio] = useState(false);
  const [snapshot, setSnapshot] = useState<RecordingSnapshot>();
  const [notice, setNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pendingNext, setPendingNext] = useState<(() => void) | null>(null);
  const [abandoned, setAbandoned] = useState<ListedRecording[]>([]);
  const [existingSegments, setExistingSegments] = useState<ListedRecording[]>([]);
  const controller = useRef<RecordingController | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const locked = useRef(false);
  const panel = useRef<HTMLElement>(null);
  const exitLoggedRef = useRef(false);

  const [serverConsent, setServerConsent] = useState<InterviewConsentRecord | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const editedConsent = useRef(false);
  // latestConsent is only a display hint; every setup uses a fresh PostgreSQL-backed read.
  void latestConsent;

  useEffect(() => {
    if (pendingNext) {
      panel.current?.scrollIntoView?.({ block: "start" });
      panel.current?.focus({ preventScroll: true });
    }
  }, [pendingNext]);

  useEffect(() => {
    if (pendingNext && !busy && snapshot?.state === "UPLOADED") {
      setPendingNext(null);
      pendingNext();
    }
  }, [pendingNext, busy, snapshot?.state]);

  useEffect(() => {
    if (focus.exitedUnexpectedly && !exitLoggedRef.current) {
      exitLoggedRef.current = true;
      controller.current?.recordEvent("FULLSCREEN_EXITED");
    } else if (focus.active) {
      exitLoggedRef.current = false;
      controller.current?.recordEvent("FULLSCREEN_ENTERED");
    }
  }, [focus.exitedUnexpectedly, focus.active]);

  useEffect(() => {
    let active = true;
    setConsentChecked(false);
    setError("");
    Promise.all([
      apiRequest<RecordingPolicy>("/recordings/policy"),
      apiRequest<InterviewConsentRecord | null>(`/interviews/${sessionId}/consent`),
      apiRequest<{ recordings: ListedRecording[] }>("/recordings", { query: { sessionId } }),
    ])
      .then(async ([p, verified, rows]) => {
        if (!active) return;
        setPolicy(p.data);
        setServerConsent(verified.data);
        setConsentChecked(true);
        const valid = validRecordingConsent(verified.data, p.data);
        if (!editedConsent.current) {
          setConsent(valid);
          setMonitoring(valid && !!verified.data?.monitoringGranted);
          setSystemAudio(valid && !!verified.data?.systemAudioGranted);
        }
        const list = rows.data.recordings;
        const stale = list.filter((r) => ["RECORDING", "UPLOADING"].includes(r.status));
        if (stale.length > 0) {
          let recoveredCount = 0;
          const remaining: ListedRecording[] = [];
          for (const row of stale) {
            try {
              const res = await apiRequest<{ status: string; recoveredChunks: number }>(`/recordings/${row.id}/recover`, { method: "POST" });
              if (res.data.status === "INTERRUPTED_RECOVERED" && res.data.recoveredChunks > 0) {
                recoveredCount += 1;
              }
            } catch {
              remaining.push(row);
            }
          }
          if (!active) return;
          setAbandoned(remaining);
          if (recoveredCount > 0) {
            setRecoveryNotice(
              `Recovered ${recoveredCount} interrupted recording segment${recoveredCount > 1 ? "s" : ""} safely. Your saved answers and uploaded video chunks are preserved; starting capture will begin a new linked segment.`,
            );
          }
          const refreshed = await apiRequest<{ recordings: ListedRecording[] }>("/recordings", { query: { sessionId } }).catch(() => rows);
          if (active) {
            setExistingSegments(refreshed.data.recordings.filter((r) => ["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status)));
          }
        } else {
          setAbandoned([]);
          setExistingSegments(list.filter((r) => ["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status)));
        }
      })
      .catch(() => {
        if (active) setError("Recording readiness could not be checked. Retry readiness or request an alternative assessment.");
      });
    return () => {
      active = false;
    };
  }, [sessionId, attempt]);

  useEffect(() => {
    const refresh = () => { if (!controller.current) setAttempt(n => n + 1); };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("pageshow", refresh); };
  }, []);

  const preferencesSaved = !!policy && consentChecked && validRecordingConsent(serverConsent, policy)
    && monitoring === !!serverConsent.monitoringGranted && systemAudio === !!serverConsent.systemAudioGranted;
  const saveConsent = async () => {
    if (!policy || !consent || savingConsent || locked.current) return;
    locked.current = true;
    setSavingConsent(true);
    setError("");
    try {
      const saved = await apiRequest<InterviewConsentRecord>(`/interviews/${sessionId}/consent`, { method: "POST", body: {
        interviewConsent: true, screenConsent: true, microphoneConsent: true, cameraConsent: policy.cameraEnabled,
        monitoringConsent: monitoring, systemAudioConsent: systemAudio,
        policyReference: policy.policyReference, consentVersion: policy.consentVersion ?? "v2-recording-2026-11",
      } });
      const verified = await apiRequest<InterviewConsentRecord | null>(`/interviews/${sessionId}/consent`);
      if (!validRecordingConsent(verified.data, policy) || verified.data.id !== saved.data.id) throw new Error("Consent changed before verification. Review and confirm again.");
      setServerConsent(verified.data);
      setConsentChecked(true);
      window.dispatchEvent(new Event("interview-consent-changed"));
    } catch (e) {
      setConsentChecked(false);
      setError(e instanceof Error ? e.message : "Consent could not be saved. Retry readiness, then review and confirm again.");
    } finally { locked.current = false; setSavingConsent(false); }
  };

  useEffect(() => () => controller.current?.dispose(), []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (controller.current && !["UPLOADED", "CANCELLED", "NOT_REQUESTED"].includes(controller.current.snapshot.state)) {
        event.preventDefault();
      }
    };
    const hide = () => controller.current?.dispose();
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", hide);
    };
  }, []);

  const prepare = () => {
    if (!policy || !canvas.current || !consent || !preferencesSaved || locked.current) return;
    if (!controller.current) controller.current = new RecordingController(sessionId, policy, setSnapshot, () => setNotice(true));
    // No await before this call: browser permission needs the user's click activation.
    void controller.current.prepare(canvas.current, systemAudio);
  };

  const perform = async (action: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(`${e instanceof Error ? e.message : "Recording could not be saved or cleared."} Your confirmed answers are safe.`);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  const finish = (next: () => void) => {
    void focus.exit();
    if (!controller.current) {
      next();
      return;
    }
    setPendingNext(() => next);
    void perform(async () => {
      await controller.current!.finish();
      setPendingNext(null);
      next();
    });
  };

  const reset = async () => {
    const current = controller.current;
    if (current && !["UPLOADED", "INTERRUPTED_RECOVERED"].includes(current.snapshot.state)) {
      await current.cancel();
    }
    current?.dispose();
    controller.current = null;
    setSnapshot(undefined);
    setAttempt((n) => n + 1);
  };

  const reviewStatus = () => {
    panel.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    panel.current?.focus({ preventScroll: true });
  };

  const state = snapshot?.state;
  const capturing = state === "RECORDING" || state === "PAUSED";
  const preview = state === "CAPTURE_READY";

  return (
    <>
      {allowed && (capturing || snapshot?.interrupted || ["FAILED", "FINALIZING", "UPLOADING"].includes(state ?? "")) && (
        <div role="status" className="fixed bottom-4 left-4 right-4 z-40 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-ink-950/95 p-3 shadow-lg backdrop-blur sm:left-auto">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className={capturing ? "text-red-400" : "text-amber-400"}>●</span>
            <span>
              {capturing
                ? state === "PAUSED"
                  ? "Recording paused"
                  : `Recording Segment #${snapshot?.segmentIndex ?? 1} · ${snapshot?.chunkCount ?? 0} chunks uploaded`
                : snapshot?.interrupted
                  ? "Capture interrupted — partial segment preserved"
                  : state?.toLowerCase()}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {capturing ? (
              <Button size="sm" variant="secondary" loading={busy} onClick={() => void perform(() => controller.current!.finish())}>
                Stop capture
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={reviewStatus}>
                <RefreshCw className="size-3.5" />
                Resume recording / status
              </Button>
            )}
          </div>
        </div>
      )}

      <section ref={panel} tabIndex={-1} aria-label="Interview recording" className="mx-auto w-full max-w-6xl space-y-4 rounded-2xl border border-subtle bg-panel p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">{allowed ? "Interview recording & fullscreen controls" : "Recording, fullscreen & privacy preflight"}</h2>
          <span role="status" aria-live="polite" className="text-sm font-medium">
            {state === "SCREEN_READY"
              ? "Camera Starting · Awaiting camera/microphone permissions"
              : snapshot
                ? deriveCameraHealthStatus(snapshot, recoveryNotice)
                : savingConsent ? "Saving consent" : !consentChecked && !error ? "Loading consent" : error ? "Recovery required" : (policy?.available ? preferencesSaved && consent ? "Consent saved · Ready to share" : "Review consent" : policy ? "Disabled" : "Checking readiness")}
          </span>
        </div>
        {snapshot && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
            <span>Camera: {snapshot.cameraMuted ? "Muted" : snapshot.cameraConnected ? "Active" : "Disconnected"}</span>
            <span>Permission: {snapshot.cameraPermission ?? "not_requested"}</span>
            <span>Recorder: {snapshot.recorderState ?? "inactive"}</span>
            {snapshot.interruptionReason && <span>Interruption: {snapshot.interruptionReason.replaceAll("_", " ")}</span>}
            {(recoveryNotice || snapshot.recoveryStatus === "interrupted") && (
              <span>Recovery: {recoveryNotice ? "Recovered previous segments" : "Segment preserved"}</span>
            )}
          </div>
        )}

        {policy?.mode === "local_test" && (
          <p className="rounded-xl border border-amber-400/40 p-3 text-sm font-medium">
            Isolated local recording test — fictional participants only. Test media expires after one day and is deleted during test cleanup.
          </p>
        )}

        {recoveryNotice && (
          <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{recoveryNotice}</span>
          </div>
        )}

        {existingSegments.length > 0 && !capturing && (
          <p className="text-xs text-fg-secondary">
            Saved recording history for this session: <strong>{existingSegments.length}</strong> segment{existingSegments.length === 1 ? "" : "s"} stored safely on server.
            {existingSegments.some((s) => s.status === "INTERRUPTED_RECOVERED") && " (Includes recovered partial segment from an earlier interruption.)"}
          </p>
        )}

        <div className="space-y-2 rounded-xl border border-subtle p-3 text-sm">
          <p>
            Focused fullscreen mode fills the screen with your interview when you start recording. Press Esc to leave fullscreen at any time — exiting never fails your interview or discards answers.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void focus.toggle()}>
              <Maximize2 className="size-3.5" />
              {focus.active ? "Exit Fullscreen" : "Enter Fullscreen"}
            </Button>
            {focus.wakeLockActive && <span className="text-xs text-emerald-700 dark:text-emerald-300">Display wake lock active</span>}
          </div>
          {focus.error && <p role="status">{focus.error}</p>}
        </div>

        {!policy && !error && <InterviewOSLoader variant="inline" message="Checking recording readiness…" />}
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-200">{error}</p>}
        {!policy && error && (
          <Button variant="secondary" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>
            Retry readiness
          </Button>
        )}
        {policy && !policy.available && <p className="text-sm text-fg-secondary">{policy.reason}</p>}

        {consentChecked && policy?.available && !validRecordingConsent(serverConsent, policy) && <p role="alert">Recording consent must be reviewed again. <a className="underline" href="/candidate/interview/consent">Review consent</a>. Your confirmed answers are preserved.</p>}
        {snapshot?.errorCode && <p className="text-xs text-fg-muted">{snapshot.errorCode} · HTTP {snapshot.httpStatus ?? "unavailable"} · {snapshot.failedRoute} {snapshot.requestId ? `· Request ${snapshot.requestId}` : ""}</p>}
        {policy?.available && !capturing && !["FINALIZING", "UPLOADING", "UPLOADED"].includes(state ?? "") && (
          <>
            <p className="text-sm text-fg-secondary">
              With your permission, we record your {policy.screenRequirement === "full_display" ? "entire chosen display" : "chosen screen, window or tab"},{" "}
              {policy.cameraEnabled ? "camera preview and " : ""}microphone audio in ~{Math.round((policy.chunkIntervalMs ?? 6000) / 1000)}-second incremental chunks for authorized HR review.
              Recording expires after {policy.retentionDays} days under policy <strong>{policy.policyReference}</strong>.
            </p>
            <p className="text-sm text-fg-secondary">
              Shared audio is optional and depends on your browser and selected source. Recording does not lock your computer, score your facial expressions, or judge interview performance.
            </p>
            <p className="text-sm">
              <a className="underline" href="/privacy" target="_blank" rel="noreferrer">Privacy notice</a> ·{" "}
              {policy.mode === "local_test" ? (
                "Request an alternative assessment or deletion from the local test operator."
              ) : (
                <a className="underline" href={`mailto:${policy.supportEmail}`}>Request an alternative assessment or deletion</a>
              )}
            </p>

            {abandoned.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm">A segment may still be active in another tab. Close capture there, then retry recovery after 45 seconds. Existing media and answers are preserved.</p>
                <Button
                  loading={busy}
                  onClick={() =>
                    void perform(async () => {
                      for (const r of abandoned) await apiRequest(`/recordings/${r.id}/recover`, { method: "POST" });
                      setAbandoned([]);
                    })
                  }
                >
                  Retry segment recovery
                </Button>
              </div>
            ) : (
              <>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={consent}
                    disabled={savingConsent || preview || state === "SCREEN_READY" || state === "PERMISSION_PENDING" || (!!controller.current && state === "FAILED")}
                    onChange={(e) => { editedConsent.current = true; setConsent(e.target.checked); }}
                    className="mt-1"
                  />
                  I consent to the sources and retention described above, and to processing my interview answers.
                </label>
                {policy.monitoringEnabled && (
                  <label className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={monitoring}
                      disabled={savingConsent || preview || state === "SCREEN_READY" || state === "PERMISSION_PENDING"}
                      onChange={(e) => { editedConsent.current = true; setMonitoring(e.target.checked); }}
                      className="mt-1"
                    />
                    I also consent to technical events during recording: tab visibility, window focus, fullscreen and capture interruptions. These are not evidence of misconduct.
                  </label>
                )}
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={systemAudio}
                    disabled={savingConsent || preview || state === "SCREEN_READY" || state === "PERMISSION_PENDING"}
                    onChange={(e) => { editedConsent.current = true; setSystemAudio(e.target.checked); }}
                    className="mt-1"
                  />
                  Include audio from the shared source if my browser offers it.
                </label>
                {!preview && !state && (
                  <><Button disabled={!consent || !consentChecked || savingConsent} loading={savingConsent} onClick={() => void saveConsent()} className={preferencesSaved ? "hidden" : undefined}>
                    Review & Confirm Consent
                  </Button><Button disabled={!consent || !preferencesSaved || savingConsent} onClick={prepare}>
                    Start Screen Sharing
                  </Button></>
                )}
                {state === "SCREEN_READY" && (
                  <Button onClick={() => { if (canvas.current) void controller.current?.enableDevices(canvas.current); }}>
                    Enable {policy.cameraEnabled ? "Camera & " : ""}Microphone
                  </Button>
                )}
              </>
            )}
          </>
        )}

        <canvas ref={canvas} aria-label="Preview of the exact recording composition" className={`${preview ? "block" : "hidden"} aspect-video w-full max-w-xl rounded-xl bg-black`} />
        {preview && (
          <>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              <li>Screen: ready ({snapshot?.surface})</li>
              <li>Camera: {snapshot?.cameraConnected ? "connected" : policy?.cameraEnabled ? "unavailable" : "not requested"} (permission: {snapshot?.cameraPermission ?? "not_requested"})</li>
              <li>Microphone: ready</li>
              <li>Format: {snapshot?.mimeType}</li>
              <li>Upload: {policy?.storageDriver === "local" ? `incremental (${Math.round((policy?.chunkIntervalMs ?? 6000) / 1000)}s chunks)` : "private storage ready"}</li>
              <li>Connection: {(snapshot?.connectionOnline ?? navigator.onLine) ? "online" : "offline — reconnect before starting"}</li>
              <li>Shared audio: {snapshot?.systemAudio ? "provided" : "not provided"}</li>
            </ul>
            <Button
              loading={busy}
              onClick={() => {
                // Request fullscreen synchronously on click activation, then start recording
                void focus.enter();
                void perform(async () => {
                  if (!navigator.onLine) throw new Error("Offline");
                  await controller.current?.start(monitoring);
                  if (controller.current?.snapshot.state === "RECORDING") setAllowed(true);
                });
              }}
            >
              Start recording &amp; continue interview
            </Button>
          </>
        )}

        {snapshot?.message && <p role="status" className="text-sm text-fg-secondary">{snapshot.message}</p>}
        {snapshot?.interrupted && (
          <p role="alert" className="text-sm text-amber-700 dark:text-amber-200">
            Screen sharing or a required device stopped. Uploaded chunks were saved as an interrupted segment. Prepare another recording segment to resume recording, or finish with your saved answers.
          </p>
        )}
        {capturing && (
          <p className="text-sm">
            Microphone capture active · Camera {snapshot?.cameraConnected ? "connected" : snapshot?.cameraPermission === "revoked" ? "permission revoked" : "disconnected"} · Shared source {snapshot?.surface}. Segment #{snapshot?.segmentIndex ?? 1} uploading incrementally.
          </p>
        )}
        {snapshot && snapshot.capturedBytes > 0 && (
          <p className="text-xs text-fg-muted">
            Upload confirmed: {(snapshot.uploadedBytes / 1048576).toFixed(2)} / {(snapshot.capturedBytes / 1048576).toFixed(2)} MB ({snapshot.chunkCount ?? 0} chunk{snapshot.chunkCount === 1 ? "" : "s"}).
            {snapshot.lastUploadedAt && ` Last successful upload: ${new Date(snapshot.lastUploadedAt).toLocaleTimeString()}.`} Keep this tab open until completion.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {capturing && (
            <Button variant="secondary" loading={busy} onClick={() => void perform(() => controller.current!.finish())}>
              Stop &amp; save recording
            </Button>
          )}
          {state === "PAUSED" && (
            <>
              <Button variant="secondary" onClick={() => controller.current?.retry()}>Retry upload</Button>
              <Button onClick={() => controller.current?.resume()}>Resume recording when ready</Button>
            </>
          )}
          {state === "FAILED" && (
            <>
              {snapshot?.recordingId && snapshot.capturedBytes > 0 && <Button
                loading={busy}
                onClick={() =>
                  void perform(async () => {
                    await controller.current!.finish();
                    if (controller.current?.snapshot.state === "UPLOADED" && pendingNext) {
                      setPendingNext(null);
                      pendingNext();
                    }
                  })
                }
              >
                Retry saving
              </Button>}
              <Button variant="secondary" loading={busy} onClick={() => void perform(reset)}>
                Retry Setup
              </Button>
            </>
          )}
          {state === "UPLOADED" && !pendingNext && (
            <Button variant="secondary" onClick={() => void perform(reset)}>
              Prepare another recording segment
            </Button>
          )}
          {(preview || state === "PERMISSION_PENDING" || state === "SCREEN_READY") && (
            <Button variant="secondary" onClick={() => void perform(reset)}>
              Cancel capture
            </Button>
          )}
          {!allowed && (
            <>
              <Button
                variant="secondary"
                loading={busy}
                onClick={() =>
                  void perform(async () => {
                    await reset();
                    await apiRequest(`/interviews/${sessionId}/consent/withdraw`, {
                      method: "POST",
                      body: { reason: "candidate_requested_alternative_before_recording", requestAlternative: true },
                    });
                    window.location.assign("/candidate/status");
                  })
                }
              >
                Request Alternative Assessment
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  void reset();
                  window.location.assign("/candidate/status");
                }}
              >
                Exit to Status
              </Button>
            </>
          )}
          {pendingNext && !busy && (
            <Button
              variant="secondary"
              onClick={() => {
                controller.current?.dispose();
                setPendingNext(null);
                pendingNext();
              }}
            >
              Continue with saved answers; media may be incomplete
            </Button>
          )}
        </div>

        <Dialog open={notice} onOpenChange={setNotice}>
          <DialogContent
            title="Interview Focus Notice"
            description="You switched away from your interview. Please return to the interview page and continue when you're ready."
            size="sm"
          >
            <p className="text-sm text-fg-secondary">
              Permission dialogs, notifications and accessibility tools can also change focus. This notice does not fail your interview or imply misconduct.
            </p>
            <DialogFooter>
              <Button onClick={() => setNotice(false)}>Continue Interview</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>

      {allowed &&
        children({
          stream: capturing ? controller.current?.devices : undefined,
          snapshot,
          focus,
          reviewStatus,
          finish,
        })}
    </>
  );
}
