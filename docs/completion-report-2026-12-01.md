# InterviewOS completion and verification report

Date: 1 December 2026 (Asia/Karachi)

## Outcome

The recording consent/capture failure was fixed and verified through a fictional four-question interview in real Chrome. The remaining real NVIDIA assessment was then completed automatically in report version 2. Existing reports and candidate answers were preserved.

Completed assessment: `22ec1377-dcf0-4dd3-9ce8-17997d473292`, version 2, status `COMPLETED`, phase `HUMAN_REVIEW_REQUIRED`. This phase means human review of the generated report; it does not require approval before automatic assessment processing.

Original failed report: `f2e179ef-8abc-47d4-8a6b-7265a25434ec`. Interview: `4f6f49a6-f975-4982-9b77-865e8a363cbb`.

## 1. Recording fixes

- Removed sessionStorage consent as an authority. The consent page verifies the saved server record; the interview flow waits for server consent; the recorder fetches it again immediately before creating a recording.
- Centralized validation of the latest consent, matching candidate/session, withdrawal/alternative-request state, policy/version, and required microphone/screen/camera grants. Optional monitoring and system audio cannot exceed the server grant.
- Ordered new consent timestamps monotonically so an immediate retry cannot select an older grant because of a timestamp tie.
- Added ten-second recording heartbeats and a 45-second live lease. Another tab cannot automatically recover/interrupt a fresh recording. Abandoned segments remain recoverable.
- Recording/upload operations recheck consent. Withdrawal interrupts further capture/upload while allowing already-captured media to finalize.
- Capture failure releases media tracks before exposing retry controls. Retry preserves media, and cancellation recovers a partial segment rather than deleting it.
- Displayed controlled error code/status/request ID information. Logs avoid credentials, candidate answers and raw provider responses.
- Kept actual storage integrity checks and authorized playback. No fake uploaded/complete status was introduced.

### Real browser and PostgreSQL evidence

Test session `970ada16-12ff-4898-bf4f-14a351ce8fe9` is SUBMITTED with four confirmed answers. Real browser APIs performed screen/camera composition, MediaRecorder capture, HTTP uploads, finalization and video decoding. Devices were synthetic and screen selection automatic; this was not a physical camera/microphone test.

| Recording segment | Persisted status | Persisted size |
|---|---|---:|
| 1 — cbb5f1a9-b1e1-4227-b58e-d8a327217e75 | INTERRUPTED_RECOVERED | 1,478,249 bytes |
| 2 — 9e0cd3b3-9ff0-4dea-9609-f6f382da8e0c | UPLOADED | 5,614,917 bytes |

Both consent associations match the owning candidate/session. Simulated screen-picker cancellation recovered through Retry Setup. All four answers saved through the API and the recording finalized. HR Chrome playback decoded 1280×720 video with advancing playback time, readyState 4 and no video error. Three hard refreshes retained both saved segments.

The browser interview used supported typed answers. Live spoken Deepgram transcription and physical devices were not verified; speech regression tests use test doubles.

## 2. Hydration and build findings

Production build output now uses `.next-production`, separate from the running development `.next` and isolated `.next-recording-lab` directories. This prevents build/dev output collisions; it is not proof of the original hydration warning's cause.

A Next.js build error came from exporting `validateAdminPassword` from a page module. The helper moved to `frontend/src/lib/auth/admin-password.ts`; its policy was unchanged. Test imports from untyped compiled backend files were replaced by source imports and corrected types.

Candidate browser verification logged zero hydration warnings. One initial HR run logged an attribute mismatch warning. Two repeat HR runs, including three hard refreshes, logged none. The intermittent hydration cause remains unproven; no new warning suppression or arbitrary React/Radix ID replacement was added.

## 3. Exact NVIDIA truncation diagnosis

The original three real requests reached the native 8,000-output-token limit:

