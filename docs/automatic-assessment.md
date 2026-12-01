# Automatic assessment pipeline

## Operation

Submission commits confirmed answers, SUBMITTED status and a unique `(sessionId, version)` assessment outbox row in PostgreSQL. The existing AssessmentService worker drains this outbox every 15 seconds. Use JOBS_IN_PROCESS=true for the local API, or JOBS_IN_PROCESS=false with the Redis-backed `npm run start:worker` process. HTTP retry/assessment actions now enqueue work rather than awaiting the provider. PostgreSQL SKIP LOCKED claims prevent concurrent workers claiming the same report. A processing timestamp fences final writes. Interrupted work becomes FAILED / WORKER_INTERRUPTED after five minutes; pending rows survive restart.

The local configuration explicitly authorizes the exact free NVIDIA model in approved_production mode. No external approval reference was invented, no paid model was selected, and paid production models still require an approval reference. Environment secrets remain untracked. Provider requests retain reasoning effort low, max_tokens 8000, strict structured output, no provider fallback, and a timeout. Errors retain only controlled codes. Requests are bounded by the configured retry and quota limits. Capacity deferrals have a 24-hour report-age ceiling. A failed report can be queued by HR; exhausted reports require a new reassessment version to obtain a fresh bounded attempt budget.

## Rubric and metrics

Approved question-specific rubric versions take precedence. Otherwise, immutable ACTIVE_BASELINE version 0 records use the published question text and category. These are distinct from DRAFT and APPROVED rubric records; drafts are never promoted automatically. A report pins the selected rubric contents and identifiers. The baseline contains no invented example answer, domain facts, compliance rules or expected concepts. Its objective accuracy must be null. HR may still approve a richer rubric for future reports.

The lexical fallback compares the actual question plus approved example/key points, where available, with the confirmed answer. It uses NFKC lowercase tokenization, the documented stop-word list, sorted shared vocabulary, log term frequency and smoothed IDF `ln((1+N)/(1+df))+1`, followed by cosine similarity. It persists the compared text, method, preprocessing version, rubric/reference version, answer ID and lexical evidence. No approved embedding model is configured, so semantic similarity remains explicitly unavailable. Cosine is not accuracy.

Relevance uses the stable labels/scores 0 insufficient information, 1 off topic, 2 partly relevant, 3 relevant, 4 highly relevant. Display percentage is score times 25. Overall relevance is the equal-weight mean across all questions. Completeness maps complete=100, partial=50, incomplete=20, insufficient_information=0, then takes the equal-weight mean. These are rubric-derived display metrics, not empirical probabilities. Objective accuracy averages only objectively assessable questions, with its denominator disclosed. NLP word counts alone no longer produce an overall completeness percentage. There is no hiring-suitability score or automated hiring decision.

Findings include grounded excerpts, missing points, follow-ups, limitations and review requirements. Original question and confirmed answer are persisted with newly generated findings. Existing report APIs continue enforcing permissions and row scope. Relevant interview, application, pipeline and assessment hooks refresh every 15 seconds while mounted; report-detail polling stops at a terminal status. Existing report, profile, review and recording UI is reused.

## Controlled backfill

Run from backend:

- `npm run ai:backfill` inventories eligible active submitted interviews without writes.
- `npm run ai:backfill -- --apply --drain` creates a consistent logical JSON data backup of every public table, verifies it parses, prints its SHA-256, then queues unfinished interviews and drains ready work.
- Add `--retry-failed` to retry failed rows within their existing attempt budget.

Completed reports are preserved; deleted candidates are excluded. Missing reports use the unique session/version key, and session locks serialize backfill changes. Backups live in ignored database/backups. They are data snapshots for the existing schema, not pg_dump schema archives. No schema migration was needed. No truncate/reset/delete was used.

## Verification performed on 2026-11-30

OpenRouter live metadata confirmed nvidia/nemotron-3.5-super-vl:free available and free. Two existing active submitted interviews have completed real reports (four findings each). One active interview failed after three real calls; the final error was OUTPUT_TRUNCATED despite max_tokens=8000 and low reasoning. Its four NLP results remain available separately. One deleted candidate's pending historical report was excluded and preserved.

A new fictional four-question interview was created inside a rollback transaction, with real PostgreSQL answer rows. The actual submission service was called twice; exactly one report was queued. The actual worker, TF-IDF calculation and real NVIDIA model produced four saved findings and COMPLETED status. A second query retrieved identical findings. The entire fictional fixture was then rolled back, so it does not create a candidate or interview in the active pipeline. This verifies service-to-database-to-provider integration, not microphone/browser automation.

Separate fresh-process reads exercise the Admin/HR report controller against saved completed reports. No full browser logout/login or process-restart scenario was executed. The API's database-backed persistence and read behavior are verified; browser component tests cover display, permission controls and human review separately.

The local watch process could pick up authorized configuration changes before the explicit backfill inventory; its completed reports were preserved. The explicit backfill itself always takes its snapshot before modifying reports. Backups are not claimed to predate every automatic worker update.

No paid fallback, Git push, Ubuntu deployment, Firebase credential change, database reset or candidate deletion was performed.

## Results and changed files

Saved report c0663b66-c7b0-4fa6-9d06-a32f89706f9d: FE-001..004 relevance 2/4, 2/4, 1/4, 0/4; overall relevance 31%; completeness 20%; objective accuracy unavailable for all four questions.

Saved report fc19bc5f-0e48-4d2f-b124-57a79146033f: FE-001..004 relevance 2/4, 3/4, 2/4, 2/4; overall relevance 56%; completeness 28%; objective accuracy unavailable for all four questions. All findings require human review. The full explanations and evidence remain in PostgreSQL and the authorized report screens, not this operational document.

Final validation: backend build and lint passed; frontend typecheck and lint passed; 47 assessment/worker tests passed; 120 auth/security tests passed; 264 frontend tests passed, eight Firebase emulator tests skipped. The initial parallel frontend run timed out and lost an IPC worker; rerunning the complete suite with one worker and a 20-second timeout passed. Unit/component tests use mocks; real PostgreSQL/OpenRouter verification is separately described above. Redis-specific BullMQ integration was not exercised because this local installation uses the PostgreSQL outbox worker inside the API.

Changed source and verification files:

- backend/package.json
- backend/jest.assessment.config.js
- backend/src/config/env.validation.ts
- backend/src/modules/assessment/assessment.module.ts
- backend/src/modules/assessment/assessment.service.ts
- backend/src/modules/assessment/contracts.ts
- backend/src/modules/assessment/nlp.ts
- backend/src/modules/assessment/openrouter.service.ts
- backend/src/modules/assessment/overall-analysis.ts
- backend/src/modules/interviews/interviews.service.ts
- backend/src/modules/recruitment/recruitment.module.ts
- backend/prisma/backfill-assessments.ts
- backend/prisma/verify-assessments.ts
- backend/prisma/verify-new-assessment.ts
- backend/test/unit/assessment.spec.ts
- backend/test/assessment/worker.spec.ts
- frontend/src/components/api/admin/ai-management.tsx
- frontend/src/components/api/admin/assessment-analysis.tsx
- frontend/src/lib/data/queries.ts
- docs/automatic-assessment.md

Local untracked backend/.env also sets approved_production and the exact authorized free model. No API key value was changed. Existing unrelated backup files and tmp contents were left untouched.

Resolution 2026-12-01: the formerly truncated report now has completed version 2 (22ec1377-dcf0-4dd3-9ce8-17997d473292), with four real NVIDIA question batches. See completion-report-2026-12-01.md for current results; earlier failed counts above describe the previous run.
