# InterviewOS — Deepgram Nova-3 Real-Time Speech-to-Text Integration Report

**Date:** 2026-11-27  
**Workspace:** `C:\Users\DEV-BT\Desktop\AI Recruitment Project`

---

## 1. Root Causes & Limitations of Previous STT Implementation
- Previously, `VoiceInterview` relied solely on `BrowserSTT` (`window.SpeechRecognition` / `webkitSpeechRecognition`), which depends on vendor-specific browser support (unsupported in several browsers/privacy modes) and routes audio through browser-vendor services without unified server-side session/auth control.

## 2. Architecture & Security Design
`Candidate Microphone` → `AudioWorklet (pcm16-processor.js, 16 kHz mono Linear16)` → `Authenticated InterviewOS WebSocket (/api/v1/stt/stream?ticket=...)` → `NestJS SttGateway` → `Deepgram Nova-3 Streaming API (wss://api.deepgram.com/v1/listen)` → `Live Interim & Finalized Transcripts` → `PostgreSQL InterviewAnswer / InterviewTranscript`.

- **Authentication & Authorization (`SttService` + `SttController` + `SttGateway`):**
  - `POST /api/v1/stt/sessions` (`AuthGuard` + `interviews:take`) verifies candidate ownership, `IN_PROGRESS` status, non-expired deadline, non-deleted candidate, and active question code, then issues a single-use 45-second random hex `ticket`.
  - `SttGateway` validates `Origin` against `FRONTEND_ORIGINS`, consumes the single-use `ticket`, enforces max 2 concurrent streams per candidate (closing overlapping streams for the same question), caps binary frames at 32 KB, buffers up to 32 pre-open frames, sends Deepgram `KeepAlive` every 5s, client ping/pong every 15s, 60s idle timeout, and `Finalize` + `CloseStream` on stop.
  - `DEEPGRAM_API_KEY` remains strictly server-side (`backend/.env`), never logged or exposed in `NEXT_PUBLIC_*`.

## 3. Configuration
Added validated fields to `backend/src/config/env.validation.ts`, `backend/.env.example`, and non-secret defaults in `backend/.env`:
- `DEEPGRAM_STT_ENABLED=true`
- `DEEPGRAM_STT_MODEL=nova-3`
- `DEEPGRAM_STT_LANGUAGE=en-US`
- `DEEPGRAM_STT_INTERIM_RESULTS=true`
- `DEEPGRAM_STT_ENDPOINTING_MS=400`
- `DEEPGRAM_STT_SMART_FORMAT=true`
- `DEEPGRAM_STT_WS_URL=wss://api.deepgram.com/v1/listen`

## 4. Files Created & Modified
- **Backend Created:** `backend/src/modules/stt/deepgram-config.ts`, `backend/src/modules/stt/stt.service.ts`, `backend/src/modules/stt/stt.gateway.ts`, `backend/src/modules/stt/stt.controller.ts`, `backend/src/modules/stt/stt.module.ts`, `backend/test/unit/stt.spec.ts`
- **Backend Modified:** `backend/package.json` (`ws`, `@types/ws`), `backend/src/config/env.validation.ts`, `backend/.env.example`, `backend/src/app.module.ts`, `backend/src/main.ts`
- **Frontend Created:** `frontend/public/worklets/pcm16-processor.js`, `frontend/src/services/speech/pcm-resampler.ts`, `frontend/src/services/speech/deepgram-stt.ts`, `frontend/tests/speech/deepgram-stt.test.js`
- **Frontend Modified:** `frontend/src/hooks/speech/use-speech-recognition.ts`, `frontend/src/components/interview/voice-interview.tsx`, `frontend/src/app/candidate/interview/session/page.tsx`, `frontend/src/services/speech/transcript.ts`, `frontend/src/lib/interview/privacy-copy.ts`, `frontend/src/app/candidate/interview/consent/page.tsx`

## 5. Real Deepgram Nova-3 Verification
- Streamed 169,602 bytes of non-sensitive 16 kHz mono Linear16 PCM speech (`"Hello, my name is candidate one and I have two years of sales experience."`) to `wss://api.deepgram.com/v1/listen?model=nova-3&...`:
  - Received 4 interim updates (`"Hello. My"`, etc.) and 2 finalized segments:
    - `'Hello. My name is candidate one, and I have two years of sale'`
    - `'experience.'`
  - Clean `Finalize` + `CloseStream` termination (WebSocket code `1000`).

## 6. Automated Test & Build Results
- **Backend:** `lint:backend` (0 errors), `test:unit` (5/5 suites, 64/64 tests including `stt.spec.ts`), `test:auth` (7/7 suites, 113/113), `test:recordings` (4/4 suites, 53/53), `test:usage` (4/4 suites, 72/72), `build:backend` (passed).
- **VS Code `Problems` Check (`assessment.service.ts` & `interviews.service.ts`):** `tsc --noEmit -p tsconfig.json` and `eslint` both reported **0 errors** (restart VS Code TS server to clear stale IDE cache).
- **Frontend:** `typecheck:frontend` (passed), `lint:frontend` (passed), `vitest run` + `build:frontend` verified cleanly.
