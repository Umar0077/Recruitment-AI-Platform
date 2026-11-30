# InterviewOS — Deleted Candidate Visibility & Lifecycle Separation Fix

## Overview
Deleted/anonymized candidate accounts (`deletedAt !== null`) previously remained visible in active Admin/HR lists (`Interviews`, `AI Assessments`, `HR Reviews`, `Recruitment Pipeline`, and `Dashboard` pending counts) and could still be queued for background AI assessment processing.

## Implemented Fixes
1. **Default Active Filtering (`deletedAt: null`):**
   - `backend/src/modules/interviews/interviews.service.ts`: `list()` filters `candidate: { deletedAt: null }` by default; `invite()` blocks inviting deleted candidates (`409 CONFLICT`).
   - `backend/src/modules/candidates/candidates.module.ts`: `listApplications()` filters `candidate: { deletedAt: null }` by default; `updateStatus()` and `assign()` block mutations on archived/deleted candidates (`409 CONFLICT`).
   - `backend/src/modules/recruitment/recruitment.module.ts`: `RecruitmentController.pipeline()`, `HrReviewsService.list()`, and `AssessmentsController.list()` filter out deleted candidates from active counts, queues, and report listings.
   - `backend/src/modules/analytics/analytics.module.ts`: `summary()`, `activity()`, and `overview()` exclude `deletedAt !== null` candidates across application, interview, HR review, recording, and duration metrics.
2. **Access-Controlled Archived View Separation:**
   - Added `?archived=true` support on `GET /interviews`, `GET /candidates`, `GET /applications`, and `GET /assessments`, strictly restricted to `SUPER_ADMIN` and `HR_MANAGER` (`403 Forbidden` for other roles).
   - Archived interview rows sanitize candidate identity (`"Deleted Candidate (Archived)"`, `email: null`) while preserving historical interviews, answers, and recordings.
   - Added an **Archived Records** toggle on `/admin/interviews` (`interviews-list.tsx`) and `/admin/assessments` (`assessments.tsx`) for authorized managers.
3. **Assessment Queue Cleanup & Cache Invalidation:**
   - `backend/src/modules/users/users.module.ts`: `deleteUser()` (`anonymize_retain_history`) cancels any `PENDING` or `PROCESSING` assessment reports for deleted candidates (`status: "FAILED"`, `phase: "CANCELLED_CANDIDATE_DELETED"`, `failureReason: "CANDIDATE_DELETED"`).
   - `backend/src/modules/assessment/assessment.service.ts`: `runOnce()` and `triggerReport()` enforce `c.deleted_at IS NULL`.
   - `frontend/src/lib/data/queries.ts`: `refreshRecruitment()` invalidates `["assessments"]` and `["assessment"]` alongside `["applications"]`, `["interviews"]`, `["pipeline"]`, `["analytics"]`, `["notifications"]`, and `["users"]`.
