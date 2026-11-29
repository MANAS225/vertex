import { create } from 'zustand';
import type { TranscriptLine, Meeting, MeetingNotes, AudioSource } from './types';

// ─── Recorder store ──────────────────────────────────────────────────

interface RecorderState {
  status: 'idle' | 'recording' | 'processing';
  source: AudioSource;
  elapsed: number; // seconds
  transcript: TranscriptLine[];
  partialLine: { speaker: string; text: string; ts: number } | null;
  highlights: number[];
  error: string | null;

  setSource: (s: AudioSource) => void;
  setStatus: (s: 'idle' | 'recording' | 'processing') => void;
  setElapsed: (n: number) => void;
  addFinalLine: (line: TranscriptLine) => void;
  setPartialLine: (p: { speaker: string; text: string; ts: number } | null) => void;
  addHighlight: (ts: number) => void;
  setError: (e: string | null) => void;
  reset: () => void;
}

export const useRecorderStore = create<RecorderState>((set) => ({
  status: 'idle',
  source: 'mic',
  elapsed: 0,
  transcript: [],
  partialLine: null,
  highlights: [],
  error: null,

  setSource: (source) => set({ source }),
  setStatus: (status) => set({ status }),
  setElapsed: (elapsed) => set({ elapsed }),
  addFinalLine: (line) =>
    set((s) => ({ transcript: [...s.transcript, line], partialLine: null })),
  setPartialLine: (partialLine) => set({ partialLine }),
  addHighlight: (ts) => set((s) => ({ highlights: [...s.highlights, ts] })),
  setError: (error) => set({ error }),
  reset: () =>
    set({
      status: 'idle',
      elapsed: 0,
      transcript: [],
      partialLine: null,
      highlights: [],
      error: null,
    }),
}));

// ─── Meetings store ──────────────────────────────────────────────────

interface MeetingsState {
  meetings: Meeting[];
  addMeeting: (m: Meeting) => void;
  removeMeeting: (id: string) => void;
}

export const useMeetingsStore = create<MeetingsState>((set) => ({
  meetings: [],
  addMeeting: (m) => set((s) => ({ meetings: [m, ...s.meetings] })),
  removeMeeting: (id) =>
    set((s) => ({ meetings: s.meetings.filter((m) => m.id !== id) })),
}));

// ─── Notes store ─────────────────────────────────────────────────────

interface NotesState {
  notesMap: Record<string, MeetingNotes>;
  setNotes: (id: string, notes: MeetingNotes) => void;
  toggleActionItem: (meetingId: string, itemId: string) => void;
}

export const useNotesStore = create<NotesState>((set) => ({
  notesMap: {},
  setNotes: (id, notes) =>
    set((s) => ({ notesMap: { ...s.notesMap, [id]: notes } })),
  toggleActionItem: (meetingId, itemId) =>
    set((s) => {
      const notes = s.notesMap[meetingId];
      if (!notes) return s;
      return {
        notesMap: {
          ...s.notesMap,
          [meetingId]: {
            ...notes,
            actionItems: notes.actionItems.map((ai) =>
              ai.id === itemId ? { ...ai, done: !ai.done } : ai
            ),
          },
        },
      };
    }),
}));
