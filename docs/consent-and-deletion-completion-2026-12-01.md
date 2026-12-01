# InterviewOS — consent recovery and permanent deletion completion report

1 December 2026 · Asia/Karachi

## Results

The screenshot's consent dead end is fixed. Explicit renewed consent is saved and read back before screen sharing becomes available. Both a recovered interview and a fresh interview completed real Chrome capture, four answer saves, submission and PostgreSQL recording persistence using synthetic devices.

Permanent user deletion is implemented through a durable PostgreSQL job, official Firebase Admin SDK, verified private-storage removal, database cleanup, permission checks, typed confirmation, progress and retry UI. The end-to-end browser test used an assigned HR operator and a newly created disposable candidate in the isolated test database. Production Firebase deletion was not exercised by automated tests.

The earlier NVIDIA truncation work remains intact. Its version-2 report is still COMPLETED with four successful free NVIDIA calls and zero recorded cost. Detailed diagnosis, token counts and source preservation are in [the preceding completion report](completion-report-2026-12-01.md).

## Recording consent investigation

The live interview `2fda4df5-142c-4aa0-9adf-0e3b80fd1dd5` had an IN_PROGRESS session but latest consent `0b609ab0-b9b6-4cc0-bdc9-4a98b6a0c45c` was withdrawn and had an alternative-assessment request. The server was correctly rejecting capture; local checked boxes could not renew that consent. Optional shared audio was also disabled by the saved grant, and the request DTO did not persist that preference. Interrupted sessions could reach resume rejection without a usable renewal route.

Before editing, real Chrome reproduced checked required/monitoring boxes, disabled optional audio and disabled Start Screen Sharing on a disposable reproduction of that legacy state. A normal withdrawn/interrupted fixture also reproduced HTTP 409 RECORDING_CONSENT_REQUIRED. The reproduction changed only the disposable fixture to reproduce the legacy IN_PROGRESS state.

Changes:

- Added explicit Review & Confirm Consent in preflight; POST followed by GET verifies the same newly saved grant. Screen sharing still requires valid current server consent.
- Kept the first consent checkbox as an explicit action after withdrawal. No real candidate consent was renewed automatically.
- Made optional shared audio independently selectable and persisted it through DTO/service/API changes. Unchecked audio does not prevent start.
- Kept edits during focus refresh and Retry Setup; recheck on focus/pageshow and invalidate consent queries after consent changes.
- Routed interrupted sessions with invalid consent back to review, and refreshed both consent and portal queries on retry.
- Exposed loading, saving, ready and recovery states without removing the user's confirmed answers or existing recording segments.

### Recording verification

| Flow | Session | PostgreSQL outcome |
|---|---|---|
| Withdrawn-consent recovery | 557ae71c-a48e-4c5f-857c-3568b9d1bcf0 | SUBMITTED; 4 confirmed answers; recording 99d2c128-a491-4532-a321-779815d3e7db UPLOADED, 5,739,156 bytes |
| Fresh consent/interview | d70c2ae5-aa71-484c-a002-1467efe2f479 | SUBMITTED; 4 confirmed answers; recording 7ea9cb37-5a10-4840-b08a-9ce36bec573c UPLOADED, 2,694,940 bytes |

Both recording consent references belong to the correct candidate/session. Chrome used native MediaRecorder, actual HTTP part uploads and simulated screen-picker cancellation followed by successful Retry Setup. HR playback decoded 1280×720 video, readyState 4, advancing playback time and no video error. Three hard refreshes preserved playback. The repeated settled-server check recorded no hydration warnings.

Candidate browser runs recorded no hydration warnings. Initial admin runs during concurrent compilation recorded an attribute/React-ID mismatch; a settled repeat was clean. This does not prove the intermittent warning's root cause. No extra hydration suppression was introduced.

The original live withdrawn consent and alternative request remain preserved. Browser tests used synthetic camera/microphone and typed answers; physical devices and live spoken Deepgram transcription were not tested.

