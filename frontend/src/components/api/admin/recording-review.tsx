"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Film, Maximize2, Pause, Play, RefreshCw, Trash2, Volume2, VolumeX } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { InterviewOSLoader } from "@/components/ui/interviewos-loader";

type Recording = {
  id: string;
  status: string;
  mediaAvailable?: boolean;
  cameraStatus?: string | null;
  cameraPermission?: string | null;
  lastUploadAt?: string | null;
  segmentIndex?: number;
  recordingType?: string;
  durationMs: number | null;
  sizeBytes: number | null;
  missingChunks?: number;
  interruptionReason?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
  retentionUntil: string;
  displaySurface: string;
  policyReference: string;
  _count?: { segments: number };
};

type Review = {
  recordings: Recording[];
  events: { id: string; recordingId?: string; type: string; occurredAt: string; durationMs?: number; captureState: string }[];
};

const PLAYABLE = new Set(["UPLOADED", "INTERRUPTED_RECOVERED"]);
const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

function formatClock(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function RecordingReview({ sessionId }: { sessionId: string }) {
  const auth = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [data, setData] = useState<Review>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [playback, setPlayback] = useState<{ id: string; url: string; expiresAt: string; status?: string }>();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const load = useCallback(async () => {
    setPending(true);
    setError("");
    try {
      const res = await apiRequest<Review>("/recordings", { query: { sessionId }, admin: true });
      setData(res.data);
    } catch {
      setError("Recording information could not be loaded. Check your access or retry.");
    } finally {
      setPending(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void load();
    return () => setPlayback(undefined);
  }, [load]);

  const ordered = useMemo(() => {
    return [...(data?.recordings ?? [])].sort((a, b) => (a.segmentIndex ?? 1) - (b.segmentIndex ?? 1) || a.createdAt.localeCompare(b.createdAt));
  }, [data?.recordings]);

  const playableSegments = useMemo(() => ordered.filter((r) => PLAYABLE.has(r.status) && r.mediaAvailable !== false), [ordered]);

  const summary = useMemo(() => {
    const totalBytes = playableSegments.reduce((s, r) => s + (r.sizeBytes ?? 0), 0);
    const totalDurationMs = playableSegments.reduce((s, r) => s + (r.durationMs ?? 0), 0);
    const hasPartial = playableSegments.some((r) => r.status === "INTERRUPTED_RECOVERED");
    return { count: playableSegments.length, totalBytes, totalDurationMs, hasPartial };
  }, [playableSegments]);

  const play = useCallback(async (id: string) => {
    setPending(true);
    setError("");
    setActiveSegmentId(id);
    try {
      const { data: p } = await apiRequest<{ url: string; expiresAt: string; status?: string }>(`/recordings/${id}/playback`, { admin: true });
      setPlayback({ id, ...p });
      setCurrentTime(0);
      setDuration(0);
    } catch {
      setError("Playback is unavailable. The interview must have ended, the recording must be finalized or recovered, and your account must have review access.");
    } finally {
      setPending(false);
    }
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed, playback?.url]);

  const activeSegment = ordered.find((r) => r.id === (playback?.id ?? activeSegmentId)) ?? playableSegments[0];

  const handleVideoEnded = () => {
    setPlaying(false);
    if (!playback) return;
    const idx = playableSegments.findIndex((s) => s.id === playback.id);
    if (idx >= 0 && idx + 1 < playableSegments.length) {
      const next = playableSegments[idx + 1];
      void play(next.id);
    }
  };

  return (
    <section className="space-y-5 rounded-xl border border-subtle p-4 sm:p-5" aria-label="Recording review">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Interview Video Recordings &amp; Recovery Timeline</h2>
          <p className="mt-1 text-sm text-fg-secondary">
            Consent-based screen, camera picture-in-picture, and microphone recordings for authorized HR review. Technical interruptions are never treated as misconduct or used to score candidates.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()} loading={pending}>
          <RefreshCw className="size-3.5" />
          Refresh
        </Button>
      </div>

      {pending && !data && <InterviewOSLoader variant="inline" message="Loading recording segments…" />}
      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          <p>{error}</p>
          <Button className="mt-2" variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      {data && (
        <div className="grid gap-3 rounded-xl border border-subtle bg-overlay/[0.02] p-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-fg-muted">Availability</p>
            <p className="mt-1 text-sm font-semibold">
              {summary.count > 0 ? `${summary.count} Playable Segment${summary.count === 1 ? "" : "s"}` : "No Playable Video"}
            </p>
          </div>
          <div>
            <p className="text-xs text-fg-muted">Total Duration</p>
            <p className="mt-1 text-sm font-semibold">{summary.totalDurationMs > 0 ? `${Math.round(summary.totalDurationMs / 1000)}s` : "Metadata pending"}</p>
          </div>
          <div>
            <p className="text-xs text-fg-muted">Total Size</p>
            <p className="mt-1 text-sm font-semibold">{summary.totalBytes > 0 ? `${(summary.totalBytes / 1048576).toFixed(2)} MB` : "0 MB"}</p>
          </div>
          <div>
            <p className="text-xs text-fg-muted">Integrity Status</p>
            <div className="mt-1">
              {summary.count === 0 ? (
                <Badge tone="neutral">No media</Badge>
              ) : summary.hasPartial ? (
                <Badge tone="warning">Includes partial recovery</Badge>
              ) : (
                <Badge tone="success">Complete verified</Badge>
              )}
            </div>
          </div>
        </div>
      )}

      {playableSegments.length > 0 && (
        <div className="space-y-4 rounded-xl border border-subtle bg-ink-950/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-muted">
                <Film className="size-3.5 text-brand-cyan" />
                Segments ({playableSegments.length})
              </span>
              {playableSegments.map((seg, idx) => {
                const selected = (playback?.id ?? activeSegmentId) === seg.id;
                return (
                  <Button
                    key={seg.id}
                    size="sm"
                    variant={selected ? "primary" : "secondary"}
                    loading={pending && activeSegmentId === seg.id}
                    onClick={() => void play(seg.id)}
                  >
                    Segment {seg.segmentIndex ?? idx + 1}
                    {seg.status === "INTERRUPTED_RECOVERED" && " (Partial)"}
                  </Button>
                );
              })}
            </div>
            {!playback && (
              <Button size="sm" onClick={() => void play(playableSegments[0].id)} loading={pending}>
                <Play className="size-3.5" />
                Load Authorized Player
              </Button>
            )}
          </div>

          {playback && activeSegment && (
            <div className="space-y-3">
              {activeSegment.status === "INTERRUPTED_RECOVERED" && (
                <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <strong>Partial Recovered Segment:</strong> Captured chunks were recovered after{" "}
                    {activeSegment.interruptionReason?.replaceAll("_", " ") ?? "an interruption"}
                    {activeSegment.missingChunks ? ` (${activeSegment.missingChunks} trailing chunk(s) missing)` : ""}.
                  </span>
                </div>
              )}

              <video
                ref={videoRef}
                key={playback.url}
                src={playback.url}
                crossOrigin="anonymous"
                controls
                playsInline
                muted={muted}
                preload="metadata"
                className="aspect-video w-full rounded-xl bg-black"
                aria-label={`Interview recording segment ${activeSegment.segmentIndex ?? 1}`}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={handleVideoEnded}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  setDuration(e.currentTarget.duration);
                  e.currentTarget.playbackRate = speed;
                }}
                onError={() => setError("Playback failed or its short-lived link expired. Click Renew playback access below.")}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-subtle bg-panel/70 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const v = videoRef.current;
                      if (!v) return;
                      if (v.paused) void v.play();
                      else v.pause();
                    }}
                  >
                    {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    {playing ? "Pause" : "Play"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const next = !muted;
                      setMuted(next);
                      if (videoRef.current) videoRef.current.muted = next;
                    }}
                    aria-label={muted ? "Unmute playback" : "Mute playback"}
                  >
                    {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                  </Button>
                  <span className="tabular-nums text-fg-secondary">
                    {formatClock(currentTime)} / {Number.isFinite(duration) && duration > 0 ? formatClock(duration) : "--:--"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-fg-muted">Speed:</span>
                  {SPEEDS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSpeed(r)}
                      className={`rounded px-2 py-0.5 font-mono transition-colors ${speed === r ? "bg-brand text-white" : "bg-overlay/[0.06] text-fg-secondary hover:bg-overlay/10"
                        }`}
                    >
                      {r}x
                    </button>
                  ))}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void videoRef.current?.requestFullscreen?.().catch(() => undefined)}
                    aria-label="Fullscreen player"
                  >
                    <Maximize2 className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="secondary" loading={pending} onClick={() => void play(playback.id)}>
                    Renew playback access
                  </Button>
                </div>
              </div>

              <p className="text-xs text-fg-muted">
                Short-lived authorized stream expires at {new Date(playback.expiresAt).toLocaleTimeString()}. If this interview resumed after a disconnect, playback advances automatically to the next segment. Refer to <strong>Questions &amp; Answers</strong> for confirmed assessment transcripts.
              </p>
            </div>
          )}
        </div>
      )}

      {ordered.length === 0 && !pending && (
        <p className="text-sm text-fg-muted">No recording is available. Confirmed answers remain available in Questions &amp; Answers.</p>
      )}

      <div className="space-y-3">
        {ordered.map((r, idx) => (
          <article key={r.id} className="space-y-2 rounded-xl border border-subtle p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Segment #{r.segmentIndex ?? idx + 1}</span>
                {r.status === "UPLOADED" ? (
                  <Badge tone="success"><CheckCircle2 className="mr-1 inline size-3" />UPLOADED</Badge>
                ) : r.status === "INTERRUPTED_RECOVERED" ? (
                  <Badge tone="warning">INTERRUPTED RECOVERED</Badge>
                ) : (
                  <Badge tone="neutral">{r.status.replaceAll("_", " ")}</Badge>
                )}
                {r.recordingType && <span className="text-xs text-fg-muted">({r.recordingType.replaceAll("_", " ")})</span>}
              </div>
              <span className="text-xs tabular-nums text-fg-secondary">
                {r.durationMs == null ? "Duration unknown" : `${Math.round(r.durationMs / 1000)}s`} ·{" "}
                {r.sizeBytes == null ? "Incomplete" : `${(r.sizeBytes / 1048576).toFixed(2)} MB`}
                {r._count?.segments ? ` · ${r._count.segments} chunks` : ""}
              </span>
            </div>

            <p className="break-words text-xs text-fg-muted">
              Started {new Date(r.startedAt ?? r.createdAt).toLocaleString()}
              {r.endedAt ? ` · Ended ${new Date(r.endedAt).toLocaleString()}` : ""}
              {r.lastUploadAt ? ` · Last upload ${new Date(r.lastUploadAt).toLocaleString()}` : ""}
              {r.cameraStatus ? ` · Camera ${r.cameraStatus.replaceAll("_", " ")}` : ""}
              {r.cameraPermission ? ` (perm: ${r.cameraPermission.replaceAll("_", " ")})` : ""} · Expires {new Date(r.retentionUntil).toLocaleString()} · Shared source: {r.displaySurface} · Policy: {r.policyReference}
            </p>
            {r.interruptionReason && (
              <p className="text-xs text-amber-700 dark:text-amber-200">
                Interruption reason: {r.interruptionReason.replaceAll("_", " ")}
                {r.missingChunks ? ` · Trailing missing chunks: ${r.missingChunks}` : ""}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {PLAYABLE.has(r.status) && r.mediaAvailable === false ? (
                <Badge tone="danger">Media file unavailable on local storage</Badge>
              ) : PLAYABLE.has(r.status) ? (
                <Button size="sm" loading={pending} onClick={() => void play(r.id)}>
                  {playback?.id === r.id ? "Renew playback access" : "Play segment"}
                </Button>
              ) : null}
              {auth.profile?.roles.includes("SUPER_ADMIN") && !["DELETED", "CANCELLED"].includes(r.status) && (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={pending}
                  onClick={async () => {
                    if (!window.confirm("Permanently delete this recording segment and its technical timeline? Confirmed answers remain intact.")) return;
                    setPending(true);
                    if (playback?.id === r.id) setPlayback(undefined);
                    try {
                      await apiRequest(`/recordings/${r.id}`, { method: "DELETE", admin: true });
                      await load();
                    } catch {
                      setError("Deletion could not be verified. Retry or contact storage support.");
                    } finally {
                      setPending(false);
                    }
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Delete recording
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>

      {!!data?.events.length && (
        <>
          <h3 className="font-semibold">Technical session timeline</h3>
          <ol className="max-h-96 space-y-2 overflow-y-auto text-sm">
            {data.events.map((event) => (
              <li key={event.id} className="border-l-2 border-brand/30 pl-3">
                <time>{new Date(event.occurredAt).toLocaleString()}</time> · {event.type.toLowerCase().replaceAll("_", " ")}
                {event.durationMs != null && ` (${Math.round(event.durationMs / 1000)}s)`} · {event.captureState.toLowerCase()}. Candidate device timestamp; may be incomplete after connection loss.
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
