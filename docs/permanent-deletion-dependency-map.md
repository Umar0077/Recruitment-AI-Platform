# Permanent deletion dependency audit (before implementation)

Verified against Prisma schema and actual PostgreSQL foreign keys saved in tmp/deletion-foreign-keys-development.json and tmp/deletion-foreign-keys-test.json.

User → Candidate (SetNull; delete candidate explicitly), AuthIdentity/UserRole/Notification (Cascade), AdminCredential (Restrict; delete explicitly, sessions cascade). Staff references from assigned applications, reviews, recruitment events, role assignments, published versions and audit actors use SetNull. HrRemark author is currently Restrict; change it to nullable/SetNull so deleting staff preserves other candidates' HR notes.

Candidate → Application and InterviewSession (Cascade), InterviewConsent (Cascade), MediaAsset (SetNull; delete explicitly). Application → RecruitmentEvent/HrRemark/HrReview/InterviewSession (Cascade). InterviewSession → questions/answers/transcripts/progress/assessment reports/consents (Cascade). InterviewRecording and InterviewSessionEvent restrict session deletion; remove recordings first (segments/events cascade). MediaAsset session is SetNull; remove its objects and rows explicitly.

AssessmentReport → criteria/observations (Cascade), AssessmentCorrection and LLMRequestUsage (Restrict; delete explicitly). NLP, rubric snapshots and question checkpoints are JSONB on the report, so report deletion removes candidate-specific copies. Shared QuestionSet/QuestionSetVersion/Question/ReferenceRubricVersion/JobRole records must never be deleted.

Non-FK references: audit entity IDs/JSON summaries, notification entity IDs, IntegrationReference mappings, SystemSetting updater IDs, rubric approver IDs, voice-setting updater IDs and assessment-correction actor IDs. Remove target-owned operational content; null or minimize staff attribution without deleting other candidates' data. Client-only PDF exports and existing backups are not centrally revocable and must be disclosed.

Current workflow: Firebase deletion precedes a database transaction; accounts with history are anonymized, and recordings/history remain. No durable multi-system retry job exists. This does not meet permanent-erasure requirements.

Backups before migration: 39 public tables for each database, encrypted with Windows DPAPI CurrentUser, restricted directory ACL, decrypt/hash verified. See encrypted backup filenames in the final verification report.