Artifacts: `tmp/consent-regression-before.json`, `tmp/consent-regression-before.png`, `tmp/consent-regression-after.json`, `tmp/consent-regression-after.png`, `tmp/recording-browser-results.json` and `tmp/recording-playback-results.json`. The runnable verification scripts are listed below.

## Previous deletion architecture and dependency map

Previously Firebase deletion happened before the database transaction. Historical candidate accounts were anonymized while their interviews, answers and recordings remained. That was not permanent erasure and there was no durable multi-system retry job.

The complete pre-change relationship audit is [permanent-deletion-dependency-map.md](permanent-deletion-dependency-map.md); actual PostgreSQL foreign-key snapshots are saved in `tmp/deletion-foreign-keys-development.json` and `tmp/deletion-foreign-keys-test.json`.

| Parent/reference | Treatment |
|---|---|
| User → Candidate | Explicit candidate deletion; the original user FK alone was SetNull |
| User → AuthIdentity, UserRole, recipient Notification | Database cascades |
| User → AdminCredential → AdminSession | Explicit credential removal; sessions cascade; existing sessions revoked at acceptance |
| Candidate → Applications, InterviewSessions, InterviewConsents | Cascades after restricted dependencies are removed |
| Application → RecruitmentEvent, HrRemark, HrReview, InterviewSession | Cascades for the deleted candidate only |
| InterviewSession → SessionQuestion, Answer, Transcript, ProgressEvent, Consent, AssessmentReport | Cascades |
| InterviewRecording → RecordingSegment, InterviewSessionEvent | Delete recording first; children cascade; session FK otherwise restricts deletion |
| AssessmentReport → Criterion, Observation | Cascades |
| AssessmentReport → Correction, LLMRequestUsage | Explicit deletion before report cascade |
| NLP/findings/checkpoints/rubric snapshots | Candidate-specific JSON removed with the report |
| MediaAsset | Verify physical object removal, then explicitly remove metadata |
| Audit/Notification/IntegrationReference entity IDs | Collect child IDs too; remove owned references, minimize retained staff attribution |
| Staff attribution | SetNull where supported; HrRemark author changed to nullable/SetNull to retain other candidates' notes |
| Non-FK updater/approver references | Null system/rubric/voice updater references; retained correction attribution uses the deletion operation reference |
| Shared QuestionSet/Version/Question/Rubric/JobRole | Preserved |

## Permission matrix

This repository has SUPER_ADMIN, HR_MANAGER, RECRUITER, REVIEWER and CANDIDATE; it has no separate ADMIN enum or organization model. The implementation uses existing roles and assignment scope.

| Operator | Candidate deletion | Staff deletion |
|---|---|---|
| SUPER_ADMIN | Eligible candidates | Eligible non-protected staff, explicit users:delete_staff and fresh current administrator password |
| HR_MANAGER | candidates:delete; every linked application must be assigned to the operator | Denied |
| RECRUITER / REVIEWER | Not granted by default | Denied |
| CANDIDATE | Denied | Denied |

Self-deletion and every SUPER_ADMIN target are blocked, including the last Super Admin. `SystemSetting` key `deletion-hold:<user UUID>` with value true blocks confirmation. Server authorization is checked independently of UI controls. Deletion status/retry is limited to Super Admin or the original permitted operator.

## API and UI changes

Existing routes reused:

- GET /users/:id/deletion-preview
- DELETE /users/:id — requires confirm=true, exact DELETE and the current previewToken; password for staff deletion
- GET /candidates/:id/deletion-preview and DELETE /candidates/:id — delegate to the same workflow for linked accounts

New operation routes:

- GET /user-deletions
- GET /user-deletions/:id
- POST /user-deletions/:id/retry

Candidate list, candidate profile, user management and administrator-account screens use the shared accessible confirmation dialog. It shows identity, Firebase association, counts, blockers, backup disclosure, exact typed confirmation and fresh-password input where required. Pending cleanup is not displayed as success. The operations panel survives refresh and offers retry after bounded automatic attempts are exhausted. React Query invalidation refreshes active lists, counts and dashboards on completion/closing progress.

