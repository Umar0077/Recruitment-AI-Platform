# InterviewOS live interview and staff account verification

Date: 1 December 2026, Pakistan Time (UTC+5).

**Final outcome:** implementation and verification completed. Normal and recovery four-question browser interviews passed, genuine Deepgram transcription and PostgreSQL persistence were verified, all recovered recordings played for HR, staff creation/login/permissions and mobile layouts passed, and both production builds completed. Automated checks: **541 passed, 8 intentionally skipped** across the reported suites. The exact cause of the original historical incident remains unproven; physical microphone/camera and audible TTS were not certified by the synthetic-device tests.

## Scope and preservation

This continues the existing implementation. No database reset, seed, real-user deletion, existing credential change, GitHub push, or deployment was performed in this work. Candidate browser tests used fictional accounts in `interviewos_test`, Firebase Auth Emulator on 9199, frontend 3100 and API 4100. The real application remains on frontend 3000, API 4000 and PostgreSQL 5432. Existing Super Admin credentials were not changed. Password changes in tests affected newly created disposable staff only.

Previous completed work is documented in [recording and NVIDIA assessment report](completion-report-2026-12-01.md) and [consent and permanent deletion report](consent-and-deletion-completion-2026-12-01.md). Those changes were preserved.

## Incident investigation

The supplied incident window was 19:00–20:30 PKT, or 14:00–15:30 UTC, on localhost:3000. The configured API base was the absolute `http://localhost:4000/api/v1`; an incorrect relative WebSocket origin was not demonstrated for this environment. Deepgram was enabled with a configured credential and Nova-3/en-US. No credential values were printed or changed.

The real recording `92f56d59-4568-4226-81d7-67a7482c58cd` began at 19:52:09 PKT and had its last recorded upload at 19:52:35. It still had RECORDING status with no end timestamp or saved interruption reason when inspected. This establishes an abandoned segment in the supplied window, but does not prove which process or network event caused it.

A separate, observed Nest watcher failure at 20:43:29 reported `Cannot find module ...backend/dist/main`. Build and watch were sharing an output directory that builds delete. Development compilation now writes to `backend/dist-dev`; production builds retain `backend/dist`.

During verification PostgreSQL also terminated at 20:46:44 and 20:54:43 with Windows exception `0xC000013A`. The API returned Prisma P1001 errors for consent, answer saves, recording uploads and heartbeats. Those timestamps are outside the original supplied window. The existing cluster was restarted without initialization/reset, then kept running in a persistent foreground process. At 21:13, frontend 3000 and both APIs returned HTTP 200; PostgreSQL had remained up since 20:55:35.

The historical frontend requests and Deepgram close metadata from the original incident were not retained sufficiently to prove a single original cause. Later reproduced failures are distinguished from historical evidence here.

## Changes in this continuation

- Isolated Nest development build output to prevent build/watch deletion collisions.
- Classified database connection/pool outages as HTTP 503 `DATABASE_UNAVAILABLE`, with a safe actionable message and no SQL or credential details.
- Preserved the immediate speech startup error through a ref so React state timing cannot replace it with a generic error.
- Added optional explicit `NEXT_PUBLIC_STT_WS_ORIGIN` for deployments whose WebSocket origin differs from their REST origin. Existing absolute localhost configuration remains valid.
- Added safe upstream-close logging with interview ID, question code, numeric close code and finalization state. No audio, transcript, ticket, raw provider reason or credential-bearing URL is logged.
- After a network/5xx answer-save failure, read the authoritative interview and reconcile the exact question, answer text and source before advancing. A conflicting saved answer is not overwritten.
- Added opt-in draft recovery in sessionStorage, keyed by interview and question, with a 30-minute validity period, explicit restoration and confirmation, clearing after confirmation or sign-out. No draft is represented as a server save.
- Retained consent checks, recording leases, separate interrupted segments, partial media preservation and explicit capture restart.

