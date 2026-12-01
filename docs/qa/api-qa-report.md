# API QA continuation

Updated 2 December 2026 (Asia/Karachi).

**199 checks PASS, 0 FAIL:** 189 route/auth/role/validation checks plus 10 candidate isolation checks. [qa2-api-results](evidence/qa2-api-results.json), [qa2-candidate-security](evidence/qa2-candidate-security.json). These counts are API assertions, not unique UI controls.

Saved candidate creations, status changes, remarks and recruiter assignments were checked through actual UI and PostgreSQL readback. Password rejection paths made no credential changes. Fault-injected answer failures recovered without duplicate confirmed answers.

NVIDIA display uses read-only real controller serialization replay; existing provider metadata remains genuine, with no new requests. [qa2-nvidia-display](evidence/qa2-nvidia-display.json), [nvidia-persistence](evidence/nvidia-persistence.json).

## Blocked and untested boundaries

- **BLOCKED:** physical microphone/camera/speaker/screen-picker behavior; real Google OAuth; live Firebase and S3 cleanup. Synthetic devices, Auth Emulator and local storage do not establish those results.
- **NOT TESTED:** exhaustive remaining controls, all cross-browser/device permutations, full screen-reader/contrast certification, production capacity and load.
- The new fictional interviews queued automatic assessments; the isolated worker remains disabled. Existing genuine NVIDIA findings were verified read-only; zero new provider calls or fabricated findings. The Admin/HR display check replays the real controller-serialized data in isolated browsers and does not certify a signed-in live staff API session.
- No live users, recordings, credentials, database schema or Git history were changed. No reset, push or deployment. The existing main services on ports 3000/4000 were not restarted to apply these source changes; only isolated 3100/4100 was exercised.


---

## Initial audit record — historical

The following preserves the first audit's evidence and counts. Its then-open QA-009 status and readiness conclusions are superseded by the continuation findings above. Earlier tests are not counted as newly executed.


110 NestJS method/path declarations discovered; 189 explicit HTTP checks, 0 failures in the final API sweep. All declarations received a missing-authentication request (public/capability endpoints have distinct expected statuses). This does not establish every endpoint's valid mutation path.

## Endpoint inventory and direct evidence

