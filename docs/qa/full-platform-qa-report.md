# InterviewOS full-platform QA continuation

Updated 2 December 2026 (Asia/Karachi).

**872 unique controls: 457 tested, 457 PASS, 0 FAIL, 1 BLOCKED, 414 NOT TESTED.** Initial unique PASS was 165; the increase is 292. The initial 2,243 rendered instances and 169 exercised instances deduplicate to 763 unique controls and 165 unique PASS; excluding 18 Next.js development-tool controls gives a 745-control application baseline. Newly discovered modal/actions expand the denominator. Eighteen development-tool controls are retained as EXCLUDED in the ledger and excluded from all application coverage totals. Shared controls and repeated entity rows are deduplicated within each role; roles remain distinct permission contexts. Option selections, repeated refreshes and test assertions are not added as extra controls. [qa2-control-ledger](evidence/qa2-control-ledger.json).

## QA-009 — controlled compatibility result

**CLOSED with regression evidence**. Next.js 15.5.29 embedded React 19.2.0-canary-0bdb9206-20250818 while installed React/ReactDOM were 19.3.1. The controlled baseline reproduced three hydration warnings and broken references on public visits. Its 19 total visits include expired staff-login redirects; those redirects are not counted as successful authenticated baseline checks.

Pinned Next.js **16.4.6** and React/ReactDOM **19.3.1**; the new framework bundles React 19.3.0-canary-278794d7-20261002. This removes the old embedded renderer implicated by the [upstream useId replay issue](https://github.com/vercel/next.js/issues/84029) and [integrated React fix](https://github.com/vercel/next.js/pull/88649). Exact upstream attribution remains an inference; the observed before/after behavior is measured. No warning suppression, client-only rendering escape, or manually substituted IDs was added.

Development: **84 visits**, 0 warnings/errors, 0 broken ID references. Production: **84 visits**, 0 warnings/errors, 0 broken references. After a development-server restart: **42 additional visits**, 0 warnings/errors, 0 broken references. Fresh browser contexts, disabled browser cache, direct navigation, refresh and actual theme-menu interactions cover public pages plus all four staff roles.

Next 16 made Turbopack the production default; this machine reproduced a CSS worker startup failure twice. Production now explicitly retains the existing Webpack builder through next build --webpack, as supported by the [official upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16#opting-out-of-turbopack). The full production build passed, including TypeScript and all 39 generated pages. Development continues with Turbopack. This is a compatibility adjustment, not an additional original application defect.

Evidence: [qa2-hydration-baseline](evidence/qa2-hydration-baseline.json), [qa2-hydration-dev](evidence/qa2-hydration-dev.json), [qa2-hydration-prod](evidence/qa2-hydration-prod.json), [qa2-hydration-dev-restart](evidence/qa2-hydration-dev-restart.json); [production build](evidence/qa2-production-build.log), [retained Turbopack failure](evidence/qa2-turbopack-build-failure.log).

## Regression and interaction checks

| Check | Result / scope | Evidence |
| --- | --- | --- |
| Backend build / lint | PASS | [qa2-gates](evidence/qa2-gates.json) |
| Frontend production build / lint | PASS | [qa2-gates](evidence/qa2-gates.json) |
| Full backend suite | 331 PASS / 0 FAIL; 30 suites | [qa2-backend-tests](evidence/qa2-backend-tests.json) |
| Full frontend suite | 278 PASS / 0 FAIL / 8 opt-in skipped | [qa2-frontend-tests](evidence/qa2-frontend-tests.json) |
| Opt-in Firebase emulator suite | 8 PASS; separate run, no live Firebase | [qa2-gates](evidence/qa2-gates.json) |
| API authorization | 189 PASS plus 10 candidate-isolation PASS | [qa2-api-results](evidence/qa2-api-results.json) |
| Staff navigation | All four roles; desktop/mobile, search, theme, notifications | [qa2-interactions-navigation](evidence/qa2-interactions-navigation.json) |
| Staff filters | All four roles; actual available options/search/paging/refresh | [qa2-interactions-filters](evidence/qa2-interactions-filters.json) |
| Candidate business operations | Admin/HR/Recruiter: creation, search, assignment where permitted, status, remark, refresh; Reviewer create action absent | [qa2-business](evidence/qa2-business.json) |
| Public interactions | See exact result and control evidence | [qa2-public-interactions](evidence/qa2-public-interactions.json) |
| Normal candidate interview | Real Deepgram on synthetic speech; four confirmed answers; 13 uploaded recording chunks | [qa2-live-voice-persistence](evidence/qa2-live-voice-persistence.json) |
| Recovery interview | Four persisted answers; lost-response reconciliation, provider failure fallback, failed save retry, draft restore, interrupted capture | [qa2-recovery-browser](evidence/qa2-recovery-browser.json) |
| Recovered recording playback | All three segments decode and advance; refresh preserves them | [qa2-recovered-playback](evidence/qa2-recovered-playback.json) |
| Permanent deletion | Disposable account only; pending → completed, worker and refreshed UI | [qa2-deletion-browser](evidence/qa2-deletion-browser.json) |
| Saved NVIDIA display | Admin and HR: four exact answers/findings and overall analysis after refresh; real saved data replay, not live staff API login | [qa2-nvidia-display](evidence/qa2-nvidia-display.json) |

## Data preservation

40 live tables, 52 foreign keys, 11 completed migrations: no orphaned rows or duplicate answers/credential emails. Five-table aggregate fingerprints are unchanged. [database-qa2-after](evidence/database-qa2-after.json).

## Dependency security findings

The installed frontend audit reports **15 advisory package entries: 3 critical, 5 high, 7 moderate**. These are not 15 independently reproduced application exploits, and transitive entries overlap. They prevent an unconditional security-ready claim. No forced dependency upgrade or suggested Firebase downgrade was performed. [qa2-dependency-audit](evidence/qa2-dependency-audit.json).

- Critical Vitest/Tinypool and Windows cross-spawn advisories affect development/build tooling. Tests were run locally; no test server was exposed publicly. Exploitability in this application was not established.
- High Firebase/Firestore/gRPC findings are transitive; this application uses Firebase Auth. No Firestore/gRPC certificate exploit was reproduced.
- High Zod collection validation memory exhaustion remains an advisory requiring a separately controlled migration/reachability review. Frontend validation is not relied upon for backend authorization.
- Moderate ESLint/minimatch/mocker advisories also remain. Upgrading multiple unrelated majors during the hydration fix was deliberately avoided; this is recorded as outstanding dependency remediation, not PASS.

## Blocked and untested boundaries

- **BLOCKED:** physical microphone/camera/speaker/screen-picker behavior; real Google OAuth; live Firebase and S3 cleanup. Synthetic devices, Auth Emulator and local storage do not establish those results.
- **NOT TESTED:** exhaustive remaining controls, all cross-browser/device permutations, full screen-reader/contrast certification, production capacity and load.
- The new fictional interviews queued automatic assessments; the isolated worker remains disabled. Existing genuine NVIDIA findings were verified read-only; zero new provider calls or fabricated findings. The Admin/HR display check replays the real controller-serialized data in isolated browsers and does not certify a signed-in live staff API session.
- No live users, recordings, credentials, database schema or Git history were changed. No reset, push or deployment. The existing main services on ports 3000/4000 were not restarted to apply these source changes; only isolated 3100/4100 was exercised.

## Readiness

All 12 originally reproduced application defects are now repaired and retested. No newly reproduced critical/high application defect remains open. **Not an unconditional production approval:** dependency advisories, external/hardware blockers and untested controls remain.

All eight reports are in this directory; the exact unique ledger is linked above.

---

## Initial audit record — historical

The following preserves the first audit's evidence and counts. Its then-open QA-009 status and readiness conclusions are superseded by the continuation findings above. Earlier tests are not counted as newly executed.


Audit of local commit d3165b162d8db2e15ea0d16311c4592019f9a2e8; started December 1, 2026, Pakistan Time (UTC+5). This report distinguishes browser execution, HTTP/database verification, unit tests, source inventory and blocked coverage.

## Outcome

Eleven reproduced application defects were repaired and retested: staff pagination, recording-summary error/retry, Turbopack password-policy resolution, concurrent question publishing, recording heartbeat/event deadlocks, and six mobile layouts. One additional defect, intermittent hydration ID mismatch, remains OPEN (P2). See [bug register](bug-register.md). The final readiness recommendation is conditional; this is not a claim that every possible control/state was independently tested.

37 page routes; 742 source interactive declarations; 2243 rendered role/page control instances inventoried. 169 runtime instances were independently exercised (169 PASS, 0 FAIL). 115 additional named interaction/scenario assertions are recorded separately; these can overlap runtime instances and are **not added** to the unique-control count. Route render/redirect checks do not prove every action on that route.

## Actual workflows

- Candidate: fresh four-question browser interview submitted; one genuine Deepgram transcript and three typed answers; 13 uploaded recording parts; all four exact question/version associations and automatic PENDING report read back from PostgreSQL. [candidate-browser](evidence/candidate-browser.json), [candidate-persistence](evidence/candidate-persistence.json).
- Super Admin, HR Manager, Recruiter and Reviewer: real disposable browser workflows saved reviews and survived refresh; roles matched database actors. HR/Recruiter/Reviewer accounts were created in the actual staff UI and passed first-login password changes. [role-journeys](evidence/role-journeys.json), [staff-work](evidence/staff-work.json).
- Recovery interview: all four answers persisted, HTTP-response-loss reconciliation and save/capture recovery completed; all three saved segments decoded and played after refresh. [recovery-persistence](evidence/recovery-persistence.json), [recovery-playback](evidence/recovery-playback.json).
- Deletion browser: typed confirmation, pending/completed states and refresh verified on a disposable candidate. [deletion-browser](evidence/deletion-browser.json).
- HR: recorded video decoded and played; segment remained after three refreshes. [hr-playback](evidence/hr-playback.json).
- Existing real NVIDIA version 2: COMPLETED/HUMAN_REVIEW_REQUIRED; four successful genuine free-model requests, exact saved findings and overall analysis. No new NVIDIA request was made. [nvidia-persistence](evidence/nvidia-persistence.json).
- Permanent deletion: isolated PostgreSQL + Firebase Auth emulator + real private local files passed scope, immediate revocation, partial failure/retry/restart and unrelated-data preservation. [permanent-deletion](evidence/permanent-deletion.json).
- API audit: 189 explicit checks across 110 discovered method/path declarations, final failures 0; ten additional candidate-isolation checks. [api-results](evidence/api-results.json), [candidate-security](evidence/candidate-security.json).
- Backend final gate: 331 passed / 0 failed. Frontend final gate: 278 passed / 0 failed / 8 skipped. [backend-full-tests](evidence/backend-full-tests.json), [frontend-full-tests](evidence/frontend-full-tests.json).

## Environment and preservation

Live app ports 3000/4000 and PostgreSQL 5432 were preserved. Mutations used isolated 3100/4100, local *_test database, Firebase emulator 9199 and disposable staff/candidates. No real credentials changed, database reset, real-user/media deletion, GitHub push, migration or deployment occurred. Read-only live integrity checks cover 40 tables and 52 foreign keys; detailed before/after hashes are in [database report](database-integrity-report.md). Synthetic devices and fault injection are explicitly labeled.

## Coverage limits

- Real Google OAuth, physical microphone/speakers/camera, and production Firebase/S3 deletion: **BLOCKED**; only configured emulator identities and synthetic browser devices were used.
- Existing real NVIDIA findings were verified read-only. The isolated assessment worker was disabled; the new fictional interviews queued reports without new NVIDIA generation.
- Exhaustive independent execution of every conditional/demo/source control and every API input/role permutation: **NOT TESTED**. Inventory rows retain that limitation rather than claiming PASS.
- Browser tests used isolated Chromium sessions on ports 3100/4100. The user's signed-in Chrome session and existing live staff credentials were not used.
- Bounded local timings are development-server observations, not production capacity or stress-test results.

## Deliverables

- [Routes and controls](route-and-button-inventory.md)
- [Bug register](bug-register.md)
- [Execution matrix](test-execution-matrix.md)
- [API QA](api-qa-report.md)
- [Database integrity](database-integrity-report.md)
- [Security and accessibility](security-and-accessibility-report.md)
- [Production readiness](production-readiness-report.md)

## Earlier work retained

This audit builds on, and does not replace, [live interview/staff completion](../live-interview-and-staff-completion-2026-12-01.md), [recording/NVIDIA completion](../completion-report-2026-12-01.md), and [consent/deletion completion](../consent-and-deletion-completion-2026-12-01.md). Earlier evidence is not counted as a newly executed audit test.

## Screenshots

[Staff defect before](evidence/staff-pagination-before.png) · [after](evidence/staff-pagination-after.png); [recording error before](evidence/recording-summary-before.png) · [after](evidence/recording-summary-after.png); [API Usage mobile after](evidence/layout-_admin_api_usage-after.png); [assessment mobile after](evidence/layout-_admin_assessments-after.png); [voice mobile after](evidence/layout-_admin_interview_setup_voice_settings-after.png).

## Discovered services and workers

- Roles: Candidate, Super Admin, HR Manager, Recruiter and Reviewer. Browser business workflows and API denial checks are listed separately in the execution matrix.
- Integrations: Firebase candidate authentication; local staff/password authentication; Deepgram Nova-3 speech; browser speech synthesis; OpenRouter free NVIDIA assessment; protected local/S3-capable recording storage. Only the explicitly evidenced modes were exercised.
- AssessmentService: durable assessment drain, 15-second in-process interval when enabled; automatic queue creation and unit-level checkpoints/retries tested. The isolated worker stayed disabled to avoid unnecessary provider generation.
- MaintenanceService: retention/interruption maintenance; covered by relevant recording tests. A real retention expiry of production media was not executed.
- UserDeletionService: 10-second drain when enabled; direct isolated worker runs, checkpoint recovery, bounded failures, real local-object cleanup and emulator identity removal were tested.
- Prisma discovery contains 39 models in evidence/discovery.json; live SQL inspection found 40 tables including migration metadata.

## Final regression and residual coverage

Backend: 331 passed. Frontend: 278 passed, eight opt-in tests skipped by the default suite; all eight subsequently passed against the local Auth Emulator. The last shared-header edit also passed 24 related tests, overlapping the 278. Build/lint exit codes are recorded in evidence/build-gates.json. No separate test counts are added twice.

The original route sweeps retained their pre-fix layout failures as evidence. All four Settings role failures passed the later final-browser.json retest. All 12 public/candidate failed route entries measured exactly 320px in layout-public-after.json after the last fixes. The candidate header action retest is candidate-header-controls.json. The recovery browser also captured a heartbeat HTTP 500. PostgreSQL confirmed a session/event foreign-key deadlock; the repaired locking passed the forced real-database interleaving twice and kept consent writers blocked (heartbeat-concurrency-after.json and heartbeat-concurrency-repeat.json). See the [PostgreSQL lock compatibility table](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS). The intermittent hydration warnings remain open; later clean runs do not erase the original evidence.

The reports contain 169 independently exercised inventory controls plus 115 separately named scenario assertions. Other rendered controls and conditional source declarations remain explicitly NOT TESTED/BLOCKED. This audit therefore does not certify exhaustive action coverage, physical-device behavior, live Google OAuth, production storage deletion, or production load capacity.

Source changes are uncommitted. The isolated QA frontend was stopped after browser verification; the user's app/database were preserved. Port 4000 is a non-watch process and was not restarted: backend source fixes were verified on the isolated 4100 API and require a local backend restart to become active on 4000. Existing real reports and earlier completion reports remain intact.
