'use client';

import Link from 'next/link';
import { useMeetingsStore } from '@/lib/store';
import { Navbar } from '@/components/navbar';
import { Card, Badge, EmptyState, AnimateIn, Button } from '@/components/ui';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

const sourceLabels = { mic: 'Mic', tab: 'Tab', both: 'Mic + Tab' };

export default function MeetingsPage() {
  const meetings = useMeetingsStore((s) => s.meetings);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)]">
      <Navbar />
      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-8">
        <AnimateIn>
          <h1 className="text-2xl font-semibold mb-6" style={{ fontFamily: 'var(--font-dm-serif)' }}>
            Meetings
          </h1>

          {meetings.length === 0 ? (
            <EmptyState
              icon={
                <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              }
              title="No meetings yet"
              description="Start a recording to see your meetings here. Notes are stored locally in your browser."
              action={
                <Link href="/app">
                  <Button>Start recording</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {meetings.map((meeting, i) => (
                <AnimateIn key={meeting.id} delay={i * 0.05}>
                  <Link href={`/notes/${meeting.id}`}>
                    <Card hover className="p-5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-medium text-[var(--foreground)] truncate">
                          {meeting.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-1 text-sm text-[var(--text-secondary)]">
                          <span>{formatDate(meeting.date)}</span>
                          <span>·</span>
                          <span>{formatDuration(meeting.duration)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="accent">{sourceLabels[meeting.sourceType]}</Badge>
                        <svg className="w-4 h-4 text-[var(--text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </Card>
                  </Link>
                </AnimateIn>
              ))}
            </div>
          )}
        </AnimateIn>
      </main>
    </div>
  );
}
