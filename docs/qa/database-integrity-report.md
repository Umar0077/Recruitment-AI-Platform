# PostgreSQL integrity continuation

Updated 2 December 2026 (Asia/Karachi).

**PASS — live data preservation.** Forty tables and 52 foreign keys checked; zero orphan references; zero duplicate answer-question or credential-email associations; 11 completed migrations. Users, credentials, interview answers, recordings and assessment-report aggregate checksums exactly match the initial baseline. [database-before](evidence/database-before.json), [database-qa2-after](evidence/database-qa2-after.json).

New records exist only in the pre-existing isolated test database. The normal and recovery sessions each have four distinct confirmed answers matching their exact question text and pinned version. Normal recording: UPLOADED, 13 chunks. Recovery: three saved segments, one UPLOADED and two INTERRUPTED_RECOVERED. No database reset or migration occurred.

[qa2-live-voice-persistence](evidence/qa2-live-voice-persistence.json), [qa2-recovery-persistence](evidence/qa2-recovery-persistence.json), [qa2-deletion-browser](evidence/qa2-deletion-browser.json).

The genuine NVIDIA version 2 report remains COMPLETED with four source/checkpoint matches and overall analysis; earlier versions were not overwritten. [nvidia-persistence](evidence/nvidia-persistence.json).

---

## Initial audit record — historical

The following preserves the first audit's evidence and counts. Its then-open QA-009 status and readiness conclusions are superseded by the continuation findings above. Earlier tests are not counted as newly executed.


Live development PostgreSQL was read-only for audit verification. All mutating fixtures used TEST_DATABASE_URL, asserted distinct from DATABASE_URL and restricted to a local *_test database. No migration, reset, credential replacement or production deletion was performed.

## Existing data

40 public tables, 52 foreign keys, 11 migration records. Before check: 0 orphan rows; duplicate answer/question assignments 0; duplicate staff credential emails 0.

| Table | Before rows | After rows | Preservation |
| --- | --- | --- | --- |
| users | 7 | 7 | PASS — identical aggregate checksum |
| admin_credentials | 2 | 2 | PASS — identical aggregate checksum |
| interview_answers | 16 | 16 | PASS — identical aggregate checksum |
| interview_recordings | 5 | 5 | PASS — identical aggregate checksum |
| assessment_reports | 5 | 5 | PASS — identical aggregate checksum |


| Migration | Finished | Rolled back |
| --- | --- | --- |
| 20261110223405_init | true | false |
| 202611160001_phase5_analysis | true | false |
| 202611170001_api_usage_telemetry | true | false |
| 202611180001_initial_assignment | true | false |
| 202611180002_admin_sessions | true | false |
| 202611180003_interview_recordings | true | false |
| 20261125145217_recording_consent_and_recovery | true | false |
| 20261125210500_user_deletion_tracking | true | false |
| 20261125220000_camera_health_monitoring | true | false |
| 20261130204500_interview_voice_config | true | false |
| 20261201150000_permanent_user_deletion | true | false |

## Existing NVIDIA report

[nvidia-persistence](evidence/nvidia-persistence.json) confirms report 22ec1377-dcf0-4dd3-9ce8-17997d473292, version 2, COMPLETED/HUMAN_REVIEW_REQUIRED, nvidia/nemotron-3.5-super-vl:free, isSample=false. All four finding question texts, confirmed answers and checkpoint associations matched PostgreSQL. Overall analysis was saved. Four real provider request IDs and token usage are recorded; audit generated no new NVIDIA requests.

## Isolated persistence and concurrency

- Four-question answer uniqueness, exact version/snapshot association, transcript provenance and recording parts: [candidate-persistence](evidence/candidate-persistence.json).
- Staff role/password-change and review persistence: [role-journeys](evidence/role-journeys.json), [staff-work](evidence/staff-work.json).
- Concurrent question publication: [question-sets-before](evidence/question-sets-before.json) reproduces two PUBLISHED versions; [question-sets](evidence/question-sets.json) verifies serialized retirement/publication.
- Durable deletion with physical local objects and emulator identities: [permanent-deletion](evidence/permanent-deletion.json); 20 dependent table categories removed, unrelated users/questions/rubrics unchanged.
- Dashboard aggregate readback: [dashboard-counts](evidence/dashboard-counts.json).

Full metadata/count evidence: [database-before](evidence/database-before.json), [database-after](evidence/database-after.json). Index definitions were inventoried in the Prisma schema; a production EXPLAIN/index workload study is NOT TESTED.