| Method | Path | Declared permission/public | Recorded scenarios | Coverage |
| --- | --- | --- | --- | --- |
| GET | /api/v1/analytics/summary | PERMISSIONS.ANALYTICS_READ | missing authentication: 401 PASS; authorized read: 200 PASS; reviewer analytics denied: 403 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/analytics/activity | PERMISSIONS.ANALYTICS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/analytics/overview | PERMISSIONS.ANALYTICS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/api-usage/overview | P.USERS_MANAGE | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER forbidden administration: 403 PASS; RECRUITER forbidden administration: 403 PASS; REVIEWER forbidden administration: 403 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/api-usage/history | P.USERS_MANAGE | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/api-usage/provider | P.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/ai/usage | P.USERS_MANAGE | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/ai/rubrics | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/ai/rubrics/prepare | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/rubrics/:questionId/generate | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/rubrics/:questionId/drafts | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PUT | /api/v1/ai/rubrics/:id | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/rubrics/:id/approve | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/rubrics/approve-drafts | P.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/reports/:id/retry | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/interviews/:sessionId/assess | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/reports/:id/reassess | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/ai/reports/:id/corrections | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/audit-logs | PERMISSIONS.AUDIT_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/admin-auth/login | PUBLIC / own capability validation | missing authentication: 400 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/admin-auth/me | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/admin-auth/logout | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/admin-auth/revoke-sessions | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/admin-auth/change-password | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/admin-auth/accounts | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER forbidden administration: 403 PASS; RECRUITER forbidden administration: 403 PASS; REVIEWER forbidden administration: 403 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/admin-auth/accounts | Authentication/service-specific guard | missing authentication: 401 PASS; HR_MANAGER role escalation blocked: 403 PASS; RECRUITER role escalation blocked: 403 PASS; REVIEWER role escalation blocked: 403 PASS; cross-origin mutation rejected: 403 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/admin-auth/accounts/:id | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/admin-auth/audit | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/auth/me | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/candidates | P.CANDIDATES_READ | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER permitted work: 200 PASS; RECRUITER permitted work: 200 PASS; REVIEWER permitted work: 200 PASS; invalid input: 400 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/candidates/me | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/candidates/:id | P.CANDIDATES_READ | missing authentication: 401 PASS; missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/candidates | P.CANDIDATES_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/candidates/:id | P.CANDIDATES_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/candidates/:id/account-status | P.CANDIDATES_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/candidates/:id/deletion-preview | P.CANDIDATES_READ | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| DELETE | /api/v1/candidates/:id | P.CANDIDATES_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/applications | P.APPLICATIONS_READ | missing authentication: 401 PASS; authorized read: 200 PASS; invalid input: 400 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/applications/:id | P.APPLICATIONS_READ | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER permitted work: 200 PASS; RECRUITER permitted work: 200 PASS; REVIEWER permitted work: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/applications/:id/timeline | P.APPLICATIONS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| PATCH | /api/v1/applications/:id/status | P.APPLICATIONS_UPDATE_STATUS | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/applications/:id/assignee | P.APPLICATIONS_UPDATE_STATUS | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/applications/:id/remarks | P.HR_REMARKS_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/health/live | PUBLIC / own capability validation | missing authentication: 200 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/health | PUBLIC / own capability validation | missing authentication: 200 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/health/ready | PUBLIC / own capability validation | missing authentication: 200 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/integrations/careers/applications | PUBLIC / own capability validation | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews | P.INTERVIEWS_INVITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/interviews | P.INTERVIEWS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/interviews/initial | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/interviews/me | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/interviews/:id | Authentication/service-specific guard | missing authentication: 401 PASS; missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER permitted work: 200 PASS; RECRUITER permitted work: 200 PASS; REVIEWER permitted work: 200 PASS; invalid input: 400 PASS; missing resource: 404 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/interviews/:id/progress | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/interviews/:id/consent | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/interviews/:id/consent | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews/:id/consent/withdraw | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews/:id/start | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews/:id/resume | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews/:id/interrupt | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PUT | /api/v1/interviews/:id/answers/:questionId | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews/:id/submit | P.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/interviews/:id/cancel | P.INTERVIEWS_INVITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/notifications | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| PATCH | /api/v1/notifications/:id/read | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/notifications/read-all | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/question-sets | PERMISSIONS.QUESTION_SETS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/question-sets/versions/:versionCode | PERMISSIONS.QUESTION_SETS_READ | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/question-sets/:setCode/drafts | PERMISSIONS.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PUT | /api/v1/question-sets/versions/:versionCode | PERMISSIONS.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/question-sets/versions/:versionCode/publish | PERMISSIONS.QUESTION_SETS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/job-roles | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/recordings/policy | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/recordings | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/recordings | "interviews:take" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/recordings/:id/parts | "interviews:take" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PUT | /api/v1/recordings/:id/parts/:partNumber/blob | PUBLIC / own capability validation | missing authentication: 409 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/recordings/:id/complete | "interviews:take" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/recordings/:id/heartbeat | "interviews:take" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/recordings/:id/recover | "interviews:take" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/recordings/:id/events | "interviews:take" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/recordings/:id/playback | "interviews:review" | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/recordings/:id/stream | PUBLIC / own capability validation | missing authentication: 404 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| DELETE | /api/v1/recordings/:id | Authentication/service-specific guard | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/recruitment/pipeline | P.APPLICATIONS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/recruitment/statuses | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/hr-reviews | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER permitted work: 200 PASS; RECRUITER permitted work: 200 PASS; REVIEWER permitted work: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/hr-reviews/:id | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/hr-reviews/:id | P.INTERVIEWS_REVIEW | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/assessments | P.ASSESSMENTS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/assessments/:id | P.ASSESSMENTS_READ | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER permitted work: 200 PASS; RECRUITER permitted work: 200 PASS; REVIEWER permitted work: 200 PASS; missing resource: 404 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/stt/health | PERMISSIONS.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/stt/sessions | PERMISSIONS.INTERVIEWS_TAKE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/user-deletions | P.CANDIDATES_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/user-deletions/:id | P.CANDIDATES_READ | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/user-deletions/:id/retry | P.CANDIDATES_READ | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/users/assignees | PERMISSIONS.APPLICATIONS_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/users | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER forbidden administration: 403 PASS; RECRUITER forbidden administration: 403 PASS; REVIEWER forbidden administration: 403 PASS; invalid input: 400 PASS; SQL-like search stays data: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/users/:id | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS; missing authentication: 401 PASS; authorized read: 200 PASS; authorized read: 200 PASS; invalid input: 400 PASS; missing resource: 404 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/users | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/users/:id | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/users/:id/roles | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/users/:id/status | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| PATCH | /api/v1/users/:id/candidate | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/users/:id/deletion-preview | PERMISSIONS.CANDIDATES_READ | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| POST | /api/v1/users/:id/deletion-request | PERMISSIONS.CANDIDATES_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| DELETE | /api/v1/users/:id | PERMISSIONS.CANDIDATES_WRITE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| GET | /api/v1/voice-settings | Authentication/service-specific guard | missing authentication: 401 PASS; authorized read: 200 PASS | Authenticated read + missing-auth check |
| GET | /api/v1/admin/voice-settings | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS; authorized read: 200 PASS; HR_MANAGER forbidden administration: 403 PASS; RECRUITER forbidden administration: 403 PASS; REVIEWER forbidden administration: 403 PASS | Authenticated read + missing-auth check |
| PUT | /api/v1/admin/voice-settings | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |
| POST | /api/v1/admin/voice-settings/reset | PERMISSIONS.USERS_MANAGE | missing authentication: 401 PASS | Missing-auth checked; other permutations NOT TESTED here / see journeys |

