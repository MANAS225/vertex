// ─── Core domain types ───────────────────────────────────────────────

export type AudioSource = 'mic' | 'tab' | 'both';

export interface TranscriptLine {
  id: string;
  speaker: string;
  text: string;
  ts: number; // seconds from start
  isFinal: boolean;
  isHighlighted?: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  date: string; // ISO
  duration: number; // seconds
  sourceType: AudioSource;
}

export interface ActionItem {
  id: string;
  text: string;
  owner: string;
  due: string; // ISO date
  done: boolean;
}

export interface MeetingNotes {
  meetingId: string;
  title: string;
  date: string;
  duration: number;
  summary: string;
  decisions: string[];
  actionItems: ActionItem[];
  transcript: TranscriptLine[];
  highlights: number[]; // timestamps
}

// ─── Transport layer ─────────────────────────────────────────────────

export type TranscriptEventType = 'partial' | 'final' | 'notes_ready' | 'error';

export interface PartialEvent {
  type: 'partial';
  speaker: string;
  text: string;
  ts: number;
}

export interface FinalEvent {
  type: 'final';
  id: string;
  speaker: string;
  text: string;
  ts: number;
}

export interface NotesReadyEvent {
  type: 'notes_ready';
  meetingId: string;
}

export interface ErrorEvent {
  type: 'error';
  code: string;
  message: string;
}

export type TranscriptEvent = PartialEvent | FinalEvent | NotesReadyEvent | ErrorEvent;

export interface TranscriptClient {
  connect(): Promise<void>;
  sendAudio(chunk: Float32Array, source: 'mic' | 'tab'): void;
  stop(): Promise<void>;
  onEvent(cb: (event: TranscriptEvent) => void): void;
  getNotes(meetingId: string): Promise<MeetingNotes>;
}
