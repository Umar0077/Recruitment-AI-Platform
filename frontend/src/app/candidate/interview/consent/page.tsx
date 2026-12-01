"use client";
import Link from "@/components/navigation/link";
import { useRouter } from "@/components/navigation/provider";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, FileText, Lock, Mic, Monitor, ShieldAlert, ShieldCheck, Users, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { CandidateShell } from "@/components/candidate/shell";
import { Button } from "@/components/ui/button";
import { Checkbox, GlassCard } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogFooter, Notice } from "@/components/ui/overlays";
import { useDemoStore } from "@/lib/demo/store";
import { BRAND } from "@/lib/brand";
import { useCandidateFlow } from "@/lib/data/candidate-flow";
import { useFlowGate } from "@/components/candidate/flow-gate";
import { isApiMode } from "@/lib/config/environment";
import { apiRequest } from "@/lib/api/client";
import { api } from "@/lib/api/endpoints";
import { INTERVIEW_PRIVACY, interviewReviewNotice, interviewStorageNotice } from "@/lib/interview/privacy-copy";
import type { RecordingPolicy } from "@/services/recording/types";

export default function ConsentPage() {
  return (
    <CandidateShell step={1}>
      <Consent />
    </CandidateShell>
  );
}

function Consent() {
  const router = useRouter();
  const f = useCandidateFlow();
  const updateFlow = useDemoStore((s) => s.updateFlow);
  const gate = useFlowGate(f);

  const [policy, setPolicy] = useState<RecordingPolicy | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [declining, setDeclining] = useState(false);
  const [declinedDone, setDeclinedDone] = useState(false);

  // Never pre-checked — every consent item starts explicitly unchecked.
  const [interviewAgreed, setInterviewAgreed] = useState(false);
  const [cameraAgreed, setCameraAgreed] = useState(false);
  const [micAgreed, setMicAgreed] = useState(false);
  const [screenAgreed, setScreenAgreed] = useState(false);
  const [monitoringAgreed, setMonitoringAgreed] = useState(false);
  const [systemAudioAgreed, setSystemAudioAgreed] = useState(false);
  const [policyAttempt, setPolicyAttempt] = useState(0);
  const [policyError, setPolicyError] = useState(false);

  useEffect(() => {
    router.prefetch("/candidate/interview/equipment");
  }, [router]);

  const hasApiSession = isApiMode && !!f.interviewId;

  useEffect(() => {
    if (!hasApiSession || !f.interviewId) return;
    let active = true;
    apiRequest<RecordingPolicy>("/recordings/policy")
      .then((res) => {
        if (active) { setPolicy(res.data); setPolicyError(false); }
      })
      .catch(() => {
        if (active) { setPolicy(null); setPolicyError(true); }
      });
    return () => {
      active = false;
    };
  }, [hasApiSession, f.interviewId, policyAttempt]);

  if (gate) return gate;

  const recordingAvailable = !!policy?.available;
  const cameraRequired = !hasApiSession ? false : (policy?.cameraEnabled ?? true);
  const requiredConsentChecked = hasApiSession
    ? !!policy && policy.available && interviewAgreed && micAgreed && (!recordingAvailable || (screenAgreed && (!cameraRequired || cameraAgreed)))
    : interviewAgreed;

  const handleContinue = async () => {
    if (!requiredConsentChecked || submitting) return;
    if (!isApiMode) {
      updateFlow({ consent: true, stage: f.stage === "active" || f.stage === "interrupted" ? f.stage : "equipment" });
      toast.success("Consent saved for this demo session.");
      router.push("/candidate/interview/equipment");
      return;
    }
    if (!f.interviewId) {
      f.update({ consent: true });
      toast.success("Consent confirmed for this interview.");
      router.push("/candidate/interview/equipment");
      return;
    }
    setSubmitting(true);
    try {
      const saved = await api.interviews.recordConsent(f.interviewId, {
        interviewConsent: interviewAgreed,
        cameraConsent: cameraAgreed,
        microphoneConsent: micAgreed,
        screenConsent: screenAgreed,
        monitoringConsent: monitoringAgreed,
        systemAudioConsent: systemAudioAgreed,
        policyReference: policy?.policyReference || "BALITECH-INT-REC-V2",
        consentVersion: policy?.consentVersion || "v2-recording-2026-11",
      });
      const verified = await api.interviews.getConsent(f.interviewId);
      if (!verified || verified.id !== saved.id || verified.withdrawnAt || verified.alternativeRequestedAt) throw new Error("Consent could not be verified. Please review and retry.");
      try { sessionStorage.removeItem(`ios_consent_${f.interviewId}`); } catch { /* browser storage is not authoritative */ }
      window.dispatchEvent(new Event("interview-consent-changed"));
      f.update({ consent: true });
      toast.success("Consent preferences recorded for this interview.");
      router.push("/candidate/interview/equipment");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record consent. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (declining) return;
    setDeclining(true);
    try {
      if (hasApiSession && f.interviewId) {
        await api.interviews.withdrawConsent(f.interviewId, {
          reason: declineReason.trim() || "candidate_declined_recording",
          requestAlternative: true,
        });
        window.dispatchEvent(new Event("interview-consent-changed"));
        f.update({ consent: false });
      }
      setDeclineOpen(false);
      setDeclinedDone(true);
      toast.info("Your request for an alternative assessment has been recorded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record alternative request.");
    } finally {
      setDeclining(false);
    }
  };

  if (declinedDone) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <GlassCard className="p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-6 shrink-0 text-brand-cyan" aria-hidden />
            <div>
              <h1 className="font-display text-2xl font-bold">Alternative Assessment Requested</h1>
              <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                No camera, microphone, or screen recording was started. Your preference has been logged for our recruitment team, and your application remains open.
              </p>
              <p className="mt-3 text-xs text-fg-muted">
                You may return later to resume and grant consent before your deadline, or reach out to{" "}
                <a className="underline text-brand-cyan" href={`mailto:${policy?.supportEmail || BRAND.supportEmail}`}>
                  {policy?.supportEmail || BRAND.supportEmail}
                </a>{" "}
                for an accessible alternative format.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/candidate/status">View Application Status</Link>
                </Button>
                <Button variant="secondary" onClick={() => setDeclinedDone(false)}>
                  Review Consent Again
                </Button>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">Interview consent</p>
      <h1 className="mt-3 text-[28px] font-bold sm:text-[36px]">Before You Begin</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-fg-muted">
        Please read how your interview text is captured, saved and reviewed. Consent here is separate from browser permissions for the microphone, camera, or shared screen, requested when you enable those features.
      </p>

      <GlassCard className="mt-8 divide-y divide-[rgba(148,163,184,0.12)]">
        {[
          { icon: Eye, title: "What is saved", body: INTERVIEW_PRIVACY.text },
          { icon: FileText, title: isApiMode ? "Application storage" : "Demo browser storage", body: interviewStorageNotice(isApiMode) },
          { icon: Users, title: "Review and assessment", body: interviewReviewNotice(isApiMode) },
          { icon: Lock, title: "Optional camera preview", body: INTERVIEW_PRIVACY.camera },
          { icon: Mic, title: "Microphone and speech recognition", body: hasApiSession ? INTERVIEW_PRIVACY.speechDeepgram : INTERVIEW_PRIVACY.speech },
          { icon: Volume2, title: "Spoken questions", body: INTERVIEW_PRIVACY.voice },
          { icon: Mic, title: "Optional equipment test clip", body: INTERVIEW_PRIVACY.equipment },
          ...(hasApiSession
            ? [
                {
                  icon: Monitor,
                  title: "Voluntary screen & camera recording (6-second backup chunks)",
                  body: policy?.available
                    ? `With your explicit permission below, InterviewOS records your chosen screen/window/tab, camera preview, and microphone in ~${Math.round((policy.chunkIntervalMs ?? 6000) / 1000)}-second segments for authorized HR playback (retained ${policy.retentionDays} days under ${policy.policyReference}). Facial expressions are never analyzed for hiring decisions.`
                    : "Recording activates only if you choose to enable it and grant browser permissions before starting.",
                },
              ]
            : []),
        ].map((x) => (
          <div key={x.title} className="flex gap-4 p-5 sm:p-6">
            <x.icon className="mt-0.5 size-5 shrink-0 text-brand-cyan" aria-hidden />
            <div>
              <h2 className="font-display text-[15px] font-semibold">{x.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-fg-muted">{x.body}</p>
            </div>
          </div>
        ))}
      </GlassCard>

      <p className="mt-4 text-sm text-fg-muted">
        Read the full <a className="text-brand-cyan underline-offset-4 hover:underline" href={BRAND.privacyNoticeUrl}>Privacy Notice</a>.
      </p>

      <div className="mt-8 space-y-3" role="group" aria-label="Consent selections">
        <label htmlFor="consent" className="flex cursor-pointer items-start gap-4 rounded-2xl border border-glow/40 bg-brand/[0.06] p-5 transition-colors hover:bg-brand/[0.09]">
          <Checkbox id="consent" checked={interviewAgreed} onCheckedChange={(v) => setInterviewAgreed(v === true)} className="mt-0.5" aria-describedby="consent-desc" />
          <span id="consent-desc" className="text-[15px] leading-relaxed text-fg">
            {isApiMode
              ? "I have read the information above and consent to my interview text, transcript versions and response times being saved and reviewed for this application."
              : "I have read the information above and agree to fictional interview text, transcript versions and response times being saved in this browser for the demo."}
          </span>
        </label>

        {hasApiSession && (
          <>
            <label htmlFor="consent-mic" className="flex cursor-pointer items-start gap-4 rounded-2xl border border-subtle bg-overlay/[0.02] p-4 transition-colors hover:bg-overlay/[0.04]">
              <Checkbox id="consent-mic" checked={micAgreed} onCheckedChange={(v) => setMicAgreed(v === true)} className="mt-0.5" />
              <span className="text-sm leading-relaxed text-fg">
                <strong>Required — Microphone &amp; audio recording:</strong>{" "}
                I consent to capturing my microphone audio for live speech-to-text transcription and interview audio recording.
              </span>
            </label>

            {cameraRequired && (
              <label htmlFor="consent-camera" className="flex cursor-pointer items-start gap-4 rounded-2xl border border-subtle bg-overlay/[0.02] p-4 transition-colors hover:bg-overlay/[0.04]">
                <Checkbox id="consent-camera" checked={cameraAgreed} onCheckedChange={(v) => setCameraAgreed(v === true)} className="mt-0.5" />
                <span className="text-sm leading-relaxed text-fg">
                  <strong>{recordingAvailable ? "Required" : "Optional"} — Camera preview &amp; recording:</strong>{" "}
                  I consent to my webcam preview remaining visible during the interview and included in the recorded session video.
                </span>
              </label>
            )}

            <label htmlFor="consent-screen" className="flex cursor-pointer items-start gap-4 rounded-2xl border border-subtle bg-overlay/[0.02] p-4 transition-colors hover:bg-overlay/[0.04]">
              <Checkbox id="consent-screen" checked={screenAgreed} onCheckedChange={(v) => setScreenAgreed(v === true)} className="mt-0.5" />
              <span className="text-sm leading-relaxed text-fg">
                <strong>{recordingAvailable ? "Required" : "Optional"} — Screen sharing recording &amp; 6s backup chunks:</strong>{" "}
                I consent to recording the screen, window, or browser tab I explicitly select, uploaded securely in small segments for authorized HR playback.
              </span>
            </label>

            {policy?.monitoringEnabled && (
              <label htmlFor="consent-monitoring" className="flex cursor-pointer items-start gap-4 rounded-2xl border border-subtle bg-overlay/[0.02] p-4 transition-colors hover:bg-overlay/[0.04]">
                <Checkbox id="consent-monitoring" checked={monitoringAgreed} onCheckedChange={(v) => setMonitoringAgreed(v === true)} className="mt-0.5" />
                <span className="text-sm leading-relaxed text-fg">
                  <strong>Optional — Session continuity events:</strong>{" "}
                  Record timestamps when fullscreen exits, tab visibility changes, or devices disconnect to explain broken segments (never treated as misconduct).
                </span>
              </label>
            )}
            <label htmlFor="consent-system-audio" className="flex cursor-pointer items-start gap-4 rounded-2xl border border-subtle p-4">
              <Checkbox id="consent-system-audio" checked={systemAudioAgreed} onCheckedChange={v => setSystemAudioAgreed(v === true)} />
              <span className="text-sm">Optional — Include audio from the shared source if my browser offers it.</span>
            </label>
          </>
        )}
      </div>

      {policyError && <p role="alert">The recording policy could not be loaded. <Button variant="secondary" onClick={() => setPolicyAttempt(n => n + 1)}>Retry policy</Button></p>}

      <Notice className="mt-4" title="Need a different way to answer?">
        You can type your answers, leave fullscreen at any time, or request an alternative assessment without recording.
      </Notice>

      <div className="mt-10 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" asChild>
            <Link href="/candidate/interview/instructions" prefetch={true}><ArrowLeft />Back</Link>
          </Button>
          {hasApiSession && (
            <Button variant="secondary" onClick={() => setDeclineOpen(true)}>
              Decline / Request Alternative
            </Button>
          )}
        </div>
        <Button size="lg" disabled={!requiredConsentChecked} loading={submitting} onClick={() => void handleContinue()}>
          <ShieldCheck />
          Agree and Continue
          <ArrowRight />
        </Button>
      </div>
      {!requiredConsentChecked && <p className="mt-3 text-right text-xs text-fg-muted">Tick the required consent box(es) to continue.</p>}

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent
          title="Decline recording & request alternative?"
          description="Recording will not start. We can log your request for an accessible alternative interview with recruitment."
          size="sm"
        >
          <label htmlFor="decline-reason" className="block text-xs font-medium text-fg-secondary">
            Optional note or accessibility preference
          </label>
          <textarea
            id="decline-reason"
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            rows={3}
            maxLength={300}
            placeholder="e.g., Prefer audio-only or accommodation request"
            className="mt-1.5 w-full rounded-xl border border-subtle bg-ink-950/60 p-3 text-sm text-fg placeholder:text-fg-disabled focus:outline-none focus:ring-2 focus:ring-brand/50"
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeclineOpen(false)}>Back</Button>
            <Button variant="danger" loading={declining} onClick={() => void handleDecline()}>
              Submit Request &amp; Exit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
