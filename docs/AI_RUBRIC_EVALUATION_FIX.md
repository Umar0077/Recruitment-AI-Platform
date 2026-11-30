# InterviewOS — AI Assessment Pipeline, Question-Wise Relevance/Accuracy & Overall Analysis Fix

## Root Causes Addressed
1. **`PENDING` Stall (`WAITING_FOR_APPROVED_RUBRIC`):** All 9 rows in `reference_rubric_versions` were in `DRAFT` (`approvedAt: null`), preventing `AssessmentService.process()` from proceeding.
2. **`PENDING` Stall (`WAITING_FOR_APPROVED_PROVIDER`):** `backend/.env` had `AI_ASSESSMENT_MODE=synthetic_test_only` and a `:free` OpenRouter model without `AI_APPROVED_MODEL` or `AI_PROVIDER_APPROVAL_REFERENCE`.
3. **Missing Question-Wise Numeric Scale, Objective Accuracy & Overall Aggregation:** `FINDINGS_SCHEMA` lacked normalized relevance scoring (`0–4`), explicit objective accuracy classification vs `"Not objectively verifiable / Requires Human Review"`, completeness status, missing key points, and suggested HR follow-up questions.

## Implemented Fixes
1. **Contract & Validation Upgrade (`backend/src/modules/assessment/contracts.ts`):**
   - Upgraded `PROMPT_VERSION` to `interview-evidence-2.0` and enriched `FINDINGS_SCHEMA` with:
     - `relevanceScore` (`0..4` integer matching `highly_relevant`..`insufficient_information`)
     - `objectivelyAssessable` (`boolean`)
     - `accuracyStatus` (`verified_accurate` | `partially_accurate` | `inaccurate` | `not_objectively_verifiable`)
     - `accuracyScore` (`0..100` when `objectivelyAssessable === true`; strictly `null` when `false` to prevent fabricated accuracy scores on subjective/self-reported answers)
     - `completenessStatus`, `missingKeyPoints`, and `suggestedFollowUps`.
   - `validateFindings()` rejects fabricated accuracy scores on non-verifiable answers and enforces exact transcript evidence quotes.
2. **Deterministic Overall Analysis (`backend/src/modules/assessment/overall-analysis.ts`):**
   - Computes `Overall Relevance` (`%` + label), `Overall Accuracy` (averaged strictly over `objectivelyAssessable` questions, or `"Not Applicable — Human Review Required"` when none are objectively verifiable), `Overall Completeness`, `Questions Evaluated`, `Questions Requiring Human Review`, and `Rubric Version`.
   - Returned on `GET /assessments/:id` (`AssessmentsController.get`) and persisted inside `AssessmentReport.findings.overallAnalysis` and `AssessmentCriterion` rows on completion.
3. **Manual Trigger, Retry & Rubric Approval Workflow (`assessment.module.ts`, `assessment.service.ts`):**
   - Added `POST /ai/rubrics/approve-drafts` (`question_sets:manage`) and automatically re-queued `WAITING_FOR_APPROVED_RUBRIC` reports upon rubric approval.
   - Added `POST /ai/reports/:id/retry` and `POST /ai/interviews/:sessionId/assess` (`interviews:review`) for immediate synchronous assessment execution and clear failure reporting.
4. **Admin Assessment UI (`assessments.tsx`, `assessment-analysis.tsx`, `ai-management.tsx`):**
   - Added **Overall Interview Answer Analysis** summary card, question-wise Relevance / Objective Accuracy / Completeness / Missing Key Points / Follow-Ups breakdown, Retry/Generate triggers, and Rubric Approval readiness banner.
