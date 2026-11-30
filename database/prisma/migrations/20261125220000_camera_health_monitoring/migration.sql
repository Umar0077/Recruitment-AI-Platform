-- Additive, non-destructive technical camera & upload health metadata columns on interview_recordings
ALTER TABLE "interview_recordings"
  ADD COLUMN IF NOT EXISTS "camera_status" TEXT,
  ADD COLUMN IF NOT EXISTS "camera_permission" TEXT,
  ADD COLUMN IF NOT EXISTS "last_upload_at" TIMESTAMPTZ(3);
