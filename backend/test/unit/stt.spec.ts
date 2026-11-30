import { ConfigService } from "@nestjs/config";
import { EventEmitter } from "node:events";
import { WebSocket } from "ws";
import { EnvironmentVariables } from "../../src/config/env.validation";
import { PERMISSIONS } from "../../src/common/constants/permissions";
import { buildDeepgramListenUrl, mapDeepgramErrorCode, mapDeepgramMessage } from "../../src/modules/stt/deepgram-config";
import { SttService } from "../../src/modules/stt/stt.service";
import { SttGateway } from "../../src/modules/stt/stt.gateway";

class MockSocket extends EventEmitter {
  readyState: number = WebSocket.OPEN;
  sent: (string | Buffer)[] = [];
  closedWith?: { code?: number; reason?: string };
  send(data: string | Buffer) {
    this.sent.push(data);
  }
  ping() {}
  close(code?: number, reason?: string) {
    this.readyState = WebSocket.CLOSED;
    this.closedWith = { code, reason };
    this.emit("close");
  }
}

describe("Deepgram Nova-3 STT config, ticket auth & gateway", () => {
  const baseEnv = {
    ...new EnvironmentVariables(),
    DEEPGRAM_STT_ENABLED: true,
    DEEPGRAM_API_KEY: "dg-test-key-not-logged",
    FRONTEND_ORIGINS: "http://localhost:3000",
  };

  const candUser = {
    id: "user-1",
    candidateId: "cand-1",
    roles: ["CANDIDATE" as const],
    permissions: new Set([PERMISSIONS.INTERVIEWS_TAKE]),
  };

  it("builds official Nova-3 streaming URL with linear16 16kHz mono", () => {
    const url = new URL(buildDeepgramListenUrl(baseEnv));
    expect(url.origin + url.pathname).toBe("wss://api.deepgram.com/v1/listen");
    expect(url.searchParams.get("model")).toBe("nova-3");
    expect(url.searchParams.get("encoding")).toBe("linear16");
    expect(url.searchParams.get("sample_rate")).toBe("16000");
    expect(url.searchParams.get("channels")).toBe("1");
    expect(url.searchParams.get("interim_results")).toBe("true");
    expect(url.searchParams.get("smart_format")).toBe("true");
    expect(url.searchParams.get("endpointing")).toBe("400");
  });

  it("maps Deepgram interim, is_final, speech_final, VAD, and error events safely", () => {
    expect(
      mapDeepgramMessage(
        JSON.stringify({
          type: "Results",
          is_final: false,
          speech_final: false,
          channel: { alternatives: [{ transcript: "hello wor", confidence: 0.88 }] },
        }),
      ),
    ).toMatchObject({ type: "transcript", transcript: "hello wor", isFinal: false, speechFinal: false });

    expect(
      mapDeepgramMessage(
        JSON.stringify({
          type: "Results",
          is_final: true,
          speech_final: true,
          start: 0.4,
          duration: 1.2,
          channel: { alternatives: [{ transcript: "Hello world.", confidence: 0.97 }] },
        }),
      ),
    ).toMatchObject({ type: "transcript", transcript: "Hello world.", isFinal: true, speechFinal: true });

    expect(mapDeepgramMessage(JSON.stringify({ type: "SpeechStarted" }))).toEqual({ type: "speech_started" });
    expect(mapDeepgramMessage(JSON.stringify({ type: "UtteranceEnd" }))).toEqual({ type: "utterance_end" });
    expect(mapDeepgramErrorCode("HTTP 401 Unauthorized").code).toBe("PROVIDER_AUTH_FAILED");
    expect(mapDeepgramErrorCode("HTTP 429 rate limit").code).toBe("RATE_LIMITED");
    expect(mapDeepgramErrorCode("400 bad encoding").code).toBe("INVALID_AUDIO_ENCODING");
    expect(mapDeepgramErrorCode("timeout").code).toBe("PROVIDER_TIMEOUT");
  });

  it("rejects missing API key and unauthorized/expired interviews when issuing tickets", async () => {
    const prisma = { interviewSession: { findUnique: jest.fn() } };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };

    const missingKeySvc = new SttService(
      prisma as never,
      new ConfigService({ ...baseEnv, DEEPGRAM_API_KEY: "" }),
      audit as never,
    );
    await expect(missingKeySvc.issueTicket("iv-1", "FE-001", candUser as never)).rejects.toMatchObject({
      status: 503,
      code: "FEATURE_DISABLED",
    });

    const svc = new SttService(prisma as never, new ConfigService(baseEnv), audit as never);
    prisma.interviewSession.findUnique.mockResolvedValueOnce({
      id: "iv-1",
      candidateId: "other-cand",
      status: "IN_PROGRESS",
      expiresAt: new Date(Date.now() + 60_000),
      candidate: { deletedAt: null },
      questions: [{ id: "sq-1", code: "FE-001", answer: null }],
    });
    await expect(svc.issueTicket("iv-1", "FE-001", candUser as never)).rejects.toMatchObject({ status: 404 });

    prisma.interviewSession.findUnique.mockResolvedValueOnce({
      id: "iv-1",
      candidateId: "cand-1",
      status: "IN_PROGRESS",
      expiresAt: new Date(Date.now() - 1000),
      candidate: { deletedAt: null },
      questions: [{ id: "sq-1", code: "FE-001", answer: null }],
    });
    await expect(svc.issueTicket("iv-1", "FE-001", candUser as never)).rejects.toMatchObject({
      status: 410,
      code: "INTERVIEW_EXPIRED",
    });
  });

  it("issues single-use tickets, validates origin, streams PCM16 audio, and finalizes cleanly", async () => {
    const prisma = {
      interviewSession: {
        findUnique: jest.fn().mockResolvedValue({
          id: "iv-1",
          candidateId: "cand-1",
          status: "IN_PROGRESS",
          expiresAt: new Date(Date.now() + 60_000),
          candidate: { deletedAt: null },
          questions: [{ id: "sq-1", code: "FE-001", answer: null }],
        }),
      },
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const svc = new SttService(prisma as never, new ConfigService(baseEnv), audit as never);

    const issued = await svc.issueTicket("iv-1", "FE-001", candUser as never, "req-1");
    expect(issued.wsPath).toBe("/api/v1/stt/stream");
    expect(issued.encoding).toBe("linear16");
    expect(issued.sampleRate).toBe(16000);

    // Wrong origin rejected
    await expect(svc.consumeTicket(issued.ticket, "https://evil.example")).resolves.toBeNull();

    // Valid ticket issued again and consumed once
    const issued2 = await svc.issueTicket("iv-1", "FE-001", candUser as never, "req-2");
    const consumed = await svc.consumeTicket(issued2.ticket, "http://localhost:3000");
    expect(consumed?.interviewId).toBe("iv-1");
    await expect(svc.consumeTicket(issued2.ticket, "http://localhost:3000")).resolves.toBeNull();

    const gw = new SttGateway(svc, new ConfigService(baseEnv));
    const clientWs = new MockSocket();
    const upstreamWs = new MockSocket();
    upstreamWs.readyState = WebSocket.CONNECTING;

    gw.bridgeClient(clientWs as unknown as WebSocket, consumed!, () => upstreamWs as unknown as WebSocket);

    // Buffer binary PCM16 chunk before upstream open
    const pcm = Buffer.alloc(3200, 1);
    clientWs.emit("message", pcm, true);
    expect(upstreamWs.sent).toHaveLength(0);

    // Upstream opens and flushes buffered chunk
    upstreamWs.readyState = WebSocket.OPEN;
    upstreamWs.emit("open");
    expect(JSON.parse(clientWs.sent[0] as string)).toMatchObject({ type: "ready", model: "nova-3", sampleRate: 16000 });
    expect(upstreamWs.sent[0]).toEqual(pcm);

    // Upstream sends Deepgram result
    upstreamWs.emit(
      "message",
      JSON.stringify({
        type: "Results",
        is_final: true,
        speech_final: false,
        channel: { alternatives: [{ transcript: "Confirmed segment.", confidence: 0.96 }] },
      }),
    );
    expect(JSON.parse(clientWs.sent[1] as string)).toMatchObject({
      type: "transcript",
      transcript: "Confirmed segment.",
      isFinal: true,
    });

    // Finalize forwards Finalize + CloseStream and closes cleanly
    clientWs.emit("message", Buffer.from(JSON.stringify({ type: "finalize" })), false);
    expect(upstreamWs.sent.slice(1)).toEqual([JSON.stringify({ type: "Finalize" }), JSON.stringify({ type: "CloseStream" })]);

    upstreamWs.emit("close");
    expect(clientWs.closedWith?.reason).toBe("finalized");
    gw.onModuleDestroy();
  });
});
