-- AlterTable
ALTER TABLE "interview_recordings" ADD COLUMN     "consent_id" UUID,
ADD COLUMN     "ended_at" TIMESTAMPTZ(3),
ADD COLUMN     "interruption_reason" TEXT,
ADD COLUMN     "missing_chunks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "recording_type" TEXT NOT NULL DEFAULT 'combined_screen_camera',
ADD COLUMN     "segment_index" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "started_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "interview_consents" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "candidate_id" UUID NOT NULL,
    "consent_version" TEXT NOT NULL,
    "policy_reference" TEXT NOT NULL,
    "camera_granted" BOOLEAN NOT NULL DEFAULT false,
    "microphone_granted" BOOLEAN NOT NULL DEFAULT false,
    "screen_granted" BOOLEAN NOT NULL DEFAULT false,
    "monitoring_granted" BOOLEAN NOT NULL DEFAULT false,
    "system_audio_granted" BOOLEAN NOT NULL DEFAULT false,
    "consented_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ(3),
    "alternative_requested_at" TIMESTAMPTZ(3),
    "alternative_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "interview_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "interview_consents_session_id_consented_at_idx" ON "interview_consents"("session_id", "consented_at");

-- CreateIndex
CREATE INDEX "interview_consents_candidate_id_idx" ON "interview_consents"("candidate_id");

-- AddForeignKey
ALTER TABLE "interview_consents" ADD CONSTRAINT "interview_consents_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "interview_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_consents" ADD CONSTRAINT "interview_consents_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_recordings" ADD CONSTRAINT "interview_recordings_consent_id_fkey" FOREIGN KEY ("consent_id") REFERENCES "interview_consents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
