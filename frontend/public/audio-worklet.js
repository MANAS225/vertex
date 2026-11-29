// AudioWorklet processor: captures mic/tab audio, resamples to 16 kHz mono,
// and sends Float32Array chunks every ~200ms to the main thread.

class AudioChunkProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._sampleCount = 0;
    // 16 kHz * 0.2s = 3200 samples per chunk
    this._chunkSize = 3200;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0]; // mono (first channel)

    // Simple downsampling from whatever sampleRate to 16 kHz
    const ratio = sampleRate / 16000;

    for (let i = 0; i < channelData.length; i++) {
      if (this._sampleCount % Math.round(ratio) === 0) {
        this._buffer.push(channelData[i]);
      }
      this._sampleCount++;
    }

    if (this._buffer.length >= this._chunkSize) {
      const chunk = new Float32Array(this._buffer.splice(0, this._chunkSize));
      this.port.postMessage({ type: 'chunk', data: chunk }, [chunk.buffer]);
    }

    return true;
  }
}

registerProcessor('audio-chunk-processor', AudioChunkProcessor);