## All explicit HTTP assertions

| Method | Request path | Scenario | Actual status | Expected | Result |
| --- | --- | --- | --- | --- | --- |
| GET | /analytics/summary | missing authentication | 401 | 401/403 | PASS |
| GET | /analytics/activity | missing authentication | 401 | 401/403 | PASS |
| GET | /analytics/overview | missing authentication | 401 | 401/403 | PASS |
| GET | /api-usage/overview | missing authentication | 401 | 401/403 | PASS |
| GET | /api-usage/history | missing authentication | 401 | 401/403 | PASS |
| GET | /api-usage/provider | missing authentication | 401 | 401/403 | PASS |
| GET | /ai/usage | missing authentication | 401 | 401/403 | PASS |
| GET | /ai/rubrics | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/rubrics/prepare | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/rubrics/00000000-0000-4000-8000-000000000001/generate | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/rubrics/00000000-0000-4000-8000-000000000001/drafts | missing authentication | 401 | 401/403 | PASS |
| PUT | /ai/rubrics/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/rubrics/00000000-0000-4000-8000-000000000001/approve | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/rubrics/approve-drafts | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/reports/00000000-0000-4000-8000-000000000001/retry | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/interviews/00000000-0000-4000-8000-000000000001/assess | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/reports/00000000-0000-4000-8000-000000000001/reassess | missing authentication | 401 | 401/403 | PASS |
| POST | /ai/reports/00000000-0000-4000-8000-000000000001/corrections | missing authentication | 401 | 401/403 | PASS |
| GET | /audit-logs | missing authentication | 401 | 401/403 | PASS |
| POST | /admin-auth/login | missing authentication | 400 | 200/400/401/403/404/409/422/503 | PASS |
| GET | /admin-auth/me | missing authentication | 401 | 401/403 | PASS |
| POST | /admin-auth/logout | missing authentication | 401 | 401/403 | PASS |
| POST | /admin-auth/revoke-sessions | missing authentication | 401 | 401/403 | PASS |
| POST | /admin-auth/change-password | missing authentication | 401 | 401/403 | PASS |
| GET | /admin-auth/accounts | missing authentication | 401 | 401/403 | PASS |
| POST | /admin-auth/accounts | missing authentication | 401 | 401/403 | PASS |
| PATCH | /admin-auth/accounts/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /admin-auth/audit | missing authentication | 401 | 401/403 | PASS |
| GET | /auth/me | missing authentication | 401 | 401/403 | PASS |
| GET | /candidates | missing authentication | 401 | 401/403 | PASS |
| GET | /candidates/me | missing authentication | 401 | 401/403 | PASS |
| GET | /candidates/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| POST | /candidates | missing authentication | 401 | 401/403 | PASS |
| PATCH | /candidates/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| PATCH | /candidates/00000000-0000-4000-8000-000000000001/account-status | missing authentication | 401 | 401/403 | PASS |
| GET | /candidates/00000000-0000-4000-8000-000000000001/deletion-preview | missing authentication | 401 | 401/403 | PASS |
| DELETE | /candidates/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /applications | missing authentication | 401 | 401/403 | PASS |
| GET | /applications/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /applications/00000000-0000-4000-8000-000000000001/timeline | missing authentication | 401 | 401/403 | PASS |
| PATCH | /applications/00000000-0000-4000-8000-000000000001/status | missing authentication | 401 | 401/403 | PASS |
| PATCH | /applications/00000000-0000-4000-8000-000000000001/assignee | missing authentication | 401 | 401/403 | PASS |
| POST | /applications/00000000-0000-4000-8000-000000000001/remarks | missing authentication | 401 | 401/403 | PASS |
| GET | /health/live | missing authentication | 200 | 200/400/401/403/404/409/422/503 | PASS |
| GET | /health | missing authentication | 200 | 200/400/401/403/404/409/422/503 | PASS |
| GET | /health/ready | missing authentication | 200 | 200/400/401/403/404/409/422/503 | PASS |
| POST | /integrations/careers/applications | missing authentication | 401 | 200/400/401/403/404/409/422/503 | PASS |
| POST | /interviews | missing authentication | 401 | 401/403 | PASS |
| GET | /interviews | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/initial | missing authentication | 401 | 401/403 | PASS |
| GET | /interviews/me | missing authentication | 401 | 401/403 | PASS |
| GET | /interviews/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /interviews/00000000-0000-4000-8000-000000000001/progress | missing authentication | 401 | 401/403 | PASS |
| GET | /interviews/00000000-0000-4000-8000-000000000001/consent | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/consent | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/consent/withdraw | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/start | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/resume | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/interrupt | missing authentication | 401 | 401/403 | PASS |
| PUT | /interviews/00000000-0000-4000-8000-000000000001/answers/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/submit | missing authentication | 401 | 401/403 | PASS |
| POST | /interviews/00000000-0000-4000-8000-000000000001/cancel | missing authentication | 401 | 401/403 | PASS |
| GET | /notifications | missing authentication | 401 | 401/403 | PASS |
| PATCH | /notifications/00000000-0000-4000-8000-000000000001/read | missing authentication | 401 | 401/403 | PASS |
| POST | /notifications/read-all | missing authentication | 401 | 401/403 | PASS |
| GET | /question-sets | missing authentication | 401 | 401/403 | PASS |
| GET | /question-sets/versions/QA-MISSING | missing authentication | 401 | 401/403 | PASS |
| POST | /question-sets/QA-MISSING/drafts | missing authentication | 401 | 401/403 | PASS |
| PUT | /question-sets/versions/QA-MISSING | missing authentication | 401 | 401/403 | PASS |
| POST | /question-sets/versions/QA-MISSING/publish | missing authentication | 401 | 401/403 | PASS |
| GET | /job-roles | missing authentication | 401 | 401/403 | PASS |
| GET | /recordings/policy | missing authentication | 401 | 401/403 | PASS |
| GET | /recordings | missing authentication | 401 | 401/403 | PASS |
| POST | /recordings | missing authentication | 401 | 401/403 | PASS |
| POST | /recordings/00000000-0000-4000-8000-000000000001/parts | missing authentication | 401 | 401/403 | PASS |
| PUT | /recordings/00000000-0000-4000-8000-000000000001/parts/1/blob | missing authentication | 409 | 200/400/401/403/404/409/422/503 | PASS |
| POST | /recordings/00000000-0000-4000-8000-000000000001/complete | missing authentication | 401 | 401/403 | PASS |
| POST | /recordings/00000000-0000-4000-8000-000000000001/heartbeat | missing authentication | 401 | 401/403 | PASS |
| POST | /recordings/00000000-0000-4000-8000-000000000001/recover | missing authentication | 401 | 401/403 | PASS |
| POST | /recordings/00000000-0000-4000-8000-000000000001/events | missing authentication | 401 | 401/403 | PASS |
| GET | /recordings/00000000-0000-4000-8000-000000000001/playback | missing authentication | 401 | 401/403 | PASS |
| GET | /recordings/00000000-0000-4000-8000-000000000001/stream | missing authentication | 404 | 200/400/401/403/404/409/422/503 | PASS |
| DELETE | /recordings/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /recruitment/pipeline | missing authentication | 401 | 401/403 | PASS |
| GET | /recruitment/statuses | missing authentication | 401 | 401/403 | PASS |
| GET | /hr-reviews | missing authentication | 401 | 401/403 | PASS |
| GET | /hr-reviews/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| PATCH | /hr-reviews/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /assessments | missing authentication | 401 | 401/403 | PASS |
| GET | /assessments/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /stt/health | missing authentication | 401 | 401/403 | PASS |
| POST | /stt/sessions | missing authentication | 401 | 401/403 | PASS |
| GET | /user-deletions | missing authentication | 401 | 401/403 | PASS |
| GET | /user-deletions/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| POST | /user-deletions/00000000-0000-4000-8000-000000000001/retry | missing authentication | 401 | 401/403 | PASS |
| GET | /users/assignees | missing authentication | 401 | 401/403 | PASS |
| GET | /users | missing authentication | 401 | 401/403 | PASS |
| GET | /users/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| POST | /users | missing authentication | 401 | 401/403 | PASS |
| PATCH | /users/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| PATCH | /users/00000000-0000-4000-8000-000000000001/roles | missing authentication | 401 | 401/403 | PASS |
| PATCH | /users/00000000-0000-4000-8000-000000000001/status | missing authentication | 401 | 401/403 | PASS |
| PATCH | /users/00000000-0000-4000-8000-000000000001/candidate | missing authentication | 401 | 401/403 | PASS |
| GET | /users/00000000-0000-4000-8000-000000000001/deletion-preview | missing authentication | 401 | 401/403 | PASS |
| POST | /users/00000000-0000-4000-8000-000000000001/deletion-request | missing authentication | 401 | 401/403 | PASS |
| DELETE | /users/00000000-0000-4000-8000-000000000001 | missing authentication | 401 | 401/403 | PASS |
| GET | /voice-settings | missing authentication | 401 | 401/403 | PASS |
| GET | /admin/voice-settings | missing authentication | 401 | 401/403 | PASS |
| PUT | /admin/voice-settings | missing authentication | 401 | 401/403 | PASS |
| POST | /admin/voice-settings/reset | missing authentication | 401 | 401/403 | PASS |
| GET | /analytics/summary | authorized read | 200 | 200 | PASS |
| GET | /analytics/activity | authorized read | 200 | 200 | PASS |
| GET | /analytics/overview | authorized read | 200 | 200 | PASS |
| GET | /api-usage/overview | authorized read | 200 | 200 | PASS |
| GET | /api-usage/history | authorized read | 200 | 200 | PASS |
| GET | /ai/usage | authorized read | 200 | 200 | PASS |
| GET | /ai/rubrics | authorized read | 200 | 200 | PASS |
| GET | /audit-logs | authorized read | 200 | 200 | PASS |
| GET | /admin-auth/me | authorized read | 200 | 200 | PASS |
| GET | /admin-auth/accounts | authorized read | 200 | 200 | PASS |
| GET | /admin-auth/audit | authorized read | 200 | 200 | PASS |
| GET | /auth/me | authorized read | 200 | 200 | PASS |
| GET | /candidates | authorized read | 200 | 200 | PASS |
| GET | /candidates/324b4d0a-0333-4655-95b3-1af973ea897d | authorized read | 200 | 200 | PASS |
| GET | /applications | authorized read | 200 | 200 | PASS |
| GET | /applications/15f4c07d-ef0e-4032-ba24-a058de0aa4d0 | authorized read | 200 | 200 | PASS |
| GET | /applications/15f4c07d-ef0e-4032-ba24-a058de0aa4d0/timeline | authorized read | 200 | 200 | PASS |
| GET | /interviews | authorized read | 200 | 200 | PASS |
| GET | /interviews/b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb | authorized read | 200 | 200 | PASS |
| GET | /interviews/b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb/progress | authorized read | 200 | 200 | PASS |
| GET | /interviews/b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb/consent | authorized read | 200 | 200 | PASS |
| GET | /notifications | authorized read | 200 | 200 | PASS |
| GET | /question-sets | authorized read | 200 | 200 | PASS |
| GET | /job-roles | authorized read | 200 | 200 | PASS |
| GET | /recordings/policy | authorized read | 200 | 200 | PASS |
| GET | /recordings?sessionId=b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb | authorized read | 200 | 200 | PASS |
| GET | /recruitment/pipeline | authorized read | 200 | 200 | PASS |
| GET | /recruitment/statuses | authorized read | 200 | 200 | PASS |
| GET | /hr-reviews | authorized read | 200 | 200 | PASS |
| GET | /assessments | authorized read | 200 | 200 | PASS |
| GET | /assessments/18259fba-3a9d-4507-9110-af9fcbb499ec | authorized read | 200 | 200 | PASS |
| GET | /user-deletions | authorized read | 200 | 200 | PASS |
| GET | /users/assignees | authorized read | 200 | 200 | PASS |
| GET | /users | authorized read | 200 | 200 | PASS |
| GET | /users/bb0c4961-5c5e-4457-b322-7b1076ef3635 | authorized read | 200 | 200 | PASS |
| GET | /users/2e8b0515-9792-48d9-b445-0a487c09d21a/deletion-preview | authorized read | 200 | 200 | PASS |
| GET | /voice-settings | authorized read | 200 | 200 | PASS |
| GET | /admin/voice-settings | authorized read | 200 | 200 | PASS |
| GET | /users | HR_MANAGER forbidden administration | 403 | 403 | PASS |
| GET | /admin-auth/accounts | HR_MANAGER forbidden administration | 403 | 403 | PASS |
| GET | /admin/voice-settings | HR_MANAGER forbidden administration | 403 | 403 | PASS |
| GET | /api-usage/overview | HR_MANAGER forbidden administration | 403 | 403 | PASS |
| GET | /candidates | HR_MANAGER permitted work | 200 | 200 | PASS |
| GET | /applications/15f4c07d-ef0e-4032-ba24-a058de0aa4d0 | HR_MANAGER permitted work | 200 | 200 | PASS |
| GET | /interviews/b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb | HR_MANAGER permitted work | 200 | 200 | PASS |
| GET | /assessments/18259fba-3a9d-4507-9110-af9fcbb499ec | HR_MANAGER permitted work | 200 | 200 | PASS |
| GET | /hr-reviews | HR_MANAGER permitted work | 200 | 200 | PASS |
| POST | /admin-auth/accounts | HR_MANAGER role escalation blocked | 403 | 403 | PASS |
| GET | /users | RECRUITER forbidden administration | 403 | 403 | PASS |
| GET | /admin-auth/accounts | RECRUITER forbidden administration | 403 | 403 | PASS |
| GET | /admin/voice-settings | RECRUITER forbidden administration | 403 | 403 | PASS |
| GET | /api-usage/overview | RECRUITER forbidden administration | 403 | 403 | PASS |
| GET | /candidates | RECRUITER permitted work | 200 | 200 | PASS |
| GET | /applications/15f4c07d-ef0e-4032-ba24-a058de0aa4d0 | RECRUITER permitted work | 200 | 200 | PASS |
| GET | /interviews/b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb | RECRUITER permitted work | 200 | 200 | PASS |
| GET | /assessments/18259fba-3a9d-4507-9110-af9fcbb499ec | RECRUITER permitted work | 200 | 200 | PASS |
| GET | /hr-reviews | RECRUITER permitted work | 200 | 200 | PASS |
| POST | /admin-auth/accounts | RECRUITER role escalation blocked | 403 | 403 | PASS |
| GET | /users | REVIEWER forbidden administration | 403 | 403 | PASS |
| GET | /admin-auth/accounts | REVIEWER forbidden administration | 403 | 403 | PASS |
| GET | /admin/voice-settings | REVIEWER forbidden administration | 403 | 403 | PASS |
| GET | /api-usage/overview | REVIEWER forbidden administration | 403 | 403 | PASS |
| GET | /candidates | REVIEWER permitted work | 200 | 200 | PASS |
| GET | /applications/15f4c07d-ef0e-4032-ba24-a058de0aa4d0 | REVIEWER permitted work | 200 | 200 | PASS |
| GET | /interviews/b0e2c7d4-98f3-4758-90b6-e2ff1d3a11fb | REVIEWER permitted work | 200 | 200 | PASS |
| GET | /assessments/18259fba-3a9d-4507-9110-af9fcbb499ec | REVIEWER permitted work | 200 | 200 | PASS |
| GET | /hr-reviews | REVIEWER permitted work | 200 | 200 | PASS |
| POST | /admin-auth/accounts | REVIEWER role escalation blocked | 403 | 403 | PASS |
| GET | /analytics/summary | reviewer analytics denied | 403 | 403 | PASS |
| GET | /users?limit=101 | invalid input | 400 | 400 | PASS |
| GET | /candidates?page=0 | invalid input | 400 | 400 | PASS |
| GET | /applications?sortDir=invalid | invalid input | 400 | 400 | PASS |
| GET | /interviews/not-a-uuid | invalid input | 400 | 400 | PASS |
| GET | /users/not-a-uuid | invalid input | 400 | 400 | PASS |
| GET | /users/00000000-0000-4000-8000-000000000001 | missing resource | 404 | 404 | PASS |
| GET | /interviews/00000000-0000-4000-8000-000000000001 | missing resource | 404 | 404 | PASS |
| GET | /assessments/00000000-0000-4000-8000-000000000001 | missing resource | 404 | 404 | PASS |
| GET | /users?search='%20OR%201%3D1%20-- | SQL-like search stays data | 200 | 200 | PASS |
| POST | /admin-auth/accounts | cross-origin mutation rejected | 403 | 403 | PASS |


Additional evidence: [candidate-security](evidence/candidate-security.json), [question-sets](evidence/question-sets.json), [dashboard-counts](evidence/dashboard-counts.json), [candidate-browser](evidence/candidate-browser.json), [staff-work](evidence/staff-work.json), [permanent-deletion](evidence/permanent-deletion.json).

The API sweep checked sensitive response key names, malformed IDs/pagination, missing resources, role restrictions, SQL-like search as data and cross-origin staff mutation rejection. It is not a complete penetration test. Rate limits, provider outages and retry behavior also have unit tests; no unbounded provider/load calls were made.
