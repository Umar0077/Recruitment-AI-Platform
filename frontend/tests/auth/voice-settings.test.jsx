import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { VoiceSettingsView } from "@/components/admin/voice-settings-view";

const mockAuth = vi.hoisted(() => ({
  status: "signedIn",
  profile: { roles: ["SUPER_ADMIN"], permissions: ["users:manage"] },
}));

const mockApi = vi.hoisted(() => ({
  getAdminConfig: vi.fn(),
  updateAdminConfig: vi.fn(),
  resetAdminConfig: vi.fn(),
}));

vi.mock("@/lib/auth/auth-provider", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("@/lib/config/environment", () => ({
  isApiMode: true,
}));

vi.mock("@/lib/api/voice-settings", () => ({
  voiceSettingsApi: mockApi,
}));

describe("Super Admin Voice & Speech Settings UI", () => {
  beforeEach(() => {
    mockAuth.profile = { roles: ["SUPER_ADMIN"], permissions: ["users:manage"] };
    mockApi.getAdminConfig.mockResolvedValue({
      version: 1,
      ttsVoiceName: null,
      ttsLanguage: "en-US",
      ttsAccent: "en-US",
      ttsRate: 0.95,
      ttsPitch: 1.0,
      ttsVolume: 1.0,
      sttProvider: "deepgram-nova-3",
      sttLanguage: "en-US",
      sttInterimResults: true,
      sttEndpointingMs: 400,
      sttSmartFormat: true,
      sttConnectionTimeoutMs: 12000,
      sttMaxReconnects: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
      updatedAt: null,
      updatedByUserId: null,
    });
    mockApi.updateAdminConfig.mockResolvedValue({
      version: 2,
      ttsVoiceName: null,
      ttsLanguage: "en-US",
      ttsAccent: "en-US",
      ttsRate: 1.05,
      ttsPitch: 1.0,
      ttsVolume: 1.0,
      sttProvider: "deepgram-nova-3",
      sttLanguage: "en-US",
      sttInterimResults: true,
      sttEndpointingMs: 400,
      sttSmartFormat: true,
      sttConnectionTimeoutMs: 12000,
      sttMaxReconnects: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
      updatedAt: "2026-11-30T20:50:00Z",
      updatedByUserId: "u1",
    });
    mockApi.resetAdminConfig.mockResolvedValue({
      version: 3,
      ttsVoiceName: null,
      ttsLanguage: "en-US",
      ttsAccent: "en-US",
      ttsRate: 0.95,
      ttsPitch: 1.0,
      ttsVolume: 1.0,
      sttProvider: "deepgram-nova-3",
      sttLanguage: "en-US",
      sttInterimResults: true,
      sttEndpointingMs: 400,
      sttSmartFormat: true,
      sttConnectionTimeoutMs: 12000,
      sttMaxReconnects: 2,
      micNoiseSuppression: true,
      micEchoCancellation: true,
      micAutoGainControl: true,
      updatedAt: "2026-11-30T20:51:00Z",
      updatedByUserId: "u1",
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("blocks non-SUPER_ADMIN users from viewing or editing settings", () => {
    mockAuth.profile = { roles: ["HR_MANAGER"], permissions: ["candidates:read"] };
    render(<VoiceSettingsView />);
    expect(screen.getByText(/Super Admin access required/i)).toBeTruthy();
    expect(mockApi.getAdminConfig).not.toHaveBeenCalled();
  });

  it("loads, updates, and resets global voice & Deepgram settings for SUPER_ADMIN", async () => {
    render(<VoiceSettingsView />);
    await screen.findByText(/Voice & Speech Settings/i);

    const rateInput = screen.getByLabelText(/Speech Speed/i);
    fireEvent.change(rateInput, { target: { value: "1.05" } });

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));
    await waitFor(() => expect(mockApi.updateAdminConfig).toHaveBeenCalledTimes(1));
    expect(mockApi.updateAdminConfig.mock.calls[0][0].ttsRate).toBe(1.05);

    fireEvent.click(screen.getByRole("button", { name: /Reset to Approved Defaults/i }));
    await waitFor(() => expect(mockApi.resetAdminConfig).toHaveBeenCalledTimes(1));
  });
});
