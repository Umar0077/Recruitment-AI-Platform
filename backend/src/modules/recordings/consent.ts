import type { InterviewConsent } from "@prisma/client";
import { AppError } from "../../common/errors";
import { HttpStatus } from "@nestjs/common";
export const RECORDING_CONSENT_VERSION = "v2-recording-2026-11";
export function requireRecordingConsent(consent: InterviewConsent | null, sessionId: string, candidateId: string, policyReference: string, cameraRequired: boolean, requestedId?: string) {
  if (!consent || consent.sessionId !== sessionId || consent.candidateId !== candidateId || consent.withdrawnAt || consent.alternativeRequestedAt || !consent.screenGranted || !consent.microphoneGranted || (cameraRequired && !consent.cameraGranted) || consent.policyReference !== policyReference || consent.consentVersion !== RECORDING_CONSENT_VERSION || (requestedId !== undefined && consent.id !== requestedId)) {
    throw new AppError("RECORDING_CONSENT_REQUIRED", "Review recording consent again before starting capture. Your confirmed answers are preserved.", HttpStatus.CONFLICT);
  }
  return consent;
}
