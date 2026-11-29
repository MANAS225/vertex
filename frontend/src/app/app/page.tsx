'use client';

import { useRef, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useRecorderStore } from '@/lib/store';
import { useMeetingsStore, useNotesStore } from '@/lib/store';
import { AudioCapture } from '@/lib/audio/capture';
import { createTranscriptClient } from '@/lib/transport';
import { MockClient } from '@/lib/mock/client';
import { Navbar } from '@/components/navbar';
import { Button, Card, ErrorBanner, BrowserBanner, Badge } from '@/components/ui';
import { LiveLevelMeter } from '@/components/live-level-meter';
import { TranscriptPanel } from '@/components/transcript-panel';
import { VoiceFlow } from '@/components/voice-flow';
import { LiveBackground } from '@/components/live-bg';
import { LagDebugOverlay, type LagSample } from '@/components/lag-debug';
import { useAudioLevels } from '@/hooks/use-audio-levels';
import { useVisualQuality } from '@/hooks/use-visual-quality';
import { pushAudioLevel, resetAudioLevels } from '@/lib/audio/levels-ref';
import type { AudioSource, TranscriptClient } from '@/lib/types';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const SOURCE_OPTIONS: { value: AudioSource; label: string; desc: string }[] = [
  { value: 'mic', label: 'Microphone', desc: 'Your voice only' },
  { value: 'tab', label: 'Browser tab', desc: 'Tab audio only' },
  { value: 'both', label: 'Both', desc: 'Mic + tab audio' },
];

