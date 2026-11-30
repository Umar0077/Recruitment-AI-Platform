# InterviewOS — Final Issues Technical Audit

**Audit Date:** 2026-11-27  
**Project:** BaliTech InterviewOS (`C:\Users\DEV-BT\Desktop\AI Recruitment Project`)  
**Scope:** End-to-end audit of (A) Deleted Candidate Visibility, (B) AI Assessment `PENDING` Stall & Question-Wise Relevance/Accuracy, and (C) Mandatory Interview Recording Enforcement.

---

## 1. Live Database & Environment Snapshot (Read-Only Verified)

- **PostgreSQL 17 (`127.0.0.1:5432`, `interviewos`)**:
  - `users`: 3 rows (`admin@balitech.com`, `test@gmail.com`, and anonymized `0b34c760-2476-4153-bc78-1a4c0e9440ed` with `displayName: "Deleted Account"`, `email: null`, `status: "DISABLED"`, `deletedAt: "2026-11-25T18:03:11.277Z"`).
  - `candidates`: 1 row (`c46591c7-1cca-474b-95e5-a6c1f47e986b`, `fullName: "Deleted Candidate"`, `email: null`, `deletedAt: "2026-11-25T18:03:11.277Z"`).
  - `applications`: 1 row (`d010b7d4-2294-4b2c-8162-79ec06dd850d`, `status: "NOT_SELECTED"`).
  - `interview_sessions`: 1 row (`1b45a5da-26ca-4af0-bbd3-b7517c587d80`, `status: "SUBMITTED"`), 4 answers (`FE-001`..`FE-004`), 1 `UPLOADED` recording (`bed16c90-c337-49e8-b3ea-f3216cc00d42`).
  - `assessment_reports`: 1 row (`9294bd77-7f2f-4add-b5a1-1a0086ddf700`, `status: "PENDING"`, `phase: "WAITING_FOR_APPROVED_RUBRIC"`, `failureReason: "WAITING_FOR_APPROVED_RUBRIC"`, `generatedAt: null`).
  - `reference_rubric_versions`: 9 rows, **all** in `status: "DRAFT"` (`approvedAt: null`), zero `APPROVED` rubrics.
  - `hr_reviews`: 3 rows, including `4d790d1c-3631-4d66-937b-a6c5e9784814` (`PENDING_REVIEW`) linked to the deleted candidate's application.

---

## 2. Issue A — Deleted Candidate Visibility & Lifecycle Leaks

### Root Causes Found
1. **Unfiltered Active Queries:**
   - `InterviewsService.list()` (`backend/src/modules/interviews/interviews.service.ts`) does not filter `candidate: { deletedAt: null }` by default, causing `"Deleted Candidate"` to appear on `/admin/interviews`, `/admin/assessments` (`ApiAssessmentsList` queries `useInterviews({ status: "SUBMITTED" })`), and Dashboard pending reviews (`useInterviews({ reviewOpen: true })`).
   - `CandidatesService.listApplications()`, `getApplication()`, `updateStatus()`, and `assign()` (`backend/src/modules/candidates/candidates.module.ts`) do not exclude `candidate.deletedAt !== null` from active lists or guard against mutating active status/assignment on anonymized candidates.
   - `RecruitmentController.pipeline()` (`backend/src/modules/recruitment/recruitment.module.ts`) counts applications without `candidate: { deletedAt: null }`.
   - `HrReviewsService.list()` (`backend/src/modules/recruitment/recruitment.module.ts`) lists HR reviews without `application: { candidate: { deletedAt: null } }`.
   - `AssessmentsController.list()` (`backend/src/modules/recruitment/recruitment.module.ts`) lists reports without `session: { candidate: { deletedAt: null } }`.
   - `AnalyticsController.summary()`, `activity()`, and `overview()` (`backend/src/modules/analytics/analytics.module.ts`) filter `deletedAt: null` on `candidate.count`, **but** omit `candidate: { deletedAt: null }` / `c.deleted_at IS NULL` on `application.count`, `interviewSession.count/groupBy`, `hrReview.count`, `interviewRecording.count`, and the raw SQL queries in `activity()` and `overview()`.
