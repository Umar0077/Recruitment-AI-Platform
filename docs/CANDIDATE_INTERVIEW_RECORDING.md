# InterviewOS — Candidate Interview Recording, Consent & Fullscreen Architecture

## 1. Phase 1 Technical Audit Findings (Root Causes Fixed)

An end-to-end audit of the existing InterviewOS repository identified why interview recording, fullscreen mode, camera continuity, and crash recovery did not function reliably out of the box locally:

1. **Missing Local Windows Recording Storage & Env Config:** `backend/.env` lacked `RECORDING_MODE`, `RECORDING_ENABLED`, `RECORDING_UPLOAD_ENABLED`, and storage configuration, causing `/api/v1/recordings/policy` to fail closed (`available: false`). `RecordingStorage` only supported external S3/MinIO buckets with strict bucket-lifecycle checks.
2. **Large 5 MB Buffering Delay:** `RecordingUpload` (`frontend/src/services/recording/upload.ts`) buffered all chunks in RAM until `PART_BYTES = 5 MB` before sending chunk 1, and `RecordingsService.complete()` rejected intermediate parts smaller than 5 MB. Short interruptions or crashes lost ~25+ seconds of buffered video.
3. **Destructive Abandonment Cleanup:** `RecordingSession` (`frontend/src/components/interview/recording-session.tsx`) previously forced deleting incomplete `RECORDING`/`UPLOADING` rows instead of recovering uploaded chunks into a playable partial segment.
4. **Incomplete Granular Consent Persistence:** `/candidate/interview/consent` only toggled an in-memory/text checkbox without storing explicit granular consent (`cameraGranted`, `microphoneGranted`, `screenGranted`, `monitoringGranted`, `policyReference`, `consentVersion`) or withdrawal/alternative assessment requests in PostgreSQL.
5. **Fullscreen & Camera Continuity UX Gaps:** `useFocusedInterview` had no Screen Wake Lock integration or non-punitive fullscreen-exit recovery bar (`fullscreenchange`), and `VoiceInterview` hid camera status/reconnect controls whenever `recordingStream` was active.

---

## 2. Database Schema & Granular Consent (`interview_consents`)

Migration `20261125145217_recording_consent_and_recovery` extends PostgreSQL non-destructively:

- **`interview_consents` (`InterviewConsent`):** Stores candidate consent records linked to `InterviewSession` and `Candidate`:
  - `consent_version`, `policy_reference`
  - Granular booleans: `camera_granted`, `microphone_granted`, `screen_granted`, `monitoring_granted`, `system_audio_granted`
  - `consented_at`, `withdrawn_at`, `alternative_requested_at`, `alternative_reason`
- **`interview_recordings` (`InterviewRecording`) extensions:**
  - `consent_id` (FK to `interview_consents`)
  - `segment_index` (`1, 2, 3...` per session resumption/reconnection)
  - `recording_type` (`combined_screen_camera`, `screen_only`, `camera_only`)
  - `missing_chunks` (`Int`, default `0`)
  - `interruption_reason`, `started_at`, `ended_at`

### Consent API Endpoints
- `GET /api/v1/interviews/:id/consent` — Fetches latest consent record for the session.
- `POST /api/v1/interviews/:id/consent` — Persists explicit granular consent (`cameraConsent`, `microphoneConsent`, `screenConsent`, `monitoringConsent`, `policyReference`, `consentVersion`) and records an audit event (`interview.consent_recorded`).
- `POST /api/v1/interviews/:id/consent/withdraw` — Marks open consent withdrawn, logs `alternativeRequestedAt` + `alternativeReason`, pauses any active session cleanly (`INTERRUPTED`), and audits `interview.consent_withdrawn`.

---

## 3. Recording Capture, 6-Second Chunked Upload & Local Private Storage