export default function RecorderPage() {
  const router = useRouter();
  const store = useRecorderStore();
  const addMeeting = useMeetingsStore((s) => s.addMeeting);
  const setNotes = useNotesStore((s) => s.setNotes);

  const captureRef = useRef<AudioCapture | null>(null);
  const clientRef = useRef<TranscriptClient | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const readyMeetingIdRef = useRef<string | null>(null);
  const lastChunkSentRef = useRef<number>(0);

  const [processingStep, setProcessingStep] = useState(0);
  const [showVoiceFlow, setShowVoiceFlow] = useState(true);
  const [lagSamples, setLagSamples] = useState<LagSample[]>([]);

  const { quality, isTabHidden } = useVisualQuality('high');
  const levelsRef = useAudioLevels({ paused: isTabHidden });

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      captureRef.current?.stop();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleStart = useCallback(async () => {
    store.reset();
    store.setStatus('recording');

    const client = createTranscriptClient();
    clientRef.current = client;

    // Listen for transcript events
    client.onEvent((event) => {
      const recvAt = performance.now();
      switch (event.type) {
        case 'partial':
          store.setPartialLine({
            speaker: event.speaker,
            text: event.text,
            ts: event.ts,
          });
          if (lastChunkSentRef.current > 0) {
            requestAnimationFrame(() => {
              const renderedAt = performance.now();
              setLagSamples((prev) => [
                ...prev.slice(-49),
                {
                  chunkSentAt: lastChunkSentRef.current,
                  eventReceivedAt: recvAt,
                  renderedAt,
                  delayMs: Math.max(0, renderedAt - lastChunkSentRef.current),
                },
              ]);
            });
          }
          break;
        case 'final':
          store.addFinalLine({
            id: event.id,
            speaker: event.speaker,
            text: event.text,
            ts: event.ts,
            isFinal: true,
          });
          if (lastChunkSentRef.current > 0) {
            requestAnimationFrame(() => {
              const renderedAt = performance.now();
              setLagSamples((prev) => [
                ...prev.slice(-49),
                {
                  chunkSentAt: lastChunkSentRef.current,
                  eventReceivedAt: recvAt,
                  renderedAt,
                  delayMs: Math.max(0, renderedAt - lastChunkSentRef.current),
                },
              ]);
            });
          }
          break;
        case 'notes_ready':
          readyMeetingIdRef.current = event.meetingId;
          break;
        case 'error':
          store.setError(event.message);
          break;
      }
    });

    try {
      await client.connect();

      // Start mock script if using MockClient
      if (client instanceof MockClient) {
        (client as MockClient).startScript();
      }

      // Start audio capture (real, even with mock)
      const capture = new AudioCapture({
        onChunk: (chunk, source) => {
          lastChunkSentRef.current = performance.now();
          client.sendAudio(chunk, source);
        },
        onLevel: (level, source) => {
          pushAudioLevel(source, level);
        },
        onError: (err) => store.setError(err),
        onTabEnded: () => {
          store.setError('Shared tab was closed. Recording continues with microphone only.');
        },
      });
      captureRef.current = capture;

      if (store.source === 'mic' || store.source === 'both') {
        await capture.startMic();
      }
      if (store.source === 'tab' || store.source === 'both') {
        await capture.startTab();
      }

      // Start timer
      startTimeRef.current = Date.now();
      timerRef.current = setInterval(() => {
        store.setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);
    } catch {
      store.setStatus('idle');
    }
  }, [store]);

  const handleStop = useCallback(async () => {
    // Stop audio capture
    captureRef.current?.stop();
    captureRef.current = null;
    resetAudioLevels();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    store.setStatus('processing');

    // Processing steps animation
    const steps = ['Finalizing transcript...', 'Generating summary...', 'Extracting action items...', 'Preparing notes...'];
    for (let i = 0; i < steps.length; i++) {
      setProcessingStep(i);
      await new Promise((r) => setTimeout(r, 800));
    }

    const client = clientRef.current;
    if (client) {
      await client.stop();

      // Get the meeting ID from notes_ready event or fallback
      const meetingId = readyMeetingIdRef.current || `meeting-${Date.now()}`;
      const notes = await client.getNotes(meetingId);

      // Add highlights from recorder
      notes.highlights = store.highlights;
      notes.transcript = store.transcript.length > 0 ? store.transcript : notes.transcript;

      // Store notes and meeting
      setNotes(meetingId, notes);
      addMeeting({
        id: meetingId,
        title: notes.title,
        date: notes.date,
        duration: store.elapsed,
        sourceType: store.source,
      });

      store.reset();
      router.push(`/notes/${meetingId}`);
    }
  }, [store, router, addMeeting, setNotes]);

  const handleHighlight = useCallback(() => {
    store.addHighlight(store.elapsed);
  }, [store]);

  const processingSteps = ['Finalizing transcript...', 'Generating summary...', 'Extracting action items...', 'Preparing notes...'];

  return (
    <div className="isolate flex flex-col min-h-screen relative">
      <LiveBackground levelsRef={levelsRef} quality={quality} dim paused={isTabHidden} />
      <BrowserBanner />
      <Navbar />

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8">
        <AnimatePresence mode="wait">
          {store.status === 'processing' ? (
            <motion.div
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center min-h-[60vh] gap-8"
            >
              <div className="relative w-16 h-16">
                <motion.div
                  className="absolute inset-0 rounded-full bg-[var(--accent)]"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.2, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <div className="absolute inset-2 rounded-full bg-[var(--accent)] flex items-center justify-center">
                  <svg className="w-6 h-6 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                </div>
              </div>
              <div className="space-y-3 w-full max-w-xs">
                {processingSteps.map((step, i) => (
                  <div key={step} className="flex items-center gap-3 text-sm">
                    {i < processingStep ? (
                      <svg className="w-5 h-5 text-[var(--accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    ) : i === processingStep ? (
                      <div className="w-5 h-5 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-[var(--card-border)]" />
                    )}
                    <span className={i <= processingStep ? 'text-[var(--foreground)]' : 'text-[var(--text-muted)]'}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="recorder"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {/* Source picker */}
              {store.status === 'idle' && (
                <div className="mb-8">
                  <h1 className="font-[var(--font-dm-serif)] text-2xl font-normal mb-6" style={{ fontFamily: 'var(--font-dm-serif)' }}>
                    New recording
                  </h1>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {SOURCE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => store.setSource(opt.value)}
                        className={`p-4 rounded-[var(--radius-md)] border-2 text-left transition-all cursor-pointer ${
                          store.source === opt.value
                            ? 'border-[var(--accent)] bg-[var(--accent-pale)]'
                            : 'border-[var(--card-border)] bg-[var(--card-bg)] hover:border-[var(--accent-muted)]'
                        }`}
                        aria-pressed={store.source === opt.value}
                      >
                        <div className="font-medium text-sm">{opt.label}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-1">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Error banner */}
              <AnimatePresence>
                {store.error && (
                  <div className="mb-4">
                    <ErrorBanner message={store.error} onDismiss={() => store.setError(null)} />
                  </div>
                )}
              </AnimatePresence>

              {/* Controls bar */}
              <Card className="p-6 mb-6">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Timer */}
                  <div className="text-3xl font-mono tracking-wider text-[var(--foreground)] tabular-nums">
                    {formatTime(store.elapsed)}
                  </div>

                  {/* Levels */}
                  {store.status === 'recording' && (
                    <div className="flex-1 w-full space-y-2">
                      {(store.source === 'mic' || store.source === 'both') && (
                        <LiveLevelMeter levelsRef={levelsRef} source="mic" label="You" paused={isTabHidden} />
                      )}
                      {(store.source === 'tab' || store.source === 'both') && (
                        <LiveLevelMeter levelsRef={levelsRef} source="tab" label="Remote" paused={isTabHidden} />
                      )}
                    </div>
                  )}

                  {/* Buttons */}
                  <div className="flex items-center gap-3">
                    {store.status === 'recording' && (
                      <Button variant="ghost" size="sm" onClick={handleHighlight} title="Highlight this moment">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                        </svg>
                        <span className="hidden sm:inline">Highlight</span>
                      </Button>
                    )}

                    {store.status === 'idle' ? (
                      <Button size="lg" onClick={handleStart}>
                        <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
                        Start recording
                      </Button>
                    ) : (
                      <Button variant="danger" size="md" onClick={handleStop}>
                        <VoiceFlow
                          levelsRef={levelsRef}
                          quality={quality}
                          variant="button"
                          paused={isTabHidden}
                          className="w-8 h-4"
                        />
                        Stop
                      </Button>
                    )}
                  </div>
                </div>

                {/* Highlights count */}
                {store.highlights.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[var(--card-border)]">
                    <Badge variant="accent">{store.highlights.length} highlight{store.highlights.length !== 1 ? 's' : ''}</Badge>
                  </div>
                )}
              </Card>

              {/* Collapsible VoiceFlow centered above transcript */}
              {store.status === 'recording' && (
                <Card className="mb-6 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--card-border)] flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#3A7A52]" /> You
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#E07A47]" /> Remote
                      </span>
                    </div>
                    <button
                      onClick={() => setShowVoiceFlow((v) => !v)}
                      className="text-xs text-[var(--text-secondary)] hover:text-[var(--foreground)] transition-colors"
                    >
                      {showVoiceFlow ? 'Collapse wave' : 'Show wave'}
                    </button>
                  </div>
                  {showVoiceFlow && (
                    <VoiceFlow
                      levelsRef={levelsRef}
                      quality={quality}
                      variant="recorder"
                      paused={isTabHidden}
                      className="w-full h-32"
                    />
                  )}
                </Card>
              )}

              {/* Transcript panel */}
              {store.status === 'recording' && (
                <Card className="overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--card-border)] flex items-center justify-between">
                    <h2 className="text-sm font-medium text-[var(--text-secondary)]">Live transcript</h2>
                    <Badge variant="accent">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse mr-1.5" />
                      Live
                    </Badge>
                  </div>
                  <TranscriptPanel
                    lines={store.transcript}
                    partialLine={store.partialLine}
                    highlights={store.highlights}
                    isLive
                  />
                </Card>
              )}

              {/* Idle state hint */}
              {store.status === 'idle' && store.transcript.length === 0 && (
                <div className="text-center py-16 text-[var(--text-secondary)]">
                  <p className="text-sm">Pick a source and hit record. Your transcript will appear here in real time.</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      <LagDebugOverlay samples={lagSamples} quality={quality} />
    </div>
  );
}