| Attempt | Input tokens | Output tokens | Reasoning tokens | Provider finish reason |
|---|---:|---:|---:|---|
| 0 | 4,178 | 8,000 | 7,517 | length |
| 1 | 4,214 | 8,000 | 6,873 | length |
| 2 | 4,214 | 8,000 | 7,670 | length |

OpenRouter generation metadata identifies provider `Nvidia`, model `nvidia/nemotron-3.5-super-vl-20261015:free`, and zero cost. The first two attempts had older generic INVALID_OUTPUT accounting, but provider metadata confirms truncation. Reasoning consumed most of the output budget despite effort low; four detailed question results could not finish in the remaining space. OpenRouter documents that reasoning counts against the completion budget: https://openrouter.ai/docs/guides/best-practices/reasoning-tokens .

The question texts were 149/145/171/172 characters and answers 262/212/308/130 characters. Stored rubric JSON was 5,542 characters and NLP JSON 8,291 characters. Those stored lengths are diagnostics, not exact serialized provider-message lengths. Original generated text was not retained and cannot be reconstructed; no content was fabricated to fill that gap.

## 4. Assessment implementation

- Preserved the existing durable AssessmentReport queue, automatic published-baseline rubrics, approved rubric snapshots and exact free model. No replacement pipeline or per-interview approval gate.
- Versioned prompt `interview-evidence-2.2-question-batches` requests one independently validated question finding per worker claim. Removed redundant NLP diagnostics/internal identifiers from provider input and avoided repeated summary generation. Full confirmed answer, exact question and rubric evidence remain available.
- Kept max_tokens 8000, reasoning effort low, strict schema and provider fallback disabled. Output instructions consolidate overlapping observations and request short exact excerpts.
- Atomically commit the validated question checkpoint and SUCCEEDED usage row. Checkpoints preserve exact question/answer IDs and text, report association, rubric version and a source fingerprint.
- Reuse validated checkpoints after restart or later-question failure. Retry counts are per question; existing exponential backoff, rate/capacity limits, three-attempt maximum and age ceiling remain enforced. Exhausted legacy report budgets remain exhausted.
- Assemble overall analysis from the four validated findings. Summary strings derive from validated observations; no extra summarization LLM call is needed.
- Preserve the previous report's rubric snapshot in the versioned reassessment workflow.
- During live verification, the first saved checkpoint exposed JSONB key reordering. Fixed fingerprint canonicalization, added a key-order regression, and safely accepted that initial fingerprint only when both the original-input hash and canonical stored source match. Resumed the same version without resetting usage or repeating FE-001.

## 5. Genuine completed assessment

| Question | Successful calls | Input tokens | Output tokens | Reasoning tokens | Finish | Cost |
|---|---:|---:|---:|---:|---|---:|
| FE-001 | 1 | 1,006 | 3,829 | 3,414 | stop | $0 |
| FE-002 | 1 | 769 | 6,371 | 5,950 | stop | $0 |
| FE-003 | 1 | 786 | 4,699 | 4,135 | stop | $0 |
| FE-004 | 1 | 740 | 4,880 | 4,545 | stop | $0 |

All four calls were genuine Nvidia completions, successful on attempt 0. PostgreSQL contains four validated question findings, four criteria, 26 observations, their source checkpoints, pinned rubric versions v2/v1 and the overall analysis.

Overall relevance: 50% (Partially Relevant). Completeness: 20%. Objective accuracy: not applicable; none of these answers was objectively verifiable against the supplied references. Human review remains required. These are saved model observations, not hiring decisions.

Fresh Admin and HR controller API reads returned the exact saved findings and identical computed overall analysis. Both scoped lists selected version 2 as the latest report. Question/answer identities, original text, confirmed text, fingerprints, usage associations and one successful evaluation per question were asserted.

The real assessment browser screen was NOT verified: desktop Chrome access was denied. The user explicitly chose API verification with this limitation recorded. Recording playback browser verification above was completed separately in the isolated fictional test environment.

## 6. Regression results

