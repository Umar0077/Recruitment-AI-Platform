CREATE TABLE "user_deletion_jobs" (
 "id" UUID NOT NULL PRIMARY KEY, "target_user_id" UUID NOT NULL UNIQUE, "candidate_id" UUID,
 "actor_user_id" UUID NOT NULL, "firebase_uid_hash" TEXT UNIQUE, "firebase_uid" TEXT, "firebase_created_at" TEXT,
 "state" TEXT NOT NULL DEFAULT 'DELETION_PENDING', "objects" JSONB NOT NULL DEFAULT '[]', "entity_ids" JSONB NOT NULL DEFAULT '[]', "counts" JSONB NOT NULL DEFAULT '{}',
 "firebase_done" BOOLEAN NOT NULL DEFAULT false, "storage_done" BOOLEAN NOT NULL DEFAULT false,
 "attempts" INTEGER NOT NULL DEFAULT 0, "failure_code" TEXT, "next_attempt_at" TIMESTAMPTZ(3), "lease_token" UUID, "processing_at" TIMESTAMPTZ(3), "completed_at" TIMESTAMPTZ(3),
 "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "user_deletion_jobs_state_next_attempt_at_idx" ON "user_deletion_jobs" ("state", "next_attempt_at");
ALTER TABLE "hr_remarks" ALTER COLUMN "author_id" DROP NOT NULL;
ALTER TABLE "hr_remarks" DROP CONSTRAINT "hr_remarks_author_id_fkey";
ALTER TABLE "hr_remarks" ADD CONSTRAINT "hr_remarks_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
INSERT INTO "permissions" (id, code, description) VALUES
 (gen_random_uuid(), 'candidates:delete', 'Permanently delete assigned candidate accounts'),
 (gen_random_uuid(), 'users:delete_staff', 'Permanently delete eligible staff after password verification') ON CONFLICT (code) DO NOTHING;
INSERT INTO "role_permissions" (role_id, permission_id)
 SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE
 (r.code='SUPER_ADMIN' AND p.code IN ('candidates:delete','users:delete_staff')) OR (r.code='HR_MANAGER' AND p.code='candidates:delete') ON CONFLICT DO NOTHING;