## Durable execution and recovery

Confirmation locks the target, verifies impact again, creates one unique job, disables the user, marks the candidate pending deletion, revokes local admin sessions, cancels open interviews and pending assessments, and marks recordings unavailable. Existing STT connections recheck account availability every five seconds. Firebase UID tombstones prevent old verified tokens from provisioning a deleted account again.

Workers claim jobs with PostgreSQL SKIP LOCKED and a lease. States are DELETION_PENDING → EXTERNAL_CLEANUP → DATABASE_CLEANUP → COMPLETED, with RETRY_REQUIRED and PARTIALLY_FAILED. Automatic retries use exponential backoff (20 seconds initially, capped at 5 minutes) and five attempts per authorized retry cycle. A stale lease on the final attempt becomes visible as PARTIALLY_FAILED. Explicit retries are audited.

Firebase is addressed by the exact internal UID and checked against its captured creation time; email is a consistency check, never the lookup authority. Refresh tokens are revoked, the account deleted, and getUser must return auth/user-not-found. Already-missing identities are idempotent. Local credential prefixes do not call Firebase.

Storage aborts multipart uploads, removes the actual object, verifies absence and checkpoints each object. S3 reviewer playback now uses the application stream endpoint, as local playback already did, so a previously issued application capability is rejected when recording deletion starts. Byte-range streaming is retained. Already downloaded/buffered bytes cannot be recalled.

Database cleanup is transactional, with explicit restricted-dependency ordering and final absence checks. Completion clears raw Firebase UID, object paths and child-ID inventory from the durable job; minimal operation/target/operator references, counts, outcomes and hashed UID remain. Safe error codes exclude candidate content and provider secrets.

## Genuine deletion verification

The test uses the real isolated PostgreSQL database, official Firebase Admin SDK connected to the local Firebase Auth emulator, and actual private local files. Failure injection wraps real dependencies to simulate storage, Firebase and transaction outages. S3 range/signing verification is mocked; no live S3 bucket or production Firebase account was deleted by the tests.

Verified: exact typed confirmation; assigned HR allowed; out-of-scope HR and recruiter denied; retention hold; immediate account rejection; existing playback link rejection; concurrent duplicate requests; official emulator UID deletion; physical object absence; child/reference cleanup; restart by a newly constructed worker; five-attempt exhaustion; audited explicit retry; database failure after Firebase cleanup; Firebase identity-generation mismatch; stale repeated request cannot delete a recreated UID; staff fresh password; local credential deletion; unrelated user/question/rubric counts unchanged.

Latest disposable operation: `62f33046-8dad-452b-af85-15744476cd34`. Firebase UID: `deletion-fixture-f396501a-b0e2-4312-8c07-05cb33d734f3-history`. Final Firebase result: auth/user-not-found. Physical object `interviews/960a5970-7e00-4161-a60a-123e00b8d324/62a491b6-7242-4cab-94f6-ca63bf770339.webm`: HEAD absent. Additional notification, audit and integration references to the fixture answer were asserted absent.

