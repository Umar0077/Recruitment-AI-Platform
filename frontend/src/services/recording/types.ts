export type CaptureState =
  | "NOT_REQUESTED"
  | "SCREEN_READY"
  | "PERMISSION_PENDING"
  | "CAPTURE_READY"
  | "RECORDING"
  | "PAUSED"
  | "INTERRUPTED"
  | "FINALIZING"
  | "UPLOADING"
  | "UPLOADED"
  | "FAILED"
  | "CANCELLED";

export interface RecordingPolicy {
  mode?: "approved" | "local_test";
  storageDriver?: "s3" | "local";
  blockers?: string[];
  available: boolean;
  reason: string | null;
  policyReference: string;
  consentVersion?: string;
  retentionDays: number;
  supportEmail: string;
  screenRequirement: "selected_surface" | "full_display";
  cameraEnabled: boolean;
  monitoringEnabled: boolean;
  partBytes: number;
  chunkIntervalMs?: number;
  maxBytes: number;
  width: number;
  height: number;
  fps: number;
  videoBitsPerSecond: number;
}

export interface RecordingEvent {
  id: string;
  type: string;
  occurredAt: string;
  captureState: CaptureState;
  durationMs?: number;
}

export interface RecordingSnapshot {
  errorCode?: string;
  httpStatus?: number;
  requestId?: string;
  failedRoute?: string;
  state: CaptureState;
  message: string;
  uploadedBytes: number;
  capturedBytes: number;
  surface: string;
  systemAudio: boolean;
  mimeType: string;
  interrupted?: boolean;
  recordingId?: string;
  segmentIndex?: number;
  chunkCount?: number;
  uploadStatus?: "idle" | "uploading" | "paused" | "uploaded" | "error";
  cameraConnected?: boolean;
  cameraMuted?: boolean;
  cameraPermission?: "granted" | "denied" | "prompt" | "revoked" | "unavailable" | "not_requested";
  previewAvailable?: boolean;
  connectionOnline?: boolean;
  recorderState?: "inactive" | "recording" | "paused";
  interruptionReason?: string;
  recoveryStatus?: "none" | "recovered_previous_segments" | "reconnecting" | "interrupted";
  lastUploadedAt?: string;
}

export const FORMATS = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4"];

export function recordingFormat() {
  return typeof MediaRecorder === "undefined" ? undefined : FORMATS.find((type) => MediaRecorder.isTypeSupported(type));
}
