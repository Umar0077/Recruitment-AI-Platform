-- CreateTable
CREATE TABLE IF NOT EXISTS "interview_voice_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL DEFAULT 'default',
    "version" INTEGER NOT NULL DEFAULT 1,
    "tts_voice_name" TEXT,
    "tts_language" TEXT NOT NULL DEFAULT 'en-US',
    "tts_accent" TEXT NOT NULL DEFAULT 'en-US',
    "tts_rate" DOUBLE PRECISION NOT NULL DEFAULT 0.95,
    "tts_pitch" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "tts_volume" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "stt_provider" TEXT NOT NULL DEFAULT 'deepgram-nova-3',
    "stt_language" TEXT NOT NULL DEFAULT 'en-US',
    "stt_interim_results" BOOLEAN NOT NULL DEFAULT true,
    "stt_endpointing_ms" INTEGER NOT NULL DEFAULT 400,
    "stt_smart_format" BOOLEAN NOT NULL DEFAULT true,
    "stt_connection_timeout_ms" INTEGER NOT NULL DEFAULT 12000,
    "stt_max_reconnects" INTEGER NOT NULL DEFAULT 2,
    "mic_noise_suppression" BOOLEAN NOT NULL DEFAULT true,
    "mic_echo_cancellation" BOOLEAN NOT NULL DEFAULT true,
    "mic_auto_gain_control" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_voice_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "interview_voice_configs_key_key" ON "interview_voice_configs"("key");