Deepgram's documented streaming protocol uses binary audio and explicit Finalize/CloseStream controls; the existing gateway keeps those controls and periodic KeepAlive messages. References: [streaming API](https://developers.deepgram.com/reference/speech-to-text/listen-streaming), [KeepAlive](https://developers.deepgram.com/docs/audio-keep-alive).

## Genuine transcription, four answers and PostgreSQL

The normal browser run submitted session `ac958d18-9837-40fb-8fb7-0be3838ebb3c`.

| Check | Observed result |
|---|---|
| Authenticated speech ticket and WebSocket | Genuine Deepgram transcript returned through NestJS |
| Question 1 | SPEECH_TO_TEXT, 166 characters, confirmed |
| Questions 2–4 | TYPED_FALLBACK, 101 / 119 / 130 characters, confirmed |
| Answer identity | Exactly four distinct session-question IDs; question text and question-set version match persisted snapshots |
| Interview | SUBMITTED in PostgreSQL; candidate reached completion screen |
| Automatic assessment handoff | Durable version-1 PENDING report `3bfa6b2e-99ec-4119-889f-13e6dd0af5a5` |
| Recording | `01149d22-1656-4a80-bec2-0a011866aa7d`, UPLOADED, 13 persisted parts |
| HR playback | 1280×720 decoded video; playback time advanced; no video error |
| Refresh | Saved recording visible after three HR refreshes |
| Hydration | No warnings captured in successful candidate and HR runs |

The browser used native MediaRecorder, screen capture, audio processing, HTTP and WebSocket paths with synthetic camera/microphone input. Deepgram was a real provider call transcribing fictional synthesized speech. This does not certify the user's physical microphone, camera, screen-picker interaction or audible TTS playback. The isolated test's assessment worker was disabled to avoid unnecessary external evaluation; the durable handoff was verified, not a new completed LLM assessment for the fictional interview.

The genuine speech answer also has persisted confirmed and provisional transcript variants (166 / 166 / 167 characters), so the original speech text and formatted variant were retained alongside the confirmed answer.

Artifacts: `tmp/live-deepgram-probe.json`, `tmp/live-voice-browser-results.json`, `tmp/live-voice-persistence.json`, `tmp/recording-playback-results.json`.

## Recovery checks

Browser fault injection is limited to the disposable test page. It does not stop the real API or change provider credentials.

Verified during recovery runs: a server-committed answer with a dropped response is reconciled; provider unavailability exposes the actual message and permits typed fallback; a rejected save preserves the complete answer for Retry Saving; refreshing preserves opted-in question-3 draft and the first two confirmed answers; the 45-second live recording lease rejects premature recovery; explicit recovery after expiry preserves the old segment; stopping the display track preserves the interrupted media and leaves the interview at question 4.

The final recovery run completed successfully: session `8f252fc3-c7e4-4215-b943-70ab2ce56db6` is SUBMITTED with exactly four distinct confirmed answers and matching question/version snapshots. Report `a5060f95-25fc-4f9a-a10c-7407610c37aa` is durably PENDING. Two partial recordings are INTERRUPTED_RECOVERED (4 and 15 parts), and the final resumed segment is UPLOADED (1 part). The browser recorded no hydration warnings. Only three successful answer responses appear in the browser trace because the first response was deliberately dropped after the server committed it; PostgreSQL confirms all four answers without duplication.

Artifacts: `tmp/live-recovery-browser-results.json`, `tmp/live-recovery-persistence.json`. Script: `scripts/verify-live-recovery-browser.cjs`. Earlier attempts were interrupted by local database/process failures or incorrect test selectors; the successful run includes all fault scenarios and final submission.

HR playback of **all three** recovery segments passed with 1280-pixel decoded width, advancing playback and no media error. All segments remained visible after three refreshes; no hydration warnings were recorded. Evidence: `tmp/recovery-playback-results.json`.

## Staff accounts and passwords

