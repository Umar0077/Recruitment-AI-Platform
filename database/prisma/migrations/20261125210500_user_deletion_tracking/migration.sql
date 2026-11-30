-- AlterTable (additive, zero data loss)
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "deleted_by_id" UUID,
  ADD COLUMN IF NOT EXISTS "deletion_reason" TEXT;

-- AlterTable
ALTER TABLE "candidates"
  ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "users_status_deleted_at_idx" ON "users"("status", "deleted_at");
