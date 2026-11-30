# InterviewOS — Recruitment Pipeline & Scoped Visibility Repair

## Root Causes Fixed
1. **Desynchronized Pipeline Counts**: `ApiPipeline` previously called `usePipelineCounts()` with zero query arguments while `useApplications()` filtered by `search` and `jobRoleId`, causing column badges and tab totals to disagree with displayed cards.
2. **Missing Pipeline Filters**: Neither `/recruitment/pipeline` nor the Kanban UI accepted or applied `assignedRecruiterId`, `interviewStatus`, or `search` filters consistently across counts and cards.
3. **Missing Recruiter Assignment UI & Scoping Gaps**: Candidate profiles displayed `assignedRecruiter` read-only with no API-backed assignment selector, `GET /users/assignees` did not exist for non-`users:manage` staff (`RECRUITER`/`HR_MANAGER`), and `CandidatesService.createCandidate` / `UsersService.create` did not auto-assign scoped `RECRUITER` creators.
4. **Grouped Kanban Drop Handling**: Dropping a card onto a column representing multiple backend `RecruitmentStatus` values unconditionally forced `col.statuses[0]`, failing validation when another status in that column was the permitted transition.
5. **Unscoped Analytics Summary / Activity**: `AnalyticsController` lacked `AccessScope` scoping and did not expose live totals for applications, active/pending interviews, available recordings, or active users.

## Repaired Architecture
- **Backend (`/recruitment/pipeline`)**:
  - Extended `PipelineQueryDto` in `backend/src/modules/recruitment/recruitment.module.ts` to filter `this.scope.applicationWhere(user)` alongside `category`, `jobRoleId`, `assignedRecruiterId`, `interviewStatus`, and `search`.
- **Backend (`/users/assignees`, `/applications/:id/assignee`, `/candidates`)**:
  - Added `GET /api/v1/users/assignees` (`interviews:read`) returning active `SUPER_ADMIN`, `HR_MANAGER`, and `RECRUITER` staff without requiring `users:manage`.
  - Auto-assigned `assignedRecruiterId = ctx.user.id` whenever a scoped `RECRUITER` creates a candidate or application.
  - Added `/candidates` creation modal (`CreateCandidateModal`) and recruiter assignment dropdown in `ApiCandidateProfile`.
- **Backend (`AnalyticsController`)**:
  - Scoped `summary()`, `activity()`, and `overview()` with `AccessScope.applicationWhere(ctx.user)`.
  - Added `applications.total`, `interviews.active`, `interviews.pending`, `recordings.available`, and `users.total` (returned only with `users:manage`) while preserving existing `DashboardView` 4-card metrics (`tests/auth/dashboard-refinement.test.jsx`).
- **Frontend (`ApiPipeline` & `queries.ts`)**:
  - Synchronized `usePipelineCounts(filterQuery)` and `useApplications({ ...filterQuery })` across Role, Interview Status, Assigned Recruiter, and Search filters.
  - Grouped column drops and rejected transition drops automatically open `<MoveDialog />` pre-populated with allowed transitions from `GET /applications/:id`.
  - Cross-view mutations invalidate `applications`, `interviews`, `interview`, `pipeline`, `analytics`, `notifications`, `users`, and `admin-accounts`.

## Key Files
- `backend/src/modules/recruitment/recruitment.module.ts`
- `backend/src/modules/candidates/candidates.module.ts`
- `backend/src/modules/analytics/analytics.module.ts`
- `frontend/src/components/api/admin/pipeline.tsx`
- `frontend/src/components/api/admin/candidates-list.tsx`
- `frontend/src/components/api/admin/candidate-profile.tsx`
- `frontend/src/components/api/admin/dashboard.tsx`
- `frontend/src/components/admin/dashboard-view.tsx`
- `frontend/src/lib/data/queries.ts`