### Capture Composition (`RecordingController`)
1. Explicit candidate click calls `navigator.mediaDevices.getDisplayMedia(...)` (user chooses exact screen, window, or tab).
2. Explicit device click calls `navigator.mediaDevices.getUserMedia(...)` for camera (640×360 picture-in-picture) + microphone audio (mixed via Web Audio API `AudioContext` + compressor; optional shared tab/system audio if permitted).
3. HTML5 `<canvas>` composites the shared display + corner webcam picture-in-picture + timestamp overlay (`canvas.captureStream()`), encoded via browser-native `MediaRecorder` using `MediaRecorder.isTypeSupported(...)` (`video/webm;codecs=vp8,opus`, `vp9,opus`, `video/webm`, or `video/mp4`).

### Dual Storage Driver (`RecordingStorage`)
Configured via `RECORDING_STORAGE_DRIVER`:
- **`local` (Local Windows/Host Private Filesystem):**
  - Stores artifacts strictly outside `public/` web directories at `RECORDING_LOCAL_DIR` (`../recording-artifacts/private-media`, gitignored via `recording-artifacts/`).
  - Enforces path-traversal protection on keys and upload IDs.
  - `RecordingUpload` sets `flushIntervalMs = 6000` (`RECORDING_CHUNK_INTERVAL_MS=6000`), uploading ~6-second chunks sequentially via:
    1. `POST /api/v1/recordings/:id/parts` → returns short-lived (60s) HMAC-SHA256 signed upload URL bound to `recordingId`, `uploadId`, `partNumber`, `size`, and `exp`.
    2. `PUT /api/v1/recordings/:id/parts/:partNumber/blob` (`@Public()`, HMAC-verified, raw binary stream capped cleanly) → writes atomically to `parts/<uploadId>/part-NNNNNN.bin` and returns `ETag`.
- **`s3` (S3 / MinIO Private Bucket):** Preserved cleanly with strict 5 MB multipart rules and bucket readiness verification.

### Authorized Admin Playback Streaming
- `GET /api/v1/recordings/:id/playback` (requires `interviews:review` permission and completed/submitted/expired session; denies `CANDIDATE` role) authorizes BOTH `"UPLOADED"` and `"INTERRUPTED_RECOVERED"` segments and issues a 60-second signed playback URL.
- `GET /api/v1/recordings/:id/stream` verifies HMAC-SHA256 signature & expiration, sets `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: cross-origin`, and supports standard HTTP `Range` requests (`206 Partial Content` / `Accept-Ranges: bytes` / `416` on invalid range).

---

## 4. Fullscreen Interview Mode & Persistent Camera Continuity

- **`useFocusedInterview` (`frontend/src/hooks/use-focused-interview.ts`):**
  - Invokes `document.documentElement.requestFullscreen()` directly from the candidate's explicit **Start recording & continue interview** click gesture.
  - Requests optional Screen Wake Lock (`navigator.wakeLock.request("screen")`) while fullscreen is active and releases it automatically on exit or unmount.
  - Listens to `fullscreenchange`: if exited unexpectedly (e.g. Esc key), emits optional `FULLSCREEN_EXITED` continuity observation (if monitoring consented) and displays a calm non-punitive recovery bar in `VoiceInterview` offering **Return to Fullscreen** or **Continue in Normal View** — never failing, locking, or penalizing the candidate.
- **Persistent Camera & Status Bar (`VoiceInterview`):**
  - Auto-initializes webcam preview when camera permission is already `"granted"`, keeps the live feed continuous across all 4 interview questions without remounting `RecordingSession` or `CameraPreview`, shows real-time Camera / Microphone / Segment Upload pills + a **Reconnect recording** action, and stops all media tracks cleanly upon submission or exit.

---

## 5. Privacy & Ethical Boundaries

- Candidate recording is **strictly consent-based and voluntary**; all consent checkboxes default to unchecked.
- InterviewOS **never runs Facial Expression V5 inference** during candidate interviews and **never stores emotion timelines** in PostgreSQL (`ModelLabModule` remains strictly restricted to authorized admins for manual lab experiments).
- Recording, screen sharing, and fullscreen status do not rank, shortlist, or reject job applicants.