Both User Management and Accounts use the single `CreateStaffAccountModal`. Its roles are Recruiter, HR Manager and Reviewer. Candidate, Super Admin, candidate tracks and Firebase provisioning controls are absent from staff creation. Candidate registration remains separate.

New/changed local staff passwords share one policy file between frontend and backend: 8–128 characters, uppercase, lowercase, digit and special character. Login continues to verify existing credentials without reapplying composition rules. A reusable password input supplies independent accessible show/hide buttons and retains focus and values across toggles. The modal checks confirmation, blocks duplicate submissions, preserves values on server error, refreshes data and announces success.

Actual Chrome/API/PostgreSQL staff verification passed:

- Recruiter created from User Management and displayed in the list; HR Manager created through the same protected endpoint.
- Argon2id hash persisted; local staff identity created without Firebase candidate provisioning; response contained no hash.
- Duplicate email: 409. Candidate/Super Admin role creation: 400. Short password: 422.
- New recruiter logged in, completed its mandatory temporary-password change, and logged in again.
- Recruiter role confirmed; listing/creating privileged staff accounts rejected with 403.
- Existing account credentials and the real Super Admin were not modified.

Both User Management and Accounts also passed an actual 390-pixel-wide Chrome check: the same modal opened, fit within the viewport and showed/hid the password correctly. Artifacts: `tmp/staff-browser-results.json`, `tmp/staff-layout-results.json`, `tmp/staff-team-mobile.png`, `tmp/staff-settings-accounts-mobile.png`. Repeatable scripts: `scripts/verify-staff-browser.cjs`, `scripts/verify-staff-layout.cjs`.

## Previous NVIDIA and deletion work

Read-only recheck confirmed report `22ec1377-dcf0-4dd3-9ce8-17997d473292`, version 2, remains COMPLETED / HUMAN_REVIEW_REQUIRED, provider OpenRouter, model `nvidia/nemotron-3.5-super-vl:free`, `isSample=false`, four question findings, overall analysis and four request records. No new LLM call was made in this continuation. Published-baseline rubrics and automatic processing remain in place. HUMAN_REVIEW_REQUIRED describes review of generated findings, not pre-assessment approval.

The prior permanent deletion workflow, consent renewal, private recording playback proxy, database migration and encrypted backups remain as documented in the linked prior report. No real-user deletion was requested or manually executed by this continuation.

## Regression results

- Backend authentication: 121 passed; new database outage mapping: 4 passed.
- Backend recording: 67 passed.
- Backend assessment: 69 passed.
- Backend Deepgram gateway/tickets: 4 passed using a database-free configuration.
- Initial full frontend run: 270 passed, 8 skipped, two timeout failures under concurrent load. Both timed-out tests subsequently passed with one worker; the new modal tests passed and the 14 voice-interview tests passed after correcting the test's embedded/session variant.
- Final full frontend run: **276 passed, 8 intentionally skipped; 47 test files passed and one opt-in file skipped. No failures.** The resource-constrained run took 1,524 seconds, mostly environment startup rather than test execution (74 seconds).
- Frontend lint passed after the final changes. Backend lint passed, including a targeted rerun of the final HTTP and speech diagnostic changes. Backend production build passed. `git diff --check` passed (only ordinary Windows line-ending notices).

## Final local service state

At 21:38 PKT, the real frontend on 3000 and API on 4000 both returned HTTP 200; PostgreSQL on 5432 had remained running since 20:55:35. The isolated test frontend/API and Firebase emulator were stopped after verification to release resources. No production deployment was performed.

The production frontend build initially encountered a Windows EPERM creating generated type files. A retry with the required filesystem access **passed**, including compilation, lint/type validation, generation of all 40 static pages, optimization and build traces. Its output is separate from the running development frontend. Both frontend and backend builds passed; nothing was deployed.

No test result is treated as proof that the historical incident's exact cause has been established.
