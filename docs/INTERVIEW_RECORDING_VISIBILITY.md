# InterviewOS — Interview & Recording Visibility Repair

## Root Causes Fixed
1. **`PENDING` Interviews Unclickable**: Both `ApiInterviewsList` (`const viewable = i.status !== "PENDING"`) and `ApiCandidateProfile` (`disabled={!latest || latest.status === "PENDING"}`) blocked Admin and Recruiter staff from opening invited/pending interview sessions, making existing scheduled interviews inaccessible.
2. **Incomplete Interview Columns & Status Coverage**: `/interviews` did not return candidate email or recording summaries, and the UI table omitted Email, Reference (`INT-...`), Assessment status, Recording playback availability, and quick filtering for `INTERRUPTED` / `EXPIRED` interviews.
3. **Silent Missing-Media Storage State**: `/recordings` did not verify whether an `UPLOADED` or `INTERRUPTED_RECOVERED` object actually existed on private storage (`RecordingStorage.head(...)`), risking silent failure when attempting playback.

## Implemented Repairs
- **Backend (`InterviewsService`)**:
  - `list()` now includes `candidate.email`, `candidate.category`, `recordings` summary (`id`, `status`, `segmentIndex`, `durationMs`, `sizeBytes`), `_count.recordings`, and supports searching by candidate UUID or interview reference UUID alongside name/email.
  - `detail()` returns `recordingCount` and `playableRecordingCount` computed over `UPLOADED` and `INTERRUPTED_RECOVERED` segments.
- **Backend (`RecordingsService.list`)**:
  - Enriches staff requests (`!CANDIDATE && interviews:read`) with `mediaAvailable: boolean` verified via `RecordingStorage.head(\`interviews/${sessionId}/${r.id}\`)` — checking both the assembled media binary and `.meta.json` under `RECORDING_LOCAL_DIR/objects` (or S3 `HeadObject` in S3 mode) — while continuing to omit raw storage `objectKey` paths from client responses.
- **Frontend (`ApiInterviewsList`, `ApiCandidateProfile`, `ApiInterviewReview`, `RecordingReview`)**:
  - Enabled clicking/opening **all** interviews including `PENDING`, `IN_PROGRESS`, `INTERRUPTED`, `COMPLETED`, `SUBMITTED`, `EXPIRED`, and `CANCELLED`.
  - Added `Status` dropdown alongside interview tabs to filter `INTERRUPTED`, `EXPIRED`, etc. cleanly.
  - Added Candidate Email, Interview Reference, Assessment Status, and Playable Recording badge columns in `/admin/interviews` and recording/deep-link cards (`/admin/interviews/[id]?tab=recording`) in `ApiCandidateProfile`.
  - Updated `RecordingReview` to inspect `mediaAvailable` and surface `"Media file unavailable on local storage"` when storage head verification fails rather than failing silently.

## Key Files
- `backend/src/modules/interviews/interviews.service.ts`
- `backend/src/modules/recordings/recordings.service.ts`
- `frontend/src/components/api/admin/interviews-list.tsx`
- `frontend/src/components/api/admin/candidate-profile.tsx`
- `frontend/src/components/api/admin/interview-review.tsx`
- `frontend/src/components/api/admin/recording-review.tsx`
