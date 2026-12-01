import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import type { EnvironmentVariables } from "../../config/env.validation";
import { mapDeepgramErrorCode, mapDeepgramMessage, type SttClientEvent } from "./deepgram-config";
import { SttService, type SttTicketPayload } from "./stt.service";

const MAX_AUDIO_CHUNK_BYTES = 32 * 1024;
const MAX_PENDING_CHUNKS = 32;
const KEEPALIVE_INTERVAL_MS = 5_000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const IDLE_TIMEOUT_MS = 60_000;
const FINALIZE_WAIT_MS = 2_500;

export type UpstreamFactory = (url: string, apiKey: string) => WebSocket;

@Injectable()
export class SttGateway implements OnModuleDestroy {
  private readonly logger = new Logger(SttGateway.name);
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: 65_536 });
  private attachedServer: HttpServer | null = null;
  private readonly cleanups = new Set<() => void>();
  private readonly upstreamFactory: UpstreamFactory;

  constructor(
    private readonly stt: SttService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.upstreamFactory = (url, apiKey) =>
      new WebSocket(url, {
        headers: { Authorization: `Token ${apiKey}` },
        handshakeTimeout: 10_000,
      });
  }

  attachToServer(server: HttpServer) {
    if (this.attachedServer === server) return;
    this.attachedServer = server;
    const prefix = this.config.get("API_PREFIX", { infer: true }).replace(/^\/+|\/+$/g, "");
    const targetPath = `/${prefix}/stt/stream`;

    const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const reqUrl = new URL(req.url ?? "/", "http://localhost");
      if (reqUrl.pathname !== targetPath) return;

      void this.handleUpgrade(req, socket, head, reqUrl).catch(() => {
        try {
          socket.write("HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\n\r\n");
        } catch {
          // Socket already closed.
        }
        socket.destroy();
      });
    };

    server.on("upgrade", onUpgrade);
    this.cleanups.add(() => server.off("upgrade", onUpgrade));
  }

  private async handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer, reqUrl: URL) {
    const ticket = reqUrl.searchParams.get("ticket") ?? "";
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : undefined;
    const verified = ticket ? await this.stt.consumeTicket(ticket, origin) : null;
    if (!verified || !this.stt.configured) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    const effectiveUrl = await this.stt.buildEffectiveUpstreamUrl();
    this.wss.handleUpgrade(req, socket, head, (clientWs) => {
      this.bridgeClient(clientWs, verified, undefined, effectiveUrl);
    });
  }

  bridgeClient(clientWs: WebSocket, session: SttTicketPayload, customUpstreamFactory?: UpstreamFactory, upstreamUrlOverride?: string) {
    const settings = this.stt.settings;
    const upstreamUrl = upstreamUrlOverride ?? this.stt.buildUpstreamUrl();
    const factory = customUpstreamFactory ?? this.upstreamFactory;
    let upstream: WebSocket;
    try {
      upstream = factory(upstreamUrl, settings.DEEPGRAM_API_KEY.trim());
    } catch {
      this.sendClient(clientWs, { type: "error", code: "PROVIDER_UNAVAILABLE", message: "Could not initialize Deepgram stream." });
      clientWs.close(1011, "upstream_init_failed");
      return;
    }

    const pendingChunks: Buffer[] = [];
    let closed = false;
    let finalizing = false;
    let lastActivityAt = Date.now();
    let lastUpstreamSendAt = Date.now();
    let finalizeTimer: ReturnType<typeof setTimeout> | undefined;

    const sendJson = (evt: SttClientEvent) => this.sendClient(clientWs, evt);

    const teardown = (reason: string, clientCode = 1000) => {
      if (closed) return;
      closed = true;
      clearInterval(keepAliveTimer);
      clearInterval(heartbeatTimer);
      clearTimeout(finalizeTimer);
      unregister();
      pendingChunks.length = 0;
      if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
        try {
          if (upstream.readyState === WebSocket.OPEN) upstream.send(JSON.stringify({ type: "CloseStream" }));
          upstream.close();
        } catch {
          // Ignore close errors.
        }
      }
      if (clientWs.readyState === WebSocket.OPEN || clientWs.readyState === WebSocket.CONNECTING) {
        sendJson({ type: "closed", reason });
        try {
          clientWs.close(clientCode, reason);
        } catch {
          // Ignore close errors.
        }
      }
    };

    const unregister = this.stt.registerConnection(
      session.candidateId,
      `${session.interviewId}:${session.questionCode}`,
      (reason) => teardown(reason ?? "closed"),
    );

    const keepAliveTimer = setInterval(() => {
      if (closed || finalizing) return;
      if (upstream.readyState === WebSocket.OPEN && Date.now() - lastUpstreamSendAt >= KEEPALIVE_INTERVAL_MS - 500) {
        try {
          upstream.send(JSON.stringify({ type: "KeepAlive" }));
          lastUpstreamSendAt = Date.now();
        } catch {
          // Upstream close handler will clean up.
        }
      }
    }, KEEPALIVE_INTERVAL_MS);

    const heartbeatTimer = setInterval(() => {
      if (closed) return;
      if (Date.now() - lastActivityAt > IDLE_TIMEOUT_MS) {
        teardown("idle_timeout", 4408);
        return;
      }
      if (clientWs.readyState === WebSocket.OPEN) {
        try {
          clientWs.ping();
        } catch {
          teardown("ping_failed", 1011);
        }
      }
    }, HEARTBEAT_INTERVAL_MS);

    upstream.on("open", () => {
      if (closed) return;
      sendJson({
        type: "ready",
        model: settings.DEEPGRAM_STT_MODEL,
        language: settings.DEEPGRAM_STT_LANGUAGE,
        sampleRate: 16000,
        encoding: "linear16",
      });
      while (pendingChunks.length > 0 && upstream.readyState === WebSocket.OPEN) {
        const chunk = pendingChunks.shift()!;
        upstream.send(chunk);
        lastUpstreamSendAt = Date.now();
      }
    });

    upstream.on("message", (data: RawData) => {
      if (closed) return;
      const text = typeof data === "string" ? data : Buffer.isBuffer(data) ? data.toString("utf8") : "";
      if (!text) return;
      const mapped = mapDeepgramMessage(text);
      if (mapped) {
        sendJson(mapped);
        if (mapped.type === "error") {
          teardown(mapped.code, 1011);
        }
      }
    });

    upstream.on("unexpected-response", (_req, res) => {
      if (closed) return;
      const mapped = mapDeepgramErrorCode(`HTTP ${res.statusCode ?? 502}`);
      this.logger.warn(`Deepgram upstream rejected handshake (${res.statusCode ?? "unknown"})`);
      sendJson({ type: "error", ...mapped });
      teardown(mapped.code, 1011);
    });

    upstream.on("error", (err) => {
      if (closed) return;
      const mapped = mapDeepgramErrorCode(err?.message ?? "upstream_error");
      this.logger.warn(`Deepgram stream error: ${mapped.code}`);
      sendJson({ type: "error", ...mapped });
      teardown(mapped.code, 1011);
    });

    upstream.on("close", (code: number) => {
      if (closed) return;
      // Never log provider reason strings, audio, transcripts, tickets, or credential-bearing URLs.
      this.logger.log({ event: "stt.upstream_closed", interviewId: session.interviewId, questionCode: session.questionCode, code, finalizing });
      teardown(finalizing ? "finalized" : "upstream_closed");
    });

    clientWs.on("pong", () => {
      lastActivityAt = Date.now();
    });

    clientWs.on("message", (data: RawData, isBinary: boolean) => {
      if (closed) return;
      lastActivityAt = Date.now();
      if (isBinary) {
        if (finalizing) return;
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        if (buf.length === 0 || buf.length > MAX_AUDIO_CHUNK_BYTES) {
          sendJson({ type: "error", code: "INVALID_AUDIO_PAYLOAD", message: "Audio chunk size exceeded safety limits." });
          teardown("payload_limit", 1009);
          return;
        }
        if (upstream.readyState === WebSocket.OPEN) {
          upstream.send(buf);
          lastUpstreamSendAt = Date.now();
        } else if (upstream.readyState === WebSocket.CONNECTING) {
          if (pendingChunks.length >= MAX_PENDING_CHUNKS) {
            sendJson({ type: "error", code: "BACKPRESSURE_EXCEEDED", message: "Audio buffer overflow while connecting." });
            teardown("backpressure", 1008);
            return;
          }
          pendingChunks.push(buf);
        }
        return;
      }

      try {
        const msg = JSON.parse(data.toString("utf8")) as { type?: string };
        if (msg.type === "keepalive" && upstream.readyState === WebSocket.OPEN) {
          upstream.send(JSON.stringify({ type: "KeepAlive" }));
          lastUpstreamSendAt = Date.now();
        } else if (msg.type === "finalize") {
          finalizing = true;
          if (upstream.readyState === WebSocket.OPEN) {
            upstream.send(JSON.stringify({ type: "Finalize" }));
            upstream.send(JSON.stringify({ type: "CloseStream" }));
          }
          finalizeTimer = setTimeout(() => teardown("finalized"), FINALIZE_WAIT_MS);
        } else if (msg.type === "close") {
          teardown("client_closed");
        }
      } catch {
        // Ignore malformed client control frames safely.
      }
    });

    clientWs.on("close", () => {
      teardown("client_disconnected");
    });

    clientWs.on("error", () => {
      teardown("client_error", 1011);
    });
  }

  private sendClient(ws: WebSocket, payload: SttClientEvent) {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing sockets.
    }
  }

  onModuleDestroy() {
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups.clear();
    this.wss.close();
  }
}
