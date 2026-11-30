import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downsampleToPcm16 } from "@/services/speech/pcm-resampler";
import { DeepgramSTT } from "@/services/speech/deepgram-stt";

vi.mock("@/lib/api/client", () => ({
  apiRequest: vi.fn(),
}));

import { apiRequest } from "@/lib/api/client";

class MockWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  static instances = [];
  readyState = 1;
  binaryType = "arraybuffer";
  sent = [];
  onmessage = null;
  onerror = null;
  onclose = null;
  constructor(url) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }
  send(data) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

describe("PCM16 resampler & DeepgramSTT provider", () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.stubGlobal("WebSocket", MockWebSocket);
    vi.stubGlobal("MediaStream", class {
      constructor(tracks) { this.tracks = tracks; }
      getAudioTracks() { return this.tracks; }
      getTracks() { return this.tracks; }
    });
    vi.stubGlobal("AudioContext", class {
      sampleRate = 48000;
      state = "running";
      audioWorklet = null;
      resume() { return Promise.resolve(); }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createScriptProcessor() { return { connect() {}, disconnect() {}, onaudioprocess: null }; }
      close() { return Promise.resolve(); }
    });
    apiRequest.mockResolvedValue({
      data: {
        ticket: "tick-123",
        wsPath: "/api/v1/stt/stream",
        encoding: "linear16",
        sampleRate: 16000,
        channels: 1,
        model: "nova-3",
        language: "en-US",
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("downsamples 48kHz and 44.1kHz Float32 audio cleanly to 16kHz Int16 PCM", () => {
    const buf48 = new Float32Array(4800).fill(0.5);
    const out48 = downsampleToPcm16(buf48, 48000, 16000);
    expect(out48).toBeInstanceOf(Int16Array);
    expect(out48.length).toBe(1600);
    expect(out48[0]).toBeGreaterThan(16000);

    const buf44 = new Float32Array(4410).fill(-0.5);
    const out44 = downsampleToPcm16(buf44, 44100, 16000);
    expect(out44.length).toBe(1600);
    expect(out44[0]).toBeLessThan(-16000);
  });

  it("accumulates is_final segments without duplication, handles interim & speech_final pauses, and finalizes on stop", async () => {
    const stt = new DeepgramSTT();
    const fakeTrack = { readyState: "live", clone: () => ({ stop: vi.fn(), readyState: "live" }), stop: vi.fn() };
    const fakeStream = { getAudioTracks: () => [fakeTrack] };
    const events = [];

    stt.start({
      lang: "en-US",
      interviewId: "iv-1",
      questionCode: "FE-001",
      getStream: () => fakeStream,
      onStart: () => events.push("start"),
      onSpeechActivity: (active) => events.push(`speech:${active}`),
      onSnapshot: (s) => events.push(`snap:${s.finalText}|${s.interimText}`),
    });

    await vi.waitFor(() => expect(typeof MockWebSocket.instances[0]?.onmessage).toBe("function"));
    const ws = MockWebSocket.instances[0];
    expect(ws.url).toContain("/api/v1/stt/stream?ticket=tick-123");

    ws.onmessage({ data: JSON.stringify({ type: "ready", model: "nova-3", language: "en-US", sampleRate: 16000, encoding: "linear16" }) });
    expect(events).toContain("start");

    // Interim only
    ws.onmessage({ data: JSON.stringify({ type: "transcript", transcript: "I worked", isFinal: false, speechFinal: false, confidence: 0.9, start: 0, duration: 0.5 }) });
    expect(stt.snapshot.finalText).toBe("");
    expect(stt.snapshot.interimText).toBe("I worked");
    expect(stt.snapshot.hasUnfinalized).toBe(true);

    // Finalize first segment + speechFinal pause (does NOT stop active session)
    ws.onmessage({ data: JSON.stringify({ type: "transcript", transcript: "I worked on FE campaigns.", isFinal: true, speechFinal: true, confidence: 0.98, start: 0, duration: 1.5 }) });
    expect(stt.isActive).toBe(true);
    expect(stt.snapshot.finalText).toBe("I worked on FE campaigns.");
    expect(stt.snapshot.interimText).toBe("");
    expect(events).toContain("speech:false");

    // Duplicate trailing final segment ignored
    ws.onmessage({ data: JSON.stringify({ type: "transcript", transcript: "I worked on FE campaigns.", isFinal: true, speechFinal: false, confidence: 0.98, start: 0, duration: 1.5 }) });
    expect(stt.snapshot.finalText).toBe("I worked on FE campaigns.");

    // Second segment appended cleanly
    ws.onmessage({ data: JSON.stringify({ type: "transcript", transcript: "For two years.", isFinal: true, speechFinal: true, confidence: 0.95, start: 2.0, duration: 1.0 }) });
    expect(stt.snapshot.finalText).toBe("I worked on FE campaigns. For two years.");

    // Stop triggers finalize + waits for closed ack
    const stopPromise = stt.stop();
    expect(ws.sent).toContain(JSON.stringify({ type: "finalize" }));
    ws.onmessage({ data: JSON.stringify({ type: "closed", reason: "finalized" }) });
    await expect(stopPromise).resolves.toBe("I worked on FE campaigns. For two years.");
  });

  it("preserves confirmed transcript segments if WebSocket closes unexpectedly mid-answer", async () => {
    const stt = new DeepgramSTT();
    const fakeTrack = { readyState: "live", clone: () => ({ stop: vi.fn(), readyState: "live" }), stop: vi.fn() };
    const fakeStream = { getAudioTracks: () => [fakeTrack] };
    const errors = [];

    stt.start({
      lang: "en-US",
      interviewId: "iv-1",
      questionCode: "FE-002",
      getStream: () => fakeStream,
      onError: (code, msg) => errors.push({ code, msg }),
    });

    await vi.waitFor(() => expect(typeof MockWebSocket.instances[0]?.onmessage).toBe("function"));
    const ws = MockWebSocket.instances[0];
    ws.onmessage({ data: JSON.stringify({ type: "ready", model: "nova-3", language: "en-US", sampleRate: 16000, encoding: "linear16" }) });
    ws.onmessage({ data: JSON.stringify({ type: "transcript", transcript: "My monthly average was twelve.", isFinal: true, speechFinal: true, confidence: 0.94, start: 0, duration: 1.8 }) });
    ws.close();

    expect(errors[0].code).toBe("network");
    expect(stt.snapshot.finalText).toBe("My monthly average was twelve.");
  });
});
