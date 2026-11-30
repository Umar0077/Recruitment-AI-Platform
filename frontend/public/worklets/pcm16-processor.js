class Pcm16Processor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = new Int16Array(1600); // 100ms at 16 kHz
    this._offset = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input || input.length === 0) return true;

    const targetRate = 16000;
    const ratio = sampleRate / targetRate;
    const outLen = Math.max(1, Math.floor(input.length / ratio));

    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = input[idx] || 0;
      const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
      const clamped = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
      this._buffer[this._offset++] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);

      if (this._offset >= this._buffer.length) {
        const chunk = this._buffer.slice(0);
        this.port.postMessage(chunk.buffer, [chunk.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}

registerProcessor("pcm16-processor", Pcm16Processor);