2. **Assessment Worker Processing Deleted Candidates:**
   - `AssessmentService.runOnce()` (`backend/src/modules/assessment/assessment.service.ts`) selects `PENDING` reports without checking `c.deleted_at IS NULL`, allowing unneeded assessment jobs for deleted candidates to remain pending or consume provider quota.
3. **No Archived / Historical Separation:**
   - There is no explicit `includeArchived` / `archived=true` separation for `SUPER_ADMIN` / `HR_MANAGER` historical access, and `UsersService.deleteUser()` does not cancel stale `PENDING`/`PROCESSING` assessment jobs or open `PENDING_REVIEW` clutter for active queues.

---

## 3. Issue B — AI Assessments Stuck in `PENDING` & Missing Question-Wise Relevance / Accuracy

### Root Causes Found
1. **Unapproved Reference Rubrics (`WAITING_FOR_APPROVED_RUBRIC`):**
   - `AssessmentService.process()` requires `ReferenceRubricVersion` with `status: "APPROVED"` for all questions in a session. In PostgreSQL, all 9 rubric rows are `DRAFT` (`approvedAt: null`), so every report stalls indefinitely at `WAITING_FOR_APPROVED_RUBRIC`.
2. **Provider Guard Blocking Real Assessments (`WAITING_FOR_APPROVED_PROVIDER`):**
   - `backend/.env` configures `AI_ASSESSMENT_MODE=synthetic_test_only`, `OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free`, and leaves `AI_APPROVED_MODEL` and `AI_PROVIDER_APPROVAL_REFERENCE` empty. `OpenRouterService.allowed(false)` rejects all non-synthetic interviews until an approved non-free model and approval reference are configured (or deterministic/rubric-backed handling is surfaced clearly).
3. **Missing Question-Wise Relevance Scale, Objective Accuracy & Overall Analysis:**
   - `contracts.ts` (`FINDINGS_SCHEMA`) only captures qualitative `relevance` (`highly_relevant`..`off_topic`..`insufficient_information`), `observedConcepts`, `strengths`, `reviewPoints`, and `limitations`.
   - It lacks a normalized numeric `0–4` relevance scale (`relevanceScore`), explicit objective accuracy classification (`objectivelyAssessable`, `accuracyStatus` / `accuracyScore` vs `"Not objectively verifiable / Requires Human Review"`), `completenessStatus`, `missingKeyPoints`, and `suggestedFollowUps`.
   - Neither backend (`AssessmentsController.get`) nor frontend (`assessments.tsx` / `assessment-analysis.tsx`) computes or displays **Overall Interview Answer Analysis** (`Overall Relevance`, `Overall Accuracy` or `"Not Applicable — Human Review Required"`, `Overall Completeness`, `Questions Evaluated`, `Questions Requiring Human Review`).
4. **Missing Manual Trigger / Retry & Clear Failure Diagnostics:**
   - `ApiAssessmentsList` only renders `useInterviews({ status: "SUBMITTED" })` with no retry/trigger button, and `PENDING` blockers (`WAITING_FOR_APPROVED_RUBRIC`, `WAITING_FOR_APPROVED_PROVIDER`, `PROVIDER_NOT_CONFIGURED`) are not cleanly exposed with actionable admin guidance.

---

## 4. Issue C — Mandatory Interview Recording Bypass

### Root Causes Found
1. **Frontend Bypass Control:**
   - `frontend/src/components/interview/recording-session.tsx` (lines 469–482) renders a `"Continue without recording"` button inside `!allowed`, calling `reset(); setAllowed(true);` and allowing candidates to enter the live `VoiceInterview` completely unrecorded even for standard interviews.
2. **Missing Backend Recording/Consent Readiness Guard:**
   - `InterviewsService.start()` (`backend/src/modules/interviews/interviews.service.ts`) only checks boolean `consent === true` on `StartInterviewDto`; it does not verify an active non-withdrawn `InterviewConsent` with required camera/microphone/screen grants when recording policy is enabled, nor does `submit()` enforce that a standard recorded interview was not silently bypassed without recording or an approved alternative request.
3. **Candidate Rights Preservation Requirement:**
   - Removing `"Continue without recording"` must preserve explicit consent decline/withdrawal (`consent/page.tsx`, `withdrawConsent`), safe exit, and alternative assessment requests (`alternativeRequestedAt`).
