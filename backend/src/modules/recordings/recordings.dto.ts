import { IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from "class-validator";

export const CAPTURE_STATES = ["NOT_REQUESTED", "SCREEN_READY", "PERMISSION_PENDING", "CAPTURE_READY", "RECORDING", "PAUSED", "INTERRUPTED", "FINALIZING", "UPLOADING", "UPLOADED", "FAILED", "CANCELLED"] as const;
export const TECHNICAL_EVENT_TYPES = [
  "SCREEN_SHARE_STARTED",
  "SCREEN_SHARE_STOPPED",
  "CAMERA_CONNECTED",
  "CAMERA_INTERRUPTED",
  "CAMERA_PERMISSION_GRANTED",
  "CAMERA_PERMISSION_DENIED",
  "CAMERA_PERMISSION_REVOKED",
  "CAMERA_PREVIEW_ACTIVE",
  "CAMERA_PREVIEW_UNAVAILABLE",
  "MICROPHONE_INTERRUPTED",
  "RECORDING_STARTED",
  "RECORDING_COMPLETED",
  "UPLOAD_CHUNK_CONFIRMED",
  "UPLOAD_FAILED",
  "CONNECTION_OFFLINE",
  "CONNECTION_RESTORED",
  "PAGE_EXITED",
] as const;
export const MONITORING_EVENT_TYPES = ["TAB_HIDDEN", "TAB_VISIBLE", "FOCUS_LOST", "FOCUS_RESTORED", "FULLSCREEN_ENTERED", "FULLSCREEN_EXITED"] as const;
export const EVENT_TYPES = [...TECHNICAL_EVENT_TYPES, ...MONITORING_EVENT_TYPES] as const;
export const CAMERA_STATUSES = ["connected", "disconnected", "preview_unavailable", "permission_revoked", "off"] as const;
export const CAMERA_PERMISSIONS = ["granted", "denied", "prompt", "revoked", "unavailable", "not_requested"] as const;
export const MEDIA_TYPES = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4"];
export const RECORDING_TYPES = ["combined_screen_camera", "screen_only", "camera_only"] as const;

export class BeginRecordingDto {
  @IsUUID() sessionId!: string;
  @IsUUID() clientId!: string;
  @IsIn([true]) consent!: boolean;
  @IsString() @MaxLength(200) policyReference!: string;
  @IsBoolean() monitoringConsent!: boolean;
  @IsBoolean() cameraConsent!: boolean;
  @IsBoolean() systemAudioConsent!: boolean;
  @IsIn(["monitor", "window", "browser", "unknown"]) displaySurface!: string;
  @IsIn(MEDIA_TYPES) contentType!: string;
  @IsOptional() @IsUUID() consentId?: string;
  @IsOptional() @IsIn(RECORDING_TYPES) recordingType?: (typeof RECORDING_TYPES)[number];
  @IsOptional() @IsIn(CAMERA_STATUSES) cameraStatus?: (typeof CAMERA_STATUSES)[number];
  @IsOptional() @IsIn(CAMERA_PERMISSIONS) cameraPermission?: (typeof CAMERA_PERMISSIONS)[number];
}

export class PartDto {
  @IsInt() @Min(1) @Max(2400) partNumber!: number;
  @IsInt() @Min(1) @Max(5 * 1024 * 1024) sizeBytes!: number;
}

export class CompleteRecordingDto {
  @IsInt() @Min(1) @Max(2400) partsCount!: number;
  @IsInt() @Min(0) @Max(4 * 3600000) durationMs!: number;
  @IsOptional() @IsBoolean() interrupted?: boolean;
  @IsOptional() @IsString() @MaxLength(200) interruptionReason?: string;
}

export class RecordingEventDto {
  @IsUUID() id!: string;
  @IsIn(EVENT_TYPES) type!: string;
  @IsISO8601() occurredAt!: string;
  @IsIn(CAPTURE_STATES) captureState!: string;
  @IsOptional() @IsInt() @Min(0) @Max(86400000) durationMs?: number;
  @IsOptional() @IsIn(CAMERA_STATUSES) cameraStatus?: (typeof CAMERA_STATUSES)[number];
  @IsOptional() @IsIn(CAMERA_PERMISSIONS) cameraPermission?: (typeof CAMERA_PERMISSIONS)[number];
}

export class RecoverRecordingDto { @IsOptional() @IsUUID() clientId?: string; }
