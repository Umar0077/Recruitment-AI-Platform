import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RecordingSession } from "@/components/interview/recording-session";
import { apiRequest } from "@/lib/api/client";
vi.mock("@/lib/api/client", () => ({ apiRequest: vi.fn() }));
let devices;
const enabled = { available: true, reason: null, policyReference: "Fictional policy", supportEmail: "support@example.test", retentionDays: 7, screenRequirement: "selected_surface", cameraEnabled: true, monitoringEnabled: true };
beforeEach(() => { devices = { getDisplayMedia: vi.fn(), getUserMedia: vi.fn() }; vi.stubGlobal("navigator", { mediaDevices: devices }); apiRequest.mockImplementation(async path => ({ data: path.endsWith("policy") ? enabled : { recordings: [] } })); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("does not allow a local checkbox to authorize missing server consent", async () => {
  render(<RecordingSession sessionId="fictional">{() => <p>Interview questions</p>}</RecordingSession>);
  await screen.findByText(/I consent to the sources/); const boxes = screen.getAllByRole("checkbox"); expect(boxes.every(b => !b.checked)).toBe(true);
  expect(screen.getByRole("button", { name: /Start Screen Sharing/ }).disabled).toBe(true); expect(devices.getDisplayMedia).not.toHaveBeenCalled(); expect(devices.getUserMedia).not.toHaveBeenCalled(); expect(screen.queryByText("Interview questions")).toBeNull();
  fireEvent.click(boxes[0]); expect(screen.getByRole("button", { name: /Start Screen Sharing/ }).disabled).toBe(true); expect(boxes[1].checked).toBe(false);
});
it("blocks unrecorded continuation when privacy/storage are unavailable and offers alternative assessment or exit", async () => {
  apiRequest.mockImplementation(async path => ({ data: path.endsWith("policy") ? { ...enabled, available: false, reason: "Approved privacy and storage settings are required." } : { recordings: [] } }));
  render(<RecordingSession sessionId="fictional">{() => <p>Interview questions</p>}</RecordingSession>); await screen.findByText(/Approved privacy/);
  expect(screen.queryByRole("button", { name: /Continue without recording/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Request Alternative Assessment/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /Exit to Status/ })).toBeTruthy();
  expect(screen.queryByText("Interview questions")).toBeNull();
  expect(devices.getDisplayMedia).not.toHaveBeenCalled(); expect(devices.getUserMedia).not.toHaveBeenCalled();
});
it("stops the loader and offers retry or alternative assessment after policy errors without unrecorded bypass", async () => {
  apiRequest.mockRejectedValue(new Error("offline")); render(<RecordingSession sessionId="fictional">{() => <p>Interview questions</p>}</RecordingSession>);
  await screen.findByRole("alert"); await waitFor(() => expect(screen.queryByText("Checking recording readiness…")).toBeNull());
  expect(screen.getByRole("button", { name: "Retry readiness" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Continue without recording/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Request Alternative Assessment/ })).toBeTruthy();
});
it("saves explicit renewed consent, with optional audio independently selectable", async () => {
  let current = { id: 'old', policyReference: enabled.policyReference, consentVersion: 'v2-recording-2026-11', cameraGranted: true, microphoneGranted: true, screenGranted: true, monitoringGranted: true, systemAudioGranted: false, withdrawnAt: '2026-01-01' };
  apiRequest.mockImplementation(async (path, options) => {
    if (path.endsWith('policy')) return { data: enabled };
    if (path.endsWith('/consent')) {
      if (options?.method === 'POST') current = { ...current, id: 'renewed', withdrawnAt: null, monitoringGranted: options.body.monitoringConsent, systemAudioGranted: options.body.systemAudioConsent };
      return { data: current };
    }
    return { data: { recordings: [] } };
  });
  render(<RecordingSession sessionId="fictional">{() => <p>Interview questions</p>}</RecordingSession>);
  await screen.findByText(/Recording consent must be reviewed again/);
  const boxes = screen.getAllByRole('checkbox');
  fireEvent.click(boxes[0]); fireEvent.click(boxes[2]); expect(boxes[2].checked).toBe(true); fireEvent.click(boxes[2]);
  expect(screen.getByRole('button', { name: 'Start Screen Sharing' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Review & Confirm Consent' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Start Screen Sharing' }).disabled).toBe(false));
  expect(apiRequest).toHaveBeenCalledWith('/interviews/fictional/consent', expect.objectContaining({ method: 'POST', body: expect.objectContaining({ systemAudioConsent: false, interviewConsent: true }) }));
  fireEvent.click(boxes[0]); window.dispatchEvent(new Event('focus'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Start Screen Sharing' }).disabled).toBe(true));
  expect(boxes[0].checked).toBe(false);
});
