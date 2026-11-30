# InterviewOS — Mandatory Interview Recording & Consent Enforcement

## Root Cause Addressed
`frontend/src/components/interview/recording-session.tsx` previously rendered a `"Continue without recording"` button inside the preflight recording gate, allowing candidates to bypass camera/microphone/screen recording and enter `VoiceInterview` unrecorded.

## Implemented Fixes
1. **Frontend Bypass Removal (`frontend/src/components/interview/recording-session.tsx`):**
   - Removed `"Continue without recording"` and unrecorded bypass copy from the standard recorded interview preflight.
   - Preserved explicit candidate rights: if recording policy is unavailable, fails readiness checks, or is declined, candidates see `"Retry readiness"`, `"Request Alternative Assessment"` (`POST /interviews/:id/consent/withdraw` with `requestAlternative: true`), and `"Exit to Status"` (`/candidate/status`).
2. **Backend Recording Consent Guard (`backend/src/modules/interviews/interviews.service.ts`):**
   - `InterviewsService.start()` blocks starting a session (`409 ALTERNATIVE_ASSESSMENT_REQUESTED`) when consent was withdrawn or an alternative assessment was requested.
   - When `RECORDING_ENABLED` and `RECORDING_UPLOAD_ENABLED` are active and consent records exist, `start()` enforces non-withdrawn microphone, screen, and (when enabled) camera consent grants (`422 RECORDING_CONSENT_REQUIRED`).
3. **Consent Flow & Tests (`frontend/tests/recording/consent.test.jsx`, `backend/test/unit/deleted-visibility-and-recording.spec.ts`):**
   - Updated frontend recording consent tests to verify `"Continue without recording"` is absent and alternative assessment / safe exit paths remain available.
   - Added backend unit test verifying `InterviewsService.start()` rejects withdrawn/alternative consent states.
