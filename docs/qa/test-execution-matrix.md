# Test execution matrix

Updated 2 December 2026 (Asia/Karachi).

**872 unique controls: 457 tested, 457 PASS, 0 FAIL, 1 BLOCKED, 414 NOT TESTED.** Initial unique PASS was 165; the increase is 292. The initial 2,243 rendered instances and 169 exercised instances deduplicate to 763 unique controls and 165 unique PASS; excluding 18 Next.js development-tool controls gives a 745-control application baseline. Newly discovered modal/actions expand the denominator. Eighteen development-tool controls are retained as EXCLUDED in the ledger and excluded from all application coverage totals. Shared controls and repeated entity rows are deduplicated within each role; roles remain distinct permission contexts. Option selections, repeated refreshes and test assertions are not added as extra controls. [qa2-control-ledger](evidence/qa2-control-ledger.json).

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


## QA-009 — controlled compatibility result

**CLOSED with regression evidence**. Next.js 15.5.29 embedded React 19.2.0-canary-0bdb9206-20250818 while installed React/ReactDOM were 19.3.1. The controlled baseline reproduced three hydration warnings and broken references on public visits. Its 19 total visits include expired staff-login redirects; those redirects are not counted as successful authenticated baseline checks.

Pinned Next.js **16.4.6** and React/ReactDOM **19.3.1**; the new framework bundles React 19.3.0-canary-278794d7-20261002. This removes the old embedded renderer implicated by the [upstream useId replay issue](https://github.com/vercel/next.js/issues/84029) and [integrated React fix](https://github.com/vercel/next.js/pull/88649). Exact upstream attribution remains an inference; the observed before/after behavior is measured. No warning suppression, client-only rendering escape, or manually substituted IDs was added.

Development: **84 visits**, 0 warnings/errors, 0 broken ID references. Production: **84 visits**, 0 warnings/errors, 0 broken references. After a development-server restart: **42 additional visits**, 0 warnings/errors, 0 broken references. Fresh browser contexts, disabled browser cache, direct navigation, refresh and actual theme-menu interactions cover public pages plus all four staff roles.

Next 16 made Turbopack the production default; this machine reproduced a CSS worker startup failure twice. Production now explicitly retains the existing Webpack builder through next build --webpack, as supported by the [official upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16#opting-out-of-turbopack). The full production build passed, including TypeScript and all 39 generated pages. Development continues with Turbopack. This is a compatibility adjustment, not an additional original application defect.

Evidence: [qa2-hydration-baseline](evidence/qa2-hydration-baseline.json), [qa2-hydration-dev](evidence/qa2-hydration-dev.json), [qa2-hydration-prod](evidence/qa2-hydration-prod.json), [qa2-hydration-dev-restart](evidence/qa2-hydration-dev-restart.json); [production build](evidence/qa2-production-build.log), [retained Turbopack failure](evidence/qa2-turbopack-build-failure.log).

## Blocked and untested boundaries

- **BLOCKED:** physical microphone/camera/speaker/screen-picker behavior; real Google OAuth; live Firebase and S3 cleanup. Synthetic devices, Auth Emulator and local storage do not establish those results.
- **NOT TESTED:** exhaustive remaining controls, all cross-browser/device permutations, full screen-reader/contrast certification, production capacity and load.
- The new fictional interviews queued automatic assessments; the isolated worker remains disabled. Existing genuine NVIDIA findings were verified read-only; zero new provider calls or fabricated findings. The Admin/HR display check replays the real controller-serialized data in isolated browsers and does not certify a signed-in live staff API session.
- No live users, recordings, credentials, database schema or Git history were changed. No reset, push or deployment. The existing main services on ports 3000/4000 were not restarted to apply these source changes; only isolated 3100/4100 was exercised.


---

## Initial audit record — historical

The following preserves the first audit's evidence and counts. Its then-open QA-009 status and readiness conclusions are superseded by the continuation findings above. Earlier tests are not counted as newly executed.


| Role | Feature | Scenario/method | Result | Evidence under evidence/ | Limitations |
| --- | --- | --- | --- | --- | --- |
| Candidate | Four-question interview | Synthetic Chrome devices; genuine Deepgram; typed fallback; submit and PostgreSQL readback | PASS | candidate-browser; candidate-persistence | No physical-device claim |
| SUPER_ADMIN | Interview review | Open four answers; save review/notes; refresh and database association | PASS | staff-work | Disposable isolated users |
| HR_MANAGER | Interview review | Open four answers; save review/notes; refresh and database association | PASS | staff-work | Disposable isolated users |
| RECRUITER | Interview review | Open four answers; save review/notes; refresh and database association | PASS | staff-work | Disposable isolated users |
| REVIEWER | Interview review | Open four answers; save review/notes; refresh and database association | PASS | staff-work | Disposable isolated users |
| Super Admin | Staff creation | HR/Recruiter/Reviewer created through actual UI; first login and mandatory change | PASS | role-journeys | Super Admin fixture securely provisioned in isolated DB |
| All staff | Permissions and HTTP validation | 189 explicit API assertions plus candidate isolation | PASS | api-results; candidate-security | Not every API permutation |
| All staff | Navigation and logout | Sidebar links, global search, theme menu, notification popover, session revocation | PASS | navigation-controls | Fresh disposable login sessions |
| All staff | Settings controls and profile redirect | Five viewport sizes; three theme options; labeled switches; preference refresh | PASS | final-browser | Independent final retest |
| HR | Recovered recording playback | All three segments decoded and advanced; preserved through three refreshes | PASS | recovery-playback | Synthetic media; real browser decoder |
| HR | Deletion browser workflow | Preview, typed confirmation, durable job, completion and refresh | PASS | deletion-browser | Dedicated disposable candidate only |
| HR | Recording playback | Actual video decoding and three refreshes | PASS | hr-playback | Synthetic recorded media |
| HR/Super Admin | Permanent deletion | Authorization, emulator identity, private media, checkpoints, retry/restart, DB cleanup | PASS | permanent-deletion | Production Firebase/S3 BLOCKED |
| Super Admin | Voice settings and keyboard dialog | Dropdowns, ranges, switches, save/reset/restore; focus/Escape/cancel | PASS | settings-controls; settings-restoration | Physical audible TTS BLOCKED |
| All roles | Responsive route/control inventory | Five requested viewport sizes | PASS for recorded geometry only | browser-audit-staff; browser-audit-public; layout-after | Inventory/action statuses are separate; not full visual certification |
| Candidate | Recovery interview | Lost response, failed save, provider failure, refresh, capture stop/resume | PASS | recovery-browser; recovery-persistence | Initial run hit a lease warning under server slowdown |
| Candidate | Google OAuth and physical devices | Real external login and microphone/speaker hardware | BLOCKED | See limitations | No authorized physical/real Google session used |
| Operations | Real NVIDIA report | Read-only exact source/checkpoint/provider metadata checks | PASS | nvidia-persistence | No new generation or paid model |
| All roles | Every conditional source control | Independent action + every failure state | NOT TESTED | route-and-button-inventory.md | Unexecuted rows remain explicit |

## Automated gates

Backend final: 331 passed, 0 failed, 0 skipped across 30 suites. Database-free jest.qa.config.js includes authentication, staff password/security, recording/consent/storage, assessment/NVIDIA validation/checkpoints/workers, Deepgram gateway, transcript provenance, recruitment, usage and performance checks.

Frontend final: 278 passed, 0 failed, 8 skipped. See full JSON evidence and build/lint logs. After the last candidate header edit, related regression tests: 24 passed / 0 failed (overlap the full-suite count; do not add). Final build/format results: {"frontendLintExit":0,"frontendBuildExit":0,"backendLintExit":0,"diffCheckExit":0,"backendBuildExit":0}. Earlier targeted frontend regression: 4/4 passed. The eight default-skipped Firebase SDK tests were run separately against the local Auth Emulator:  8 passed, 0 failed. This is emulator integration, not live Google OAuth. The initial opt-in run used the wrong demo project; the test now supports an explicitly validated demo project name matching the running emulator.

[backend-full-tests](evidence/backend-full-tests.json), [frontend-full-tests](evidence/frontend-full-tests.json), [backend-lint](evidence/backend-lint.json), [frontend-lint](evidence/frontend-lint.json). Database integration and actual browser journeys are separate from unit-test counts.