| Check | Result |
|---|---|
| Backend assessment, provider and worker tests | 69 passed |
| Backend recording tests | 66 passed |
| Backend authentication/security tests | 120 passed |
| Full frontend suite | 268 passed; 8 Firebase-emulator tests skipped |
| Rollback-only PostgreSQL recording integration | Passed |
| Backend typecheck and lint | Passed |
| Frontend lint and production build | Passed |
| Backend build | Passed |
| Git whitespace check | Passed; only LF/CRLF conversion notices |

Total counted unit/component tests: 523 passed, 8 skipped. The recording integration and actual browser/provider checks are additional. Default backend test setup was not run because it truncates its configured database; isolated regression configs were used.

## 7. Backups and preserved data

- Test schema backup: `database/backups/test-before-recording-1796066393711.json`, 38 public tables. Applied only the existing additive voice-settings migration to TEST_DATABASE_URL. No development schema reset or production migration.
- Before real versioned reassessment: `database/backups/before-question-reassessment-1796067700379.json`, consistent logical public-table backup.
- Historical report hashes match before/after for the original failed report and both previously completed reports (`c0663b66-c7b0-4fa6-9d06-a32f89706f9d`, `fc19bc5f-0e48-4d2f-b124-57a79146033f`).
- No candidate answers overwritten; no database reset; no paid model; no existing credentials changed; no Git push or deployment.
- Isolated recording helpers were stopped after verification. Original development servers remained in place. Low disk space was relieved by removing only verified inactive generated preview/failed-build output; media, source and backups were retained.

## 8. Files and evidence

Primary recording implementation: backend recording consent/service/DTO/controller modules, interviews.service.ts, common errors/logging; frontend recording controller/types/consent helper, recording-session.tsx, candidate consent/session pages and data hooks.

Primary assessment implementation: `backend/src/modules/assessment/{assessment.service.ts,assessment.module.ts,openrouter.service.ts,contracts.ts,question-batches.ts}`. Earlier automatic-assessment changes in NLP, overall analysis, recruitment and UI files were retained.

Build fix: `frontend/next.config.mjs`, `.gitignore`, `frontend/tsconfig.json`, password-helper extraction and its test import.

New verification tools: `backend/prisma/{inspect-truncated-assessment.ts,reassess-truncated.ts,verify-question-reassessment.ts,recording-browser-fixture.ts,verify-test-schema.ts}`; `backend/test/assessment/question-batches.spec.ts`; recording consent tests; `scripts/{recording-verification-server.cjs,verify-recording-browser.cjs,verify-recording-playback.cjs,verify-recording-persistence.cjs,check-recording-hydration.cjs}`.

Supporting artifacts: `tmp/failed-assessment-diagnostics.json`, `tmp/reassessment-manifest.json`, `tmp/reassessment-verification.json`, `tmp/recording-browser-results.json`, `tmp/recording-playback-results.json`. Runtime credentials remain in ignored local files and are not included in this report.

All changes remain uncommitted on main. Existing unrelated .before-fix backup files and tmp contents were preserved. The full working-tree inventory is saved next to this report as `docs/completion-working-tree.txt`; it includes earlier work and is not a claim that every listed file was newly changed in this final fix.

## 9. Startup and verification commands

From the workspace root, use separate terminals:

```text
npm run dev:backend
npm run dev:frontend
```

Validation:

```text
npm run build --workspace backend
npm run build --workspace frontend
npm run test:assessment --workspace backend
npm run test:recordings --workspace backend
npm run test:auth --workspace backend
npm run test --workspace frontend -- --maxWorkers=1 --no-file-parallelism --testTimeout=20000
```

From backend, `npx tsx prisma/verify-question-reassessment.ts` is read-only verification. Do not rerun `reassess-truncated.ts --apply`: version 2 is already complete and the script refuses to create another version for this recovery.

## Outstanding limits

Only the intermittent hydration warning's original cause, physical-device/live-spoken transcription checks, and the real assessment browser screen remain unverified. Recording capture/playback, the four real assessment findings, PostgreSQL persistence and Admin/HR API report retrieval passed.