| Table | Exact disposable row checked | Remaining |
|---|---|---:|
| users | f8ca9d22-9092-43b8-96a5-d962639ce77e | 0 |
| candidates | 889095b4-a665-4004-bca9-ab207d490bb0 | 0 |
| applications | 7a5365a6-6cf0-4652-8ee8-767b016e14e6 | 0 |
| interview_sessions | 960a5970-7e00-4161-a60a-123e00b8d324 | 0 |
| interview_session_questions | c8a1843c-3a1d-4b9f-895a-2790ef8dd914 | 0 |
| interview_answers | 692e5794-5391-44ef-a386-e3d863e05e29 | 0 |
| interview_transcripts | 7c7cf7f6-41c7-4618-8a5f-da37138a903a | 0 |
| interview_progress_events | f9fef6b3-db70-4246-96e2-021d416f3111 | 0 |
| interview_consents | 7361bee6-3ba0-4001-ad86-a156c1921cd5 | 0 |
| interview_recordings | 62a491b6-7242-4cab-94f6-ca63bf770339 | 0 |
| recording_segments | ccc736e1-72c0-4ae9-9b8c-18241998a85d | 0 |
| interview_session_events | 42fb7945-d915-4d21-8681-225eddc67c07 | 0 |
| assessment_reports | 5890b222-3712-4ad6-b615-94da24ede196 | 0 |
| assessment_criteria | 8480d686-1d2b-4ca4-bfc9-1d74e08a390b | 0 |
| assessment_observations | 4a08a406-e1e1-4b07-9100-83b8f21e71d3 | 0 |
| assessment_corrections | c00725f2-e2d1-4fd7-9c23-e263aaa07432 | 0 |
| llm_request_usage | 9972316f-ca85-40e0-93fb-b6e98d4e9991 | 0 |
| hr_reviews | b6fbae8d-6594-4c09-9350-6f9e42b8c153 | 0 |
| hr_remarks | 412ca688-21cb-45d2-a2d9-aa21a072e894 | 0 |
| recruitment_events | 6765abca-40c3-402e-999e-b4cdecc4a05f | 0 |

Machine-readable evidence: `tmp/permanent-deletion-verification.json`.

The final real Chrome deletion test logged zero hydration warnings, verified visible pending progress, and received HTTP 200 with DELETION_PENDING and deleted=false, ran the durable worker, observed COMPLETED in PostgreSQL, and displayed the same operation after refresh. Screenshot: `tmp/deletion-browser-completed.png`; result: `tmp/deletion-browser-verification.json`. The test operator was an assigned HR account and the target was a new disposable local test user.

## Backups and migration

Before schema changes, 39 public tables in each database were snapshotted consistently, encrypted with Windows DPAPI CurrentUser, restricted to the current Windows identity by directory ACL, decrypted in memory and SHA-256 verified.

- `database/backups/encrypted/before-permanent-deletion-development-1796136613152.dpapi`
- `database/backups/encrypted/before-permanent-deletion-test-1796136614258.dpapi`

Migration `20261201150000_permanent_user_deletion` was applied to development and test: durable job table/index, nullable HrRemark author with SetNull, and explicit deletion permissions. No reset or global seed was run. Existing credentials and Super Admin accounts were not recreated.

Deletion removes active data; it does not rewrite existing backups or recall exported PDFs. Backup copies must remain access-controlled under the operator's retention policy. Before restoring an older backup, retain current deletion tombstones and reapply completed deletions before serving application traffic. This change does not introduce an automated expiry policy for pre-existing backups.

## Regression and build results

| Check | Result |
|---|---|
| Backend authentication/security | 120 passed; updated UID/tombstone subset then passed 16 tests, including the new reprovision-block test |
| Backend recording/storage | 67 passed |
| Backend assessment/provider/worker | 69 passed |
| Full frontend suite | 272 passed; 8 opt-in emulator tests skipped |
| Final deletion/management UI subset | 7 passed after final UI changes |
| Disposable PostgreSQL/Firebase/storage integration | Passed; 20 table rows verified absent plus indirect references |
| Chrome recovered and fresh interviews | Passed with synthetic devices and typed answers |
| Chrome HR saved playback/refresh | Passed; settled repeat logged zero hydration warnings |
| Chrome assigned-HR permanent deletion/refresh | Final rerun passed, including visible pending progress and zero hydration warnings |
| Backend/frontend type checking, lint and builds | Passed |
| Git whitespace check | Passed (line-ending conversion notices only) |

The standard destructive backend Jest global setup was not used. Dedicated auth, recording and assessment configurations were used instead.

## Remaining limits and operational notes

