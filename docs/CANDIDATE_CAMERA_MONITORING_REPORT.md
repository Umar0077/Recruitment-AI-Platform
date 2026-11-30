# InterviewOS — Candidate Camera, Recording & Admin Monitoring Integration Report

## 1. Exact Changes Implemented

### Candidate Camera Lifecycle & Continuity
- **`frontend/src/components/interview/parts.tsx` (`CameraPreview`)**:
  - Guarded `<video ref.current.srcObject>` assignment (`if (ref.current.srcObject !== next)`) to eliminate re-attachment flicker across question transitions.
  - Added explicit `camState` visual messaging for `disconnected` (`"Camera disconnected"`) and `permission_revoked` (`"Camera permission revoked"`).
- **`frontend/src/components/interview/voice-interview.tsx`**:
  - Added live `PermissionStatus.onchange` and `MediaStreamTrack` `"ended"` listeners on standalone preview streams when `variant === "session" && !practice`.
  - Surfaced non-biometric camera health pills (`Cam: Connected / Disconnected / Permission revoked / Off`, `Mic: Live / Standby`, `REC Seg #N · N chunks`), explicit permission-revocation / disconnect guidance, last successful upload timestamp display, and clean track release on interview completion (`interview_complete`) and unmount.
  - Preserved a single continuous `MediaStream` track across all question transitions without restarting the camera between questions.

### Non-Biometric Technical Camera & Upload Health Monitoring
- **`database/prisma/schema.prisma` & `database/prisma/migrations/20261125220000_camera_health_monitoring/migration.sql`**:
  - Additive, non-destructive migration adding 3 nullable technical columns to `interview_recordings`: `camera_status` (`TEXT`), `camera_permission` (`TEXT`), and `last_upload_at` (`TIMESTAMPTZ(3)`).
  - Pre-migration snapshot saved to `tmp/db-backup-before-camera-repair.json`.
  - No facial-expression classifications, emotion timelines, or psychological scores are stored anywhere.
- **`backend/src/modules/recordings/recordings.dto.ts` & `recordings.service.ts`**:
  - Added technical allowlisted event types (`CAMERA_CONNECTED`, `CAMERA_PERMISSION_GRANTED`, `CAMERA_PERMISSION_DENIED`, `CAMERA_PERMISSION_REVOKED`, `CAMERA_PREVIEW_ACTIVE`, `CAMERA_PREVIEW_UNAVAILABLE`, `UPLOAD_CHUNK_CONFIRMED`, `CONNECTION_OFFLINE`, `CONNECTION_RESTORED`).
  - Allowed technical health events (`TECHNICAL_EVENT_TYPES`) to persist to `interview_session_events` regardless of optional behavioral focus-monitoring consent, while keeping `TAB_HIDDEN`, `TAB_VISIBLE`, `FOCUS_LOST`, `FOCUS_RESTORED`, `FULLSCREEN_ENTERED`, and `FULLSCREEN_EXITED` strictly gated by `monitoringConsent`.
  - Updated `begin()`, `uploadLocalPart()`, `complete()`, and `event()` to persist `cameraStatus`, `cameraPermission`, and `lastUploadAt` on `interview_recordings` and expose them via `GET /api/v1/recordings`.
- **`frontend/src/services/recording/types.ts`, `upload.ts`, `controller.ts`, & `recording-session.tsx`**:
  - Added `cameraConnected`, `cameraPermission`, `previewAvailable`, `connectionOnline`, and `lastUploadedAt` to `RecordingSnapshot` / `RecordingUpload`.
  - Added `PermissionStatus.onchange`, `window` `online`/`offline`, and `track.ended` health tracking in `RecordingController`, distinguishing browser camera permission revocation (`CAMERA_PERMISSION_REVOKED`) from hardware disconnection (`CAMERA_INTERRUPTED`).
  - Pre-synced `RecordingSession` consent checkboxes when a non-withdrawn `InterviewConsent` row (`latestConsent`) is already persisted from `/candidate/interview/consent` while still requiring explicit browser click activation for `getDisplayMedia` / `getUserMedia`.

### Admin Monitoring, Recording Details & Isolation of V5 Model
- **`frontend/src/components/api/admin/interview-review.tsx` & `recording-review.tsx`**:
  - Upgraded `/admin/interviews/[id]` (`Interview Summary` and `Recording` tabs) to display candidate metadata, status, answered count, start/completion timestamps, segment availability/count/duration, upload status, interrupted indicators, and a dedicated **Technical Camera & Capture Health (Non-Biometric)** panel (camera connection, camera permission state, last successful upload timestamp, device/network drop counts).
  - Kept the Facial Expression V5 FastAPI service (`services/facial-expression-v5`) completely isolated in `/admin/model-lab` and disconnected from candidate interviews and hiring decisions.

---

## 2. Verification Summary

