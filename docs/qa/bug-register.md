# Bug register — current continuation

Updated 2 December 2026 (Asia/Karachi).

**12 original defects fixed; 0 open in the reproduced set.** Earlier 11 repairs remain intact. No new critical/high application defect was reproduced. Dependency advisories are tracked separately in the security report.

## QA-009 — controlled compatibility result

**CLOSED with regression evidence**. Next.js 15.5.29 embedded React 19.2.0-canary-0bdb9206-20250818 while installed React/ReactDOM were 19.3.1. The controlled baseline reproduced three hydration warnings and broken references on public visits. Its 19 total visits include expired staff-login redirects; those redirects are not counted as successful authenticated baseline checks.

Pinned Next.js **16.4.6** and React/ReactDOM **19.3.1**; the new framework bundles React 19.3.0-canary-278794d7-20261002. This removes the old embedded renderer implicated by the [upstream useId replay issue](https://github.com/vercel/next.js/issues/84029) and [integrated React fix](https://github.com/vercel/next.js/pull/88649). Exact upstream attribution remains an inference; the observed before/after behavior is measured. No warning suppression, client-only rendering escape, or manually substituted IDs was added.

Development: **84 visits**, 0 warnings/errors, 0 broken ID references. Production: **84 visits**, 0 warnings/errors, 0 broken references. After a development-server restart: **42 additional visits**, 0 warnings/errors, 0 broken references. Fresh browser contexts, disabled browser cache, direct navigation, refresh and actual theme-menu interactions cover public pages plus all four staff roles.

Next 16 made Turbopack the production default; this machine reproduced a CSS worker startup failure twice. Production now explicitly retains the existing Webpack builder through next build --webpack, as supported by the [official upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16#opting-out-of-turbopack). The full production build passed, including TypeScript and all 39 generated pages. Development continues with Turbopack. This is a compatibility adjustment, not an additional original application defect.

Evidence: [qa2-hydration-baseline](evidence/qa2-hydration-baseline.json), [qa2-hydration-dev](evidence/qa2-hydration-dev.json), [qa2-hydration-prod](evidence/qa2-hydration-prod.json), [qa2-hydration-dev-restart](evidence/qa2-hydration-dev-restart.json); [production build](evidence/qa2-production-build.log), [retained Turbopack failure](evidence/qa2-turbopack-build-failure.log).

## Harness corrections

Windows transient evidence-file rename failures now use bounded retries and a writer lock. Expired fixture sessions were refreshed without changing passwords. Recovered recording buttons include “(Partial)”; the corrected playback test exercised all three segments. FAQ selectors now target stable buttons and respect the initially expanded item. These are test harness issues, not additional product fixes.

---

## Initial audit record — historical

The following preserves the first audit's evidence and counts. Its then-open QA-009 status and readiness conclusions are superseded by the continuation findings above. Earlier tests are not counted as newly executed.


Twelve reproduced defects: eleven fixed, one P2 open. Three regression-test fixture/configuration issues were also updated, separately from product defect counts.

## QA-001 — Staff pagination (P2)

- Reproduction: Create four matching staff followed by 13 newer matching candidates; search marker and select Staff. Empty list despite four staff.
- Root cause: Staff filtering ran after API pagination.
- Fix: Apply staffOnly in both database query and count; remove client-only filtering.
- Regression: backend/test/auth/user-pagination.spec.ts; scripts/qa/reproduce.cjs --after
- Evidence under evidence/: defects-before / defects-after; staff-pagination-before.png / staff-pagination-after.png
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-002 — Interview recording summary (P2)

- Reproduction: Return 503 for recordings summary on submitted interview. Summary stays Checking… with no retry.
- Root cause: Loading and failed states shared null; upload state falsely defaulted to No uploads.
- Fix: Separate error/loading states; add retry; disclose unavailable/permission state.
- Regression: frontend/tests/auth/review-refinement.test.jsx; scripts/qa/reproduce.cjs --after
- Evidence under evidence/: defects-before / defects-after; recording-summary-before.png / recording-summary-after.png
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-003 — Turbopack staff pages (P1)

- Reproduction: Run normal --turbo development command and open /admin/team. HTTP 500: shared password-policy module unresolved.
- Root cause: Bundler root excluded backend/shared password policy.
- Fix: Set Turbopack and tracing roots to repository root.
- Regression: frontend/tests/auth/shared-policy-root.test.js; actual staff creation/password journeys
- Evidence under evidence/: turbopack-before.json / role-journeys.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-004 — Question-set publication concurrency (P2)

- Reproduction: Publish two different draft versions concurrently. Both returned 200 and remained PUBLISHED.
- Root cause: State was read before transaction serialization; each transaction retired the same old version.
- Fix: Per-set PostgreSQL advisory transaction lock; re-read state under lock; serialize draft version allocation/edit/publication.
- Regression: backend/test/auth/question-publication.spec.ts; scripts/qa/questions.cjs
- Evidence under evidence/: question-sets-before.json / question-sets.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-005 — Assessment cards at 320px (P2)

- Reproduction: Open assessment listing with long fictional candidate name. Document width 353px at 320px viewport.
- Root cause: Implicit grid track and card intrinsic minimum width.
- Fix: Explicit single-column grid and min-w-0 cards.
- Regression: scripts/qa/layout.cjs after (real browser geometry/screenshots)
- Evidence under evidence/: layout-before.json / layout-after.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-006 — Voice settings at 320px (P2)

- Reproduction: Open voice settings with default long voice label. Document width 386px.
- Root cause: Implicit mobile grid track used label minimum width.
- Fix: Explicit single-column grid and shrinkable children.
- Regression: scripts/qa/layout.cjs after
- Evidence under evidence/: layout-before.json / layout-after.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-007 — API Usage at 320px (P2)

- Reproduction: Provider metadata unavailable; metric text extends document to 341px.
- Root cause: Two narrow metric columns cannot contain Unavailable text.
- Fix: Use one metric column below sm breakpoint.
- Regression: scripts/qa/layout.cjs after
- Evidence under evidence/: layout-overflow.json / layout-after.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-008 — Settings at 320px (P2)

- Reproduction: All four roles: Settings document measured 339px at a 320px viewport.
- Root cause: Implicit grid minimum, unwrapped theme options and account navigation.
- Fix: Constrain grid tracks and wrap theme/navigation controls.
- Regression: scripts/qa/layout.cjs settings-after; scripts/qa/final-browser.cjs
- Evidence under evidence/: layout-settings-before.json / layout-settings-after.json / final-browser.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-010 — Privacy contact link at 320px (P2)

- Reproduction: Privacy page document width was 335px at 320px.
- Root cause: Long contact button text inherited whitespace-nowrap.
- Fix: Allow the contact label to wrap within the available width.
- Regression: scripts/qa/public-layout.cjs public-after
- Evidence under evidence/: layout-public-before.json / layout-public-after.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-011 — Candidate shared header at 320px (P2)

- Reproduction: Candidate completion/status and redirected routes measured 331px at 320px; account button crossed the edge.
- Root cause: Logo and four header actions could not fit the fixed single row.
- Fix: Wrap the header with minimum height; keep all actions visible; explicitly name the mobile Technical help button.
- Regression: scripts/qa/public-layout.cjs public-after
- Evidence under evidence/: layout-public-before.json / layout-public-after.json; candidate-header-controls.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## QA-012 — Recording heartbeat/event concurrency (P2)

- Reproduction: Recovery browser logged heartbeat HTTP 500; PostgreSQL at 17:49:37 UTC reported a deadlock. Forced concurrent service calls reproduced SQLSTATE 40P01 and dropped the event transaction.
- Root cause: Heartbeat held a session FOR UPDATE lock while waiting for the recording row; event held that recording row while its foreign-key insert waited for a session KEY SHARE lock.
- Fix: Use FOR NO KEY UPDATE for recording session gates: still serializes consent/session writers, permits event foreign-key checks.
- Regression: scripts/qa/heartbeat-concurrency.cjs before / after / repeat; full backend gate rerun
- Evidence under evidence/: recovery-browser.json; heartbeat-concurrency-before.json / heartbeat-concurrency-after.json / heartbeat-concurrency-repeat.json
- Status: PASS — resolved with targeted browser/API or concurrency retest.

## Observations and test-harness corrections

- QA-009 (P2, OPEN): intermittent server/client useId mismatch reproduced on staff and public pages. Brand SVG gradients and Radix IDs differ. Complete warning evidence: browser-audit-staff.json and browser-audit-public.json. A separate five-route run had zero warnings; that does not resolve the intermittent defect. The upstream [Next.js issue](https://github.com/vercel/next.js/issues/84029) and [React fix integrated in canary](https://github.com/vercel/next.js/pull/88649) describe a matching useId replay failure. Framework attribution remains an inference. No warning suppression or untested major dependency upgrade was applied. Remaining work: controlled framework upgrade/backport and repeated cold-navigation regression, including production.
- A recovery test during development-server slowdown reached an active-segment lease warning after refresh. Two confirmed answers remained saved. The warning did not claim successful recovery. See recovery evidence and execution matrix for the final retest result.
- The first deletion integration run overlapped staff fixture creation, invalidating its unrelated-user count assertion. A serial rerun passed all checks ([permanent-deletion](evidence/permanent-deletion.json)).
- Two pre-existing tests outside the narrower default gates expected obsolete assessment mocks/provider-wait status and omitted the existing deleted-candidate guard projection. Updated fixtures preserve the privacy and scope assertions; the full 331-test gate was rerun.
- Audit helper corrections (email label, redirect query string, native fetch status, test track enum) are not application defects.

The Turbopack root change follows the [official root-directory documentation](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory).