- Physical camera/microphone and live spoken STT remain unverified. Real NVIDIA assessment display remains API-verified, per the earlier accepted Chrome-access limitation; fictional recording/deletion Chrome tests were separate.
- The intermittent admin hydration warning was observed, then absent on settled repeat; its cause remains unproven.
- Generic media in an unconfigured storage bucket is blocked at preview, not falsely erased. S3 versioned buckets remain unsupported for verified erasure. Profile-only candidates without a linked user are not treated as user accounts by this feature.
- Retained backups, independently downloaded files, buffered media and historical logs outside this application's database are not claimed to be instantly erased.
- Worker restart recovery was exercised through durable state and fresh service instances; the shared PostgreSQL daemon was not restarted.
- A changed physical-storage inventory fails closed rather than deleting an unreviewed object. Such a failure needs operator investigation before retry.
- Automated deletion requests in this work used only disposable test accounts. A read-only development check also observed three completed jobs under an existing administrator, separate from the scripted test IDs; those requests were not initiated by these test scripts.
- No GitHub push, deployment, paid-model switch, database reset or credential change was performed.

## Changed files

- `backend/src/common/constants/permissions.ts`
- `backend/src/integrations/storage/recording-storage.ts`
- `backend/src/modules/auth/auth.service.ts`
- `backend/src/modules/candidates/candidates.module.ts`
- `backend/src/modules/interviews/interviews.dto.ts`
- `backend/src/modules/interviews/interviews.service.ts`
- `backend/src/modules/recordings/recordings.service.ts`
- `backend/src/modules/stt/stt.service.ts`
- `backend/src/modules/user-deletion/user-deletion.module.ts`
- `backend/src/modules/user-deletion/user-deletion.service.ts`
- `backend/src/modules/users/users.module.ts`
- `backend/src/worker.ts`
- `backend/test/auth/admin-recruiter-repair.spec.ts`
- `backend/test/auth/user-sync.spec.ts`
- `backend/test/deletion-db/permanent.integration.ts`
- `backend/test/recordings/storage.spec.ts`
- `database/prisma/migrations/20261201150000_permanent_user_deletion/migration.sql`
- `database/prisma/schema.prisma`
- `docs/permanent-deletion-dependency-map.md`
- `frontend/src/app/admin/(app)/settings/accounts/page.tsx`
- `frontend/src/app/candidate/interview/consent/page.tsx`
- `frontend/src/app/candidate/interview/session/page.tsx`
- `frontend/src/components/api/admin/candidate-profile.tsx`
- `frontend/src/components/api/admin/candidates-list.tsx`
- `frontend/src/components/api/admin/deletion-operations.tsx`
- `frontend/src/components/api/admin/management.tsx`
- `frontend/src/components/api/admin/user-deletion-dialog.tsx`
- `frontend/src/components/candidate/flow-gate.tsx`
- `frontend/src/components/interview/recording-session.tsx`
- `frontend/src/lib/api/endpoints.ts`
- `frontend/src/lib/api/types.ts`
- `frontend/src/lib/data/queries.ts`
- `frontend/tests/auth/admin-recruiter-repair.test.jsx`
- `frontend/tests/auth/permanent-deletion.test.jsx`
- `frontend/tests/recording/consent.test.jsx`
- `frontend/tests/recording/recovery-and-playback.test.jsx`
- `scripts/backup-before-user-deletion.cjs`
- `scripts/reproduce-consent-regression.cjs`
- `scripts/verify-consent-recovery-browser.cjs`
- `scripts/verify-consent-recovery-playback.cjs`
- `scripts/verify-deletion-browser.cjs`

This report supplements the preceding NVIDIA/recording report rather than replacing its evidence.

## Re-running isolated checks

From `backend`: `npm run test:auth`, `npm run test:recordings`, `npm run test:assessment`, and `node --import tsx test/deletion-db/permanent.integration.ts` (requires the local Firebase emulator on 9199 and the existing test database). From the repository root, the browser scripts require isolated frontend 3100, API 4100 and fictional runtime fixtures. Do not run the generic backend test command against development data.
