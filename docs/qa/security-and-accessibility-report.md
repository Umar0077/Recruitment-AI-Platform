# Security and accessibility continuation

Updated 2 December 2026 (Asia/Karachi).

## Dependency security findings

The installed frontend audit reports **15 advisory package entries: 3 critical, 5 high, 7 moderate**. These are not 15 independently reproduced application exploits, and transitive entries overlap. They prevent an unconditional security-ready claim. No forced dependency upgrade or suggested Firebase downgrade was performed. [qa2-dependency-audit](evidence/qa2-dependency-audit.json).

- Critical Vitest/Tinypool and Windows cross-spawn advisories affect development/build tooling. Tests were run locally; no test server was exposed publicly. Exploitability in this application was not established.
- High Firebase/Firestore/gRPC findings are transitive; this application uses Firebase Auth. No Firestore/gRPC certificate exploit was reproduced.
- High Zod collection validation memory exhaustion remains an advisory requiring a separately controlled migration/reachability review. Frontend validation is not relied upon for backend authorization.
- Moderate ESLint/minimatch/mocker advisories also remain. Upgrading multiple unrelated majors during the hydration fix was deliberately avoided; this is recorded as outstanding dependency remediation, not PASS.

## Verified boundaries

199 authorization/isolation checks passed. Backend credential validation, role boundaries and session protections passed the full suite. All eight emulator auth tests passed. Staff form invalid-password and mismatch errors were exercised in every role without changing existing credentials. Deletion affected only a newly created disposable identity. Live five-table fingerprints remain unchanged.

Hydration ID references and actual menus passed 210 repeated navigation/refresh checks. Semantic FAQ disclosures, password visibility and mobile staff drawer interactions were tested where recorded. This is not a comprehensive accessibility certification.

## Blocked and untested boundaries

- **BLOCKED:** physical microphone/camera/speaker/screen-picker behavior; real Google OAuth; live Firebase and S3 cleanup. Synthetic devices, Auth Emulator and local storage do not establish those results.
- **NOT TESTED:** exhaustive remaining controls, all cross-browser/device permutations, full screen-reader/contrast certification, production capacity and load.
- The new fictional interviews queued automatic assessments; the isolated worker remains disabled. Existing genuine NVIDIA findings were verified read-only; zero new provider calls or fabricated findings. The Admin/HR display check replays the real controller-serialized data in isolated browsers and does not certify a signed-in live staff API session.
- No live users, recordings, credentials, database schema or Git history were changed. No reset, push or deployment. The existing main services on ports 3000/4000 were not restarted to apply these source changes; only isolated 3100/4100 was exercised.


---

## Initial audit record — historical

The following preserves the first audit's evidence and counts. Its then-open QA-009 status and readiness conclusions are superseded by the continuation findings above. Earlier tests are not counted as newly executed.


## Verified security boundaries

- Unauthenticated requests across 110 declared methods; wrong staff roles; staff-cookie domain versus candidate Firebase token; malformed IDs and validation; missing resources: [api-results](evidence/api-results.json).
- Cross-candidate interview/progress/consent access rejected; invalid Firebase token rejected; candidate staff access rejected: [candidate-security](evidence/candidate-security.json).
- Cross-origin staff mutation rejected. No sensitive credential key names returned in sampled responses. Password hashing/policy/session invalidation tested in backend suite and disposable first-login UI journeys.
- Deletion scope, typed confirmation, fresh staff-password checks, immediate access revocation, identity-generation protection, playback invalidation and retry bounds: [permanent-deletion](evidence/permanent-deletion.json).
- Confirmed answers and source associations preserved. Real provider metadata inspection emitted no answer bodies or credentials.

## Accessibility and responsive checks

- Staff dialog Tab/Shift+Tab focus containment, Escape and Cancel; password eye; keyboard range controls; dropdowns and switches: [settings-controls](evidence/settings-controls.json), [role-journeys](evidence/role-journeys.json).
- Five viewport geometries and visible form/button-name observations are recorded per role/route. Hidden Radix native-select plumbing is excluded from the final accessible-input check.
- Six mobile overflows repaired; Settings retest is in final-browser.json and layout-settings-after.json. The original three documents measured exactly 320px: [layout-after](evidence/layout-after.json).
- Privacy contact and candidate header were also repaired and retested on all 12 affected public/candidate route entries at 320px: [public layout retest](evidence/layout-public-after.json). Mobile Help, theme, Status and logout passed: [candidate header controls](evidence/candidate-header-controls.json).
- Screen-reader speech output, comprehensive contrast measurement, every keyboard sequence and all focus states: NOT TESTED. Physical microphone and audible TTS: BLOCKED.
- QA-009 remains OPEN: intermittent hydration ID mismatch reproduced in staff and public route sweeps. An independent clean run does not establish resolution; see bug-register.md and consoleErrors in both browser inventories.

## Bounded reliability

Nine application-list requests at concurrency three returned HTTP 200 ([bounded-performance](evidence/bounded-performance.json)). They made no provider calls. Browser dev compilation slowed under overlapping test runners; no production throughput conclusion is made. Full leak profiling, production load, browser-engine compatibility beyond Chrome, and network/device hardware matrix remain NOT TESTED.

- Real Google OAuth, physical microphone/speakers/camera, and production Firebase/S3 deletion: **BLOCKED**; only configured emulator identities and synthetic browser devices were used.
- Existing real NVIDIA findings were verified read-only. The isolated assessment worker was disabled; the new fictional interviews queued reports without new NVIDIA generation.
- Exhaustive independent execution of every conditional/demo/source control and every API input/role permutation: **NOT TESTED**. Inventory rows retain that limitation rather than claiming PASS.
- Browser tests used isolated Chromium sessions on ports 3100/4100. The user's signed-in Chrome session and existing live staff credentials were not used.
- Bounded local timings are development-server observations, not production capacity or stress-test results.
