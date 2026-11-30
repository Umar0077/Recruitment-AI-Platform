import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export const ALLOWED_VOICE_LANGUAGES = ["en-US", "en-GB", "en-AU", "en-CA", "en-IN"] as const;
export const ALLOWED_STT_LANGUAGES = ["en-US", "en-GB", "en-AU", "en-CA", "en-IN", "en"] as const;
export const ALLOWED_STT_PROVIDERS = ["deepgram-nova-3"] as const;

export class UpdateVoiceSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  ttsVoiceName?: string | null;

  @IsIn(ALLOWED_VOICE_LANGUAGES)
  ttsLanguage!: (typeof ALLOWED_VOICE_LANGUAGES)[number];

  @IsIn(ALLOWED_VOICE_LANGUAGES)
  ttsAccent!: (typeof ALLOWED_VOICE_LANGUAGES)[number];

  @IsNumber()
  @Min(0.8)
  @Max(1.15)
  ttsRate!: number;

  @IsNumber()
  @Min(0.5)
  @Max(1.5)
  ttsPitch!: number;

  @IsNumber()
  @Min(0.2)
  @Max(1.0)
  ttsVolume!: number;

  @IsIn(ALLOWED_STT_PROVIDERS)
  sttProvider!: (typeof ALLOWED_STT_PROVIDERS)[number];

  @IsIn(ALLOWED_STT_LANGUAGES)
  sttLanguage!: (typeof ALLOWED_STT_LANGUAGES)[number];

  @IsBoolean()
  sttInterimResults!: boolean;

  @IsInt()
  @Min(100)
  @Max(5000)
  sttEndpointingMs!: number;

  @IsBoolean()
  sttSmartFormat!: boolean;

  @IsInt()
  @Min(3000)
  @Max(30000)
  sttConnectionTimeoutMs!: number;

  @IsInt()
  @Min(0)
  @Max(5)
  sttMaxReconnects!: number;

  @IsBoolean()
  micNoiseSuppression!: boolean;

  @IsBoolean()
  micEchoCancellation!: boolean;

  @IsBoolean()
  micAutoGainControl!: boolean;
}
