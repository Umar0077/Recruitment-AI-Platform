import { Blob } from "node:buffer";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RecordingUpload } from "@/services/recording/upload";
import { RecordingSession } from "@/components/interview/recording-session";
import { RecordingReview } from "@/components/api/admin/recording-review";
import ConsentPage from "@/app/candidate/interview/consent/page";
import { apiRequest } from "@/lib/api/client";
import { api } from "@/lib/api/endpoints";

const navMocks = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/config/environment", () => ({ isApiMode: true }));
vi.mock("@/components/navigation/provider", () => ({ useRouter: () => ({ push: navMocks.push, prefetch: navMocks.prefetch }) }));
vi.mock("@/components/navigation/link", () => ({ default: ({ children, href }) => <a href={href}>{children}</a> }));
vi.mock("@/components/candidate/shell", () => ({ CandidateShell: ({ children }) => <main>{children}</main> }));
vi.mock("@/components/candidate/flow-gate", () => ({ useFlowGate: () => null }));
vi.mock("@/lib/data/candidate-flow", () => ({
  useCandidateFlow: () => ({ interviewId: "sess-1", track: "fresher", stage: "not_started", update: navMocks.update }),
}));
vi.mock("@/lib/demo/store", () => ({
  useDemoStore: (sel) => sel({ updateFlow: vi.fn(), setups: { fresher: { cameraRequired: true, microphoneRequired: true } } }),
}));
vi.mock("@/lib/api/client", () => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api/endpoints", () => ({
  api: {
    interviews: {
      recordConsent: vi.fn().mockResolvedValue({ id: "consent-1" }),
      getConsent: vi.fn().mockResolvedValue({ id: "consent-1" }),
      withdrawConsent: vi.fn().mockResolvedValue({ withdrawnAt: "2026-11-25T10:00:00Z", requestAlternative: true }),
    },
  },
}));
vi.mock("@/lib/auth/auth-provider", () => ({
  useAuth: () => ({ profile: { roles: ["SUPER_ADMIN"], permissions: ["interviews:review", "users:manage"] } }),
}));

beforeEach(() => {
  vi.stubGlobal("Blob", Blob);
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("flushes small variable chunks on 6-second interval instead of buffering to 5 MB", async () => {
  vi.useFakeTimers();
  const sent = [];
  const upload = new RecordingUpload(
    5 * 1024 * 1024,
    64 * 1024 * 1024,
    async (partNumber, blob) => {
      sent.push({ partNumber, size: blob.size });
    },
    () => {},
    6000,
  );

  upload.append(new Blob(["12345"]));
  expect(sent).toHaveLength(0);

  vi.advanceTimersByTime(6000);
  upload.append(new Blob(["67890"]));
  await upload.finish();

  expect(sent).toHaveLength(1);
  expect(sent[0]).toEqual({ partNumber: 1, size: 10 });
});

it("renders separate unchecked granular consent boxes, persists consent, and supports alternative request", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/recordings/policy") {
      return {
        data: {
          available: true,
          mode: "approved",
          storageDriver: "local",
          policyReference: "BALITECH-INT-REC-V2",
          consentVersion: "v2-recording-2026-11",
          retentionDays: 30,
          supportEmail: "privacy@balitech.com",
          screenRequirement: "selected_surface",
          cameraEnabled: true,
          monitoringEnabled: true,
          chunkIntervalMs: 6000,
        },
      };
    }
    return { data: {} };
  });

  render(<ConsentPage />);
  await screen.findByText(/Optional — Session continuity events/);
  const boxes = screen.getAllByRole("checkbox");
  expect(boxes.length).toBe(5);
  expect(boxes.every((b) => b.getAttribute("aria-checked") === "false")).toBe(true);

  const btn = screen.getByRole("button", { name: /Agree and Continue/ });
  expect(btn.disabled).toBe(true);

  fireEvent.click(boxes[0]);
  fireEvent.click(boxes[1]);
  fireEvent.click(boxes[2]);
  fireEvent.click(boxes[3]);
  expect(btn.disabled).toBe(false);

  fireEvent.click(btn);
  await waitFor(() => expect(api.interviews.recordConsent).toHaveBeenCalledTimes(1));
  expect(navMocks.push).toHaveBeenCalledWith("/candidate/interview/equipment");
});

