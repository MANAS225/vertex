import { MOCK_SCRIPT, MOCK_NOTES } from './script';
import type {
  TranscriptClient,
  TranscriptEvent,
  MeetingNotes,
  TranscriptLine,
} from '../types';

export class MockClient implements TranscriptClient {
  private listeners: ((event: TranscriptEvent) => void)[] = [];
  private timeouts: ReturnType<typeof setTimeout>[] = [];
  private startTime = 0;
  private lines: TranscriptLine[] = [];
  private meetingId = '';

  async connect(): Promise<void> {
    this.startTime = Date.now();
    this.meetingId = `meeting-${Date.now()}`;
    this.lines = [];
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  sendAudio(_chunk: Float32Array, _source: 'mic' | 'tab'): void {
    // Mock doesn't process real audio — script drives itself
  }

  onEvent(cb: (event: TranscriptEvent) => void): void {
    this.listeners.push(cb);
  }

  private emit(event: TranscriptEvent): void {
    for (const cb of this.listeners) cb(event);
  }

  startScript(): void {
    let cumulativeDelay = 0;

    for (const line of MOCK_SCRIPT) {
      cumulativeDelay += line.delayMs;
      const words = line.text.split(' ');
      const lineId = `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const lineTs = cumulativeDelay / 1000;

      // Send partial events word-by-word
      for (let i = 0; i < words.length; i++) {
        const partialDelay = cumulativeDelay + (i * line.delayMs) / (words.length + 1);
        const tid = setTimeout(() => {
          this.emit({
            type: 'partial',
            speaker: line.speaker,
            text: words.slice(0, i + 1).join(' '),
            ts: lineTs,
          });
        }, partialDelay);
        this.timeouts.push(tid);
      }

      // Send final event
      const finalDelay = cumulativeDelay + line.delayMs * 0.9;
      const tid = setTimeout(() => {
        const finalLine: TranscriptLine = {
          id: lineId,
          speaker: line.speaker,
          text: line.text,
          ts: lineTs,
          isFinal: true,
        };
        this.lines.push(finalLine);
        this.emit({
          type: 'final',
          id: lineId,
          speaker: line.speaker,
          text: line.text,
          ts: lineTs,
        });
      }, finalDelay);
      this.timeouts.push(tid);

      cumulativeDelay += line.delayMs;
    }
  }

  async stop(): Promise<void> {
    for (const tid of this.timeouts) clearTimeout(tid);
    this.timeouts = [];

    // Simulate processing delay
    await new Promise((resolve) => setTimeout(resolve, 2000));

    this.emit({ type: 'notes_ready', meetingId: this.meetingId });
  }

  async getNotes(meetingId: string): Promise<MeetingNotes> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 500));

    const totalDuration = this.lines.length > 0
      ? this.lines[this.lines.length - 1].ts + 2
      : 60;

    return {
      meetingId: meetingId || this.meetingId,
      title: MOCK_NOTES.title,
      date: new Date().toISOString(),
      duration: totalDuration,
      summary: MOCK_NOTES.summary,
      decisions: MOCK_NOTES.decisions,
      actionItems: MOCK_NOTES.actionItems,
      transcript: this.lines,
      highlights: [],
    };
  }
}
