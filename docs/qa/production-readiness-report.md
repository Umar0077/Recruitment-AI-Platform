# Production readiness — final continuation

Updated 2 December 2026 (Asia/Karachi).

**Do not certify unconditional production readiness yet.** QA-009 is closed under the tested development and production configurations, all 12 original defects are repaired, and builds/lint/regression suites pass. Dependency advisories and incomplete external/interaction coverage remain.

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

## Release conditions

Resolve or formally assess dependency advisories; verify live OAuth/Firebase/S3 and physical devices in an authorized staging environment; cover remaining business-critical untested controls. Apply the pinned framework and explicit Webpack production build through the normal reviewed release process. This audit did not push or deploy.
