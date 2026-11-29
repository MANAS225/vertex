'use client';

import { useParams } from 'next/navigation';
import { Suspense, useState, useCallback } from 'react';
import { useNotesStore } from '@/lib/store';
import { Card, Badge, EmptyState } from '@/components/ui';
import { TranscriptPanel } from '@/components/transcript-panel';
import type { TranscriptLine } from '@/lib/types';

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function SharedNotesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" aria-busy="true" />}>
      <SharedNotesContent />
    </Suspense>
  );
}

function SharedNotesContent() {
  const params = useParams();
  const token = params.token as string;

  // Decode meetingId from token
  let meetingId: string;
  try {
    meetingId = atob(token + '=='.slice(0, (4 - (token.length % 4)) % 4));
  } catch {
    meetingId = '';
  }

  const notes = useNotesStore((s) => s.notesMap[meetingId]);
  const [focusedLine, setFocusedLine] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript'>('summary');

  const handleLineClick = useCallback((line: TranscriptLine) => {
    setFocusedLine((prev) => (prev === line.id ? null : line.id));
  }, []);

  if (!notes) {
    return (
      <div className="flex flex-col min-h-screen bg-[var(--background)]">
        <nav className="border-b border-[var(--card-border)] bg-[var(--background)]">
          <div className="max-w-4xl mx-auto px-6 h-14 flex items-center">
            <span className="flex items-center gap-2 font-semibold text-[var(--foreground)]">
              <span className="text-[var(--accent)] text-xl" aria-hidden="true">◉</span>
              Vertex
            </span>
          </div>
        </nav>
        <main className="flex-1 flex items-center justify-center">
          <EmptyState
            title="Notes not found"
            description="This shared link may have expired or the notes no longer exist."
          />
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)]">
      {/* Minimal nav */}
      <nav className="border-b border-[var(--card-border)] bg-[var(--background)]">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold text-[var(--foreground)]">
            <span className="text-[var(--accent)] text-xl" aria-hidden="true">◉</span>
            Vertex
          </span>
          <Badge>Shared view</Badge>
        </div>
      </nav>

      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-[var(--foreground)] mb-2" style={{ fontFamily: 'var(--font-dm-serif)' }}>
            {notes.title}
          </h1>
          <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
            <span>{formatDate(notes.date)}</span>
            <span>·</span>
            <span>{formatDuration(notes.duration)}</span>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1 mb-6 bg-[var(--card-border)] p-1 rounded-full w-fit">
          {(['summary', 'transcript'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all capitalize ${
                activeTab === tab
                  ? 'bg-[var(--card-bg)] text-[var(--foreground)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--foreground)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'summary' ? (
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Summary</h2>
              <p className="text-[var(--foreground)] leading-relaxed">{notes.summary}</p>
            </Card>

            <Card className="p-6">
              <h2 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Decisions</h2>
              <ul className="space-y-2">
                {notes.decisions.map((d, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-[var(--accent-pale)] text-[var(--accent)] text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="text-sm text-[var(--foreground)]">{d}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-6">
              <h2 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Action items</h2>
              <ul className="space-y-3">
                {notes.actionItems.map((item) => (
                  <li key={item.id} className="flex items-start gap-3">
                    <div className={`w-4 h-4 rounded border mt-0.5 flex items-center justify-center ${
                      item.done ? 'bg-[var(--accent)] border-[var(--accent)]' : 'border-[var(--card-border)]'
                    }`}>
                      {item.done && (
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1">
                      <span className={`text-sm ${item.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--foreground)]'}`}>
                        {item.text}
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge>{item.owner}</Badge>
                        <span className="text-xs text-[var(--text-muted)]">Due {item.due}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        ) : (
          <Card className="overflow-hidden">
            <TranscriptPanel
              lines={notes.transcript}
              highlights={notes.highlights}
              onLineClick={handleLineClick}
              focusedLineId={focusedLine}
            />
          </Card>
        )}
      </main>
    </div>
  );
}
