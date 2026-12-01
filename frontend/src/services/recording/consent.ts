import type { InterviewConsentRecord } from "@/lib/api/types";
import type { RecordingPolicy } from "./types";
export function validRecordingConsent(consent: InterviewConsentRecord | null | undefined, policy: RecordingPolicy): consent is InterviewConsentRecord {
  return !!consent?.id && !consent.withdrawnAt && !consent.alternativeRequestedAt && consent.policyReference === policy.policyReference && consent.consentVersion === (policy.consentVersion ?? "v2-recording-2026-11") && consent.screenGranted && consent.microphoneGranted && (!policy.cameraEnabled || consent.cameraGranted);
}
