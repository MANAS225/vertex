export type AudioCaptureSource = 'mic' | 'tab';

interface AudioCaptureCallbacks {
  onChunk: (chunk: Float32Array, source: AudioCaptureSource) => void;
  onLevel: (level: number, source: AudioCaptureSource) => void;
  onError: (error: string) => void;
  onTabEnded?: () => void;
}

export class AudioCapture {
  private micStream: MediaStream | null = null;
  private tabStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private callbacks: AudioCaptureCallbacks;
  private animFrameId: number | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private tabAnalyser: AnalyserNode | null = null;

  constructor(callbacks: AudioCaptureCallbacks) {
    this.callbacks = callbacks;
  }

  async startMic(): Promise<void> {
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 48000,
        },
      });
    } catch (err) {
      const e = err as DOMException;
      if (e.name === 'NotAllowedError') {
        this.callbacks.onError('Microphone permission denied. Please allow access and try again.');
      } else if (e.name === 'NotFoundError') {
        this.callbacks.onError('No microphone found. Please connect a microphone.');
      } else {
        this.callbacks.onError(`Microphone error: ${e.message}`);
      }
      throw err;
    }

    await this.setupWorklet(this.micStream, 'mic');
  }

  async startTab(): Promise<void> {
    try {
      this.tabStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
    } catch (err) {
      const e = err as DOMException;
      if (e.name === 'NotAllowedError') {
        this.callbacks.onError('Screen sharing was cancelled.');
      } else {
        this.callbacks.onError(`Tab sharing error: ${e.message}`);
      }
      throw err;
    }

    // Check if audio track exists
    const audioTracks = this.tabStream.getAudioTracks();
    if (audioTracks.length === 0) {
      this.tabStream.getTracks().forEach((t) => t.stop());
      this.tabStream = null;
      this.callbacks.onError(
        "No audio track found. Make sure to tick 'Share tab audio' in the browser dialog."
      );
      throw new Error('No audio track in display media');
    }

    // Listen for tab close
    audioTracks[0].addEventListener('ended', () => {
      this.callbacks.onTabEnded?.();
    });

    // Stop the video track (we don't need it)
    this.tabStream.getVideoTracks().forEach((t) => t.stop());

    await this.setupWorklet(this.tabStream, 'tab');
  }

  private async setupWorklet(stream: MediaStream, source: AudioCaptureSource): Promise<void> {
    if (!this.audioCtx) {
      this.audioCtx = new AudioContext({ sampleRate: 48000 });
    }

    await this.audioCtx.audioWorklet.addModule('/audio-worklet.js');

    const sourceNode = this.audioCtx.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(this.audioCtx, 'audio-chunk-processor');

    workletNode.port.onmessage = (e) => {
      if (e.data.type === 'chunk') {
        this.callbacks.onChunk(e.data.data, source);
      }
    };

    // Analyser for levels
    const analyser = this.audioCtx.createAnalyser();
    analyser.fftSize = 256;
    sourceNode.connect(analyser);
    sourceNode.connect(workletNode);
    workletNode.connect(this.audioCtx.destination);

    if (source === 'mic') this.micAnalyser = analyser;
    else this.tabAnalyser = analyser;

    this.startLevelMonitoring();
  }

  private startLevelMonitoring(): void {
    if (this.animFrameId !== null) return;

    const dataArray = new Uint8Array(128);

    const tick = () => {
      if (this.micAnalyser) {
        this.micAnalyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255;
        this.callbacks.onLevel(avg, 'mic');
      }

      if (this.tabAnalyser) {
        this.tabAnalyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255;
        this.callbacks.onLevel(avg, 'tab');
      }

      this.animFrameId = requestAnimationFrame(tick);
    };

    tick();
  }

  stop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    this.micStream?.getTracks().forEach((t) => t.stop());
    this.tabStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.tabStream = null;
    this.micAnalyser = null;
    this.tabAnalyser = null;

    if (this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
