# InterviewOS — Candidate Interview Crash, Power-Loss & Network Recovery Guide

## 1. Recovery Guarantees

InterviewOS separates **question answer durability** from **recording segment durability** so neither a browser refresh, Wi-Fi drop, device unplug, nor sudden PC shutdown loses confirmed progress:

1. **Confirmed Question Answers (`interview_answers`):** Saved transactionally per question confirmation before advancing (`PUT /api/v1/interviews/:id/answers/:code`). Reloading or logging back in automatically resumes from the first unanswered question.
2. **Video/Audio Recording Segments (`interview_recordings` + `recording_segments`):** Captured via `MediaRecorder` (`timeslice = 1000ms`), flushed in ~6-second chunks (`RECORDING_CHUNK_INTERVAL_MS=6000`) to `parts/<uploadId>/part-NNNNNN.bin` on private server storage (`RECORDING_LOCAL_DIR`). Any interruption therefore risks at most the unsent buffer from the final few seconds.

---

## 2. Failure Scenarios & Automatic Recovery Behavior

| Failure Scenario | Client Behavior | Server Storage & DB Outcome | Candidate Continuation UX |
|---|---|---|---|
| **Mid-interview Wi-Fi / Backend Outage** | `RecordingUpload.pump()` retries up to 3 times with exponential backoff, pauses `MediaRecorder` cleanly (`PAUSED`) if upload error or >2× buffer pending, and keeps chunks queued in memory. | Previously uploaded chunks remain safely stored in `parts/<uploadId>/` and `recording_segments`. | Candidate sees "Retry upload" and "Resume recording when ready"; confirmed answers continue independently if needed. |
| **Screen Share Stopped / Camera or Mic Disconnected** | `watchTracks` catches `ended` event on live track, logs `SCREEN_SHARE_STOPPED` / `CAMERA_INTERRUPTED` / `MICROPHONE_INTERRUPTED` (if monitoring consented), and finalizes the current segment with `interrupted: true`. | Segment object assembled cleanly and marked `status = "INTERRUPTED_RECOVERED"` with `interruption_reason` + `ended_at`. | Candidate sees interruption notice and can click **Prepare another recording segment** / **Reconnect recording** (starting `segmentIndex = N + 1`) or continue with saved answers. |
| **Browser Crash, Tab Close, or Sudden PC Shutdown** | In-progress upload stops; on next login/open, `RecordingSession` detects any open `RECORDING` / `UPLOADING` rows for the session and automatically calls `POST /api/v1/recordings/:id/recover`. | `RecordingStorage.assemblePartialLocal()` concatenates contiguous chunks `1..k` (preserving the WebM initialization header in chunk 1), counts any missing trailing gaps (`missingChunks`), updates `status = "INTERRUPTED_RECOVERED"` (if `k >= 1`) or `"CANCELLED"` (if `k === 0`). | `/candidate/interview/resume` & session preflight show preserved segment counts + recovery notice. Candidate reauthorizes browser screen/camera permission to start linked Segment `N + 1`. |
| **Starting New Segment While Prior Row Still Open** | Client clicks **Start recording & continue interview** (`POST /api/v1/recordings`). | `RecordingsService.begin()` locks session `FOR UPDATE`, automatically runs `recoverInsideTx()` on any open `RECORDING` / `UPLOADING` rows (`reason = "resumed_new_segment"`), and creates Segment `max(segmentIndex) + 1`. | Seamless continuation without "A recording is already active" deadlock. |

---

## 3. Why Re-Authorization Is Required After Reload

Browsers do not permit web applications to silently capture screen or display streams (`getDisplayMedia`) without an explicit user gesture after a page reload or system reboot. When a candidate returns to `/candidate/interview/resume`:

1. Preserved segments (`UPLOADED` and `INTERRUPTED_RECOVERED`) remain linked chronologically to the same `interview_session_id`.
2. Resuming opens `/candidate/interview/session`, automatically recovers any leftover unfinalized server chunks (`POST /recordings/:id/recover`), and guides the candidate through selecting their display and camera once more to begin Segment `N + 1`.

---

## 4. Admin Multi-Segment Playback (`RecordingReview`)

In `/admin/interviews/[id]` → **Recording** tab:

- Displays all session segments sorted chronologically (`segmentIndex ASC, createdAt ASC`).
- Both `"UPLOADED"` and `"INTERRUPTED_RECOVERED"` segments are playable via `GET /api/v1/recordings/:id/playback` → short-lived signed `Range`-capable `/stream` URL.
- Recovered partial segments carry an explicit **INTERRUPTED RECOVERED** badge, `interruptionReason` disclosure, and `missingChunks` count so HR reviewers know if a brief gap occurred.
- Selecting any segment loads it into the HTML5 video player with playback speed (`0.75x`–`2x`), seeking, volume/mute, fullscreen toggle, link renewal, and automatic advance to the next segment on `ended`.
