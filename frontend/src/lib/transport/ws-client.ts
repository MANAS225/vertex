import type {
  TranscriptClient,
  TranscriptEvent,
  MeetingNotes,
} from '../types';

export class WebSocketClient implements TranscriptClient {
  private ws: WebSocket | null = null;
  private listeners: ((event: TranscriptEvent) => void)[] = [];
  private url: string;
  private meetingId: string;

  constructor(url?: string, meetingId?: string) {
    this.url = url || process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws/transcribe';
    this.meetingId = meetingId || `meeting-${Date.now()}`;
  }

  async connect(): Promise<void> {
    const sep = this.url.includes('?') ? '&' : '?';
    const wsUrl = `${this.url}${sep}meetingId=${encodeURIComponent(this.meetingId)}`;
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(wsUrl);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.ws?.send(JSON.stringify({ type: 'start', meetingId: this.meetingId }));
        resolve();
      };
      this.ws.onerror = (e) => reject(new Error(`WebSocket error: ${e}`));

      this.ws.onmessage = (msg) => {
        try {
          const event: TranscriptEvent = JSON.parse(msg.data as string);
          for (const cb of this.listeners) cb(event);
        } catch {
          // Binary message or malformed JSON — ignore
        }
      };

      this.ws.onclose = () => {
        this.ws = null;
      };
    });
  }

  sendAudio(chunk: Float32Array, source: 'mic' | 'tab'): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Send metadata header + PCM data
    const header = new TextEncoder().encode(
      JSON.stringify({ type: 'audio', source, sampleRate: 16000 }) + '\n'
    );
    const pcm = new Int16Array(chunk.length);
    for (let i = 0; i < chunk.length; i++) {
      const s = Math.max(-1, Math.min(1, chunk[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    const combined = new Uint8Array(header.byteLength + pcm.byteLength);
    combined.set(header, 0);
    combined.set(new Uint8Array(pcm.buffer), header.byteLength);
    this.ws.send(combined.buffer);
  }

  onEvent(cb: (event: TranscriptEvent) => void): void {
    this.listeners.push(cb);
  }

  async stop(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'stop' }));
      // Wait for notes_ready or close
      await new Promise<void>((resolve) => {
        const handler = (event: TranscriptEvent) => {
          if (event.type === 'notes_ready') {
            this.listeners = this.listeners.filter((l) => l !== handler);
            resolve();
          }
        };
        this.listeners.push(handler);
        // Timeout after 30s
        setTimeout(resolve, 30000);
      });
      this.ws.close();
    }
    this.ws = null;
  }

  async getNotes(meetingId: string): Promise<MeetingNotes> {
    const id = meetingId || this.meetingId;
    const baseUrl = this.url.replace(/^ws/, 'http').replace(/\/ws(\/transcribe)?$/, '');
    const res = await fetch(`${baseUrl}/meetings/${id}`);
    if (!res.ok) throw new Error(`Failed to fetch notes: ${res.statusText}`);
    return res.json();
  }
}
