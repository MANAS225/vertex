'use client';

import { Suspense, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotesStore } from '@/lib/store';
import { Navbar } from '@/components/navbar';
import { Button, Card, Badge, EmptyState, AnimateIn } from '@/components/ui';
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

export default function NotesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" aria-busy="true" />}>
      <NotesContent />
    </Suspense>
  );
}

function NotesContent() {
  const params = useParams();
  const router = useRouter();
  const meetingId = params.id as string;
  const notes = useNotesStore((s) => s.notesMap[meetingId]);
  const toggleItem = useNotesStore((s) => s.toggleActionItem);

  const [focusedLine, setFocusedLine] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript'>('summary');

  const handleShare = useCallback(() => {
    const token = btoa(meetingId).replace(/=/g, '');
    const url = `${window.location.origin}/s/${token}`;
    setShareUrl(url);
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [meetingId]);

  const handleExport = useCallback(() => {
    if (!notes) return;
    const text = [
      `# ${notes.title}`,
      `${formatDate(notes.date)} · ${formatDuration(notes.duration)}`,
      '',
      '## Summary',
      notes.summary,
      '',
      '## Decisions',
      ...notes.decisions.map((d, i) => `${i + 1}. ${d}`),
      '',
      '## Action Items',
      ...notes.actionItems.map(
        (ai) => `- [${ai.done ? 'x' : ' '}] ${ai.text} (${ai.owner}, due ${ai.due})`
      ),
      '',
      '## Transcript',
      ...notes.transcript.map(
        (l) => `[${Math.floor(l.ts / 60)}:${String(Math.floor(l.ts % 60)).padStart(2, '0')}] ${l.speaker}: ${l.text}`
      ),
    ].join('\n');

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [notes]);

  const handleLineClick = useCallback((line: TranscriptLine) => {
    setFocusedLine((prev) => (prev === line.id ? null : line.id));
  }, []);

  if (!notes) {
    return (
      <div className="flex flex-col min-h-screen bg-[var(--background)]">
        <Navbar />
        <main className="flex-1 flex items-center justify-center">
          <EmptyState
            title="Meeting not found"
            description="This meeting may have been deleted or the link is invalid."
            action={
              <Button variant="secondary" onClick={() => router.push('/meetings')}>
                Go to meetings
              </Button>
            }
          />
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)]">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-8">
        <AnimateIn>
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => router.push('/meetings')}
              className="text-sm text-[var(--text-secondary)] hover:text-[var(--foreground)] transition-colors mb-4 flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              All meetings
            </button>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-[var(--foreground)] mb-2" style={{ fontFamily: 'var(--font-dm-serif)' }}>
                  {notes.title}
                </h1>
                <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                  <span>{formatDate(notes.date)}</span>
                  <span>·</span>
                  <span>{formatDuration(notes.duration)}</span>
                  {notes.highlights.length > 0 && (
                    <>
                      <span>·</span>
                      <Badge variant="accent">{notes.highlights.length} highlight{notes.highlights.length !== 1 ? 's' : ''}</Badge>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={handleExport}>
                  {copied ? 'Copied!' : 'Copy as text'}
                </Button>
                <Button variant="secondary" size="sm" onClick={handleShare}>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                  {shareUrl ? 'Link copied!' : 'Share'}
                </Button>
              </div>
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

          <AnimatePresence mode="wait">
            {activeTab === 'summary' ? (
              <motion.div
                key="summary"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* Summary */}
                <Card className="p-6">
                  <h2 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Summary</h2>
                  <p className="text-[var(--foreground)] leading-relaxed">{notes.summary}</p>
                </Card>

                {/* Decisions */}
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

                {/* Action Items */}
                <Card className="p-6">
                  <h2 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Action items</h2>
                  <ul className="space-y-3">
                    {notes.actionItems.map((item) => (
                      <li key={item.id} className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleItem(meetingId, item.id)}
                          className="mt-0.5 w-4 h-4 rounded border-[var(--card-border)] text-[var(--accent)] accent-[var(--accent)] cursor-pointer"
                          aria-label={`Mark "${item.text}" as ${item.done ? 'incomplete' : 'complete'}`}
                        />
                        <div className="flex-1 min-w-0">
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
              </motion.div>
            ) : (
              <motion.div
                key="transcript"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Card className="overflow-hidden">
                  <TranscriptPanel
                    lines={notes.transcript}
                    highlights={notes.highlights}
                    onLineClick={handleLineClick}
                    focusedLineId={focusedLine}
                  />
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </AnimateIn>
      </main>
    </div>
  );
}