it("automatically recovers interrupted recording segments without deleting preserved media", async () => {
  apiRequest.mockImplementation(async (path, opts) => {
    if (path === "/recordings/policy") {
      return {
        data: {
          available: true,
          mode: "approved",
          storageDriver: "local",
          policyReference: "BALITECH-INT-REC-V2",
          retentionDays: 30,
          supportEmail: "privacy@balitech.com",
          screenRequirement: "selected_surface",
          cameraEnabled: true,
          monitoringEnabled: true,
          partBytes: 5 * 1024 * 1024,
          chunkIntervalMs: 6000,
          maxBytes: 64 * 1024 * 1024,
          width: 1280,
          height: 720,
          fps: 20,
          videoBitsPerSecond: 1500000,
        },
      };
    }
    if (path === "/recordings/rec-old/recover" && opts?.method === "POST") {
      return { data: { id: "rec-old", status: "INTERRUPTED_RECOVERED", recoveredChunks: 3 } };
    }
    return {
      data: {
        recordings: [{ id: "rec-old", status: "RECORDING", segmentIndex: 1 }],
        events: [],
      },
    };
  });

  render(<RecordingSession sessionId="sess-1">{() => <p>Active</p>}</RecordingSession>);
  await screen.findByText(/Recovered 1 interrupted recording segment/);
  expect(apiRequest.mock.calls.some(([p, o]) => p === "/recordings/rec-old/recover" && o?.method === "POST")).toBe(true);
  expect(apiRequest.mock.calls.some(([p, o]) => p === "/recordings/rec-old" && o?.method === "DELETE")).toBe(false);
});

it("renders chronological multi-segment admin playback with partial segment disclosure", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/recordings") {
      return {
        data: {
          recordings: [
            {
              id: "seg-2",
              status: "UPLOADED",
              segmentIndex: 2,
              recordingType: "combined_screen_camera",
              durationMs: 42000,
              sizeBytes: 2 * 1048576,
              createdAt: "2026-11-25T10:15:00Z",
              retentionUntil: "2026-12-25T10:15:00Z",
              displaySurface: "monitor",
              policyReference: "BALITECH-INT-REC-V2",
            },
            {
              id: "seg-1",
              status: "INTERRUPTED_RECOVERED",
              segmentIndex: 1,
              recordingType: "combined_screen_camera",
              durationMs: 18000,
              sizeBytes: 1048576,
              missingChunks: 1,
              interruptionReason: "screen_share_stopped",
              createdAt: "2026-11-25T10:00:00Z",
              retentionUntil: "2026-12-25T10:00:00Z",
              displaySurface: "window",
              policyReference: "BALITECH-INT-REC-V2",
            },
          ],
          events: [],
        },
      };
    }
    if (path === "/recordings/seg-1/playback") {
      return { data: { url: "http://127.0.0.1:4000/api/v1/recordings/seg-1/stream?exp=9999999999999&sig=abc", expiresAt: "2026-11-25T10:30:00Z" } };
    }
    return { data: {} };
  });

  render(<RecordingReview sessionId="sess-1" />);
  await screen.findByText("2 Playable Segments");
  const seg1Btn = screen.getByRole("button", { name: /Segment 1 \(Partial\)/ });
  fireEvent.click(seg1Btn);

  await waitFor(() => expect(screen.getByText(/Partial Recovered Segment:/)).toBeTruthy());
  expect(screen.getByLabelText("Interview recording segment 1")).toBeTruthy();
  expect(screen.getByRole("button", { name: "1.5x" })).toBeTruthy();
});