### Automated Checks (Post-Final Edit)
| Suite | Command | Outcome |
|---|---|---|
| Database Verify | `npm --prefix database run verify` | Passed — 9 migrations applied, baseline preserved (`candidates: 1`, `applications: 1`, `interviews: 1`, `answers: 0`, `admins: 2`, `users: 3`) |
| Backend Lint & Build | `npm --prefix backend run lint && npm --prefix backend run build` | Passed (`0` errors) |
| Backend Recordings Tests | `npm --prefix backend run test:recordings` | Passed — **4 suites, 53 tests passed** (incl. camera health event & `lastUploadAt` coverage) |
| Backend Auth Tests | `npm --prefix backend run test:auth` | Passed — **7 suites, 113 tests passed** |
| Frontend Typecheck & ESLint | `npm --prefix frontend run typecheck && npm --prefix frontend run lint` | Passed (`0` errors, `0` warnings) |
| Frontend Unit & UI Tests | `npm --prefix frontend test` | Passed — **42 passed, 1 skipped** (`firebase-emulator.test.js`); **261 passed, 8 skipped** (`269` total, incl. updated `controller.test.js`) |
| Frontend Production Build | `npm --prefix frontend run build` | Passed — Next.js 15 compiled **40/40** routes cleanly |

### Physical Google Chrome + Live Stack E2E Verification (`verify-browser-camera-e2e.mjs`)
Executed in real headless Google Chrome (`chrome.exe --headless=new --use-fake-device-for-media-stream --use-fake-ui-for-media-stream --auto-select-desktop-capture-source="Entire screen"`) against live `backend/dist/main.js` (`localhost:4000`), `next start` (`localhost:3000`), PostgreSQL (`127.0.0.1:5432`), Firebase Authentication, and local private storage using disposable `@example.test` accounts:
1. **Candidate Firebase Login**: Signed in via `/candidate/login`, redirected to `/candidate/interview`.
2. **Granular Recording Consent**: Verified all checkboxes start unchecked; checked required interview, mic, camera, screen + monitoring consents and verified persisted `InterviewConsent` in PostgreSQL.
3. **Equipment Camera Check**: Clicked `Test camera` and verified live `MediaStream` video track on `<video>`.
4. **Screen Share + Camera Recording Initialization**: Completed consented screen share + camera/mic capture, verified live `<canvas>` composition and `<CameraPreview>` `<video>` inside `VoiceInterview`.
5. **Camera Continuity & Chunk Upload**: Confirmed Question 1 in PostgreSQL, waited for real chunk flush (`lastUploadAt` populated in `interview_recordings`), advanced to Question 2, and asserted identical camera video track ID (`q2TrackId === q1TrackId`) across question transition.
6. **Crash / Disconnect Recovery & Resumption**: Simulated mid-interview disconnect/crash recovery via `/candidate/interview/resume`; verified Segment 1 recovered as `INTERRUPTED_RECOVERED` while Q1 answer remained preserved, resumed with Segment 2, completed interview (`SUBMITTED`), and verified all media tracks were released (`readyState === "ended"`).
7. **Permission Revocation**: Revoked Chrome camera permission via CDP `Browser.setPermission` and confirmed `navigator.permissions.query({ name: "camera" })` transitioned to `"denied"`.
8. **Security Verification**: Confirmed unauthenticated `GET /api/v1/recordings/:id/playback` returned `401 Unauthorized`.
9. **Admin Inspection & Playback**: Signed into `/admin/login`, opened `/admin/interviews/<sessionId>`, verified **Technical Camera & Capture Health (Non-Biometric)** rendered `Camera connection` and `Last successful upload`, switched to `Recording` tab, started HMAC-signed streaming playback, and confirmed HTML `<video>` loaded cleanly (`readyState: 4`, `videoWidth: 1280`, `error: null`).
10. **Model Lab Regression**: Navigated to `/admin/model-lab` and verified isolated model UI loads cleanly without impacting candidate interviews.
11. **Zero Data Contamination**: Confirmed post-cleanup PostgreSQL row counts matched pre-test baseline identically (`users: 3, candidates: 1, applications: 1, interviews: 1, admins: 2, recordings: 0`).

---

## 3. Remaining Limitations & PowerShell Startup Commands
- Physical browser screen capture tests used Chromium synthetic media streams (`--use-fake-device-for-media-stream --auto-select-desktop-capture-source="Entire screen"`). Speech-to-text microphone dictation accuracy depends on a real user microphone and browser Web Speech API availability (`TYPED_FALLBACK` was used for answer entry in headless Chrome).
- **Start locally in separate PowerShell windows** from `C:\Users\DEV-BT\Desktop\AI Recruitment Project`:
  - Backend API (`http://localhost:4000`): `npm --prefix backend run start`
  - Frontend App (`http://localhost:3000`): `npm --prefix frontend run start`
  - Verify DB state anytime: `npm --prefix database run verify`
