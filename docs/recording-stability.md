# Recording stability verification — 2026-12-01

## Changes and causes

Recording initialization previously trusted a cached consent identifier and could race consent persistence/startup. The client now reads authoritative server consent immediately before creating a recording. The server checks the latest consent, session/candidate association, withdrawal, required grants and current policy/version under the session lock. Consent creation timestamps are monotonically ordered. Candidate flow waits for server consent before starting/resuming.

Capture failures release acquired tracks before exposing retry. Retry preserves captured media. New tabs cannot automatically interrupt a recording with a live lease; ten-second heartbeats and a 45-second stale lease distinguish abandoned sessions. Withdrawal prevents new uploads/capture; already captured media may finalize. Recovery retains interrupted segments, rather than deleting media. Diagnostics expose controlled error code, HTTP status and request ID, never credentials.

Production builds use `.next-production` separately from live `.next` and test `.next-recording-lab`. A page-export build failure was fixed by moving the password validator into `src/lib/auth/admin-password.ts` without changing its policy. Compiled-file test imports were replaced with typed source imports.

## Evidence

- Backend recording tests: 66/66 passed. Authentication/security: 120/120 passed.
- Rollback-only PostgreSQL persistence test passed: consent, ownership, idempotency, parts, event deduplication, completion, unchanged answers, playback authorization and cleanup of its own fictional fixtures.
- Frontend production build passed; backend typecheck/lint passed.
- Real Chrome with synthetic microphone/camera and automatic screen selection exercised native display capture, composition, MediaRecorder, HTTP part uploads, cancellation and retry, four typed answers, submission, finalization and HR playback.
- Test session `970ada16-12ff-4898-bf4f-14a351ce8fe9`: SUBMITTED with four confirmed answers. Segment 1 `cbb5f1a9-b1e1-4227-b58e-d8a327217e75`: INTERRUPTED_RECOVERED, 1,478,249 bytes. Segment 2 `9e0cd3b3-9ff0-4dea-9609-f6f382da8e0c`: UPLOADED, 5,614,917 bytes. Both reference consent owned by the same candidate/session.
- HR Chrome decoded segment 2 at 1280×720, readyState 4, advancing currentTime and no video error; three hard refreshes retained both segments.
- Candidate browser run had zero hydration warnings. One initial HR run produced an attribute mismatch warning; two repeat runs, including three hard refreshes, produced none. The original intermittent hydration cause is not proven resolved. No warning suppression or arbitrary ID replacement was added.
- Physical camera/microphone, a human-operated screen picker, and live spoken Deepgram transcription were not verified. Speech regression coverage uses test doubles; browser submission used the supported typed-answer flow.

## Data preservation and environment

No development database reset, credential replacement, Git push or deployment. The test database alone needed its existing additive voice-settings migration, applied after a consistent 38-table backup at `database/backups/test-before-recording-1796066393711.json`. Existing interviews and recordings were preserved. The browser fixture is fictional and isolated to TEST_DATABASE_URL; its credentials are in ignored runtime files. Generated inactive preview/build output was removed after low disk space prevented verification; no media or database backups were removed.

## Commands

Normal development: `npm run start:dev --workspace backend` and `npm run dev --workspace frontend` (separate terminals). Production validation: `npm run build --workspace backend` and `npm run build --workspace frontend`; no deployment implied.

Verification helpers (existing test services required): `node scripts/verify-recording-playback.cjs`, `node scripts/verify-recording-persistence.cjs`. `scripts/verify-recording-browser.cjs` submits a new fictional fixture and should not be rerun against the already-submitted fixture. `scripts/recording-verification-server.cjs` provides isolated emulator/backend/frontend launch modes. Default backend test setup is destructive; use `test:recordings`, `test:recordings:db`, `test:auth` and isolated assessment Jest config.

Final full frontend regression: 268 passed, 8 Firebase-emulator tests skipped. See completion-report-2026-12-01.md for the combined recording and assessment report.
