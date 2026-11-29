'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import type { VisualQuality } from '@/hooks/use-visual-quality';

export interface LagSample {
  chunkSentAt: number;
  eventReceivedAt: number;
  renderedAt: number;
  delayMs: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Math.round(sorted[idx]);
}

interface LagDebugOverlayProps {
  samples: LagSample[];
  quality: VisualQuality;
}

export function LagDebugOverlay({ samples, quality }: LagDebugOverlayProps) {
  const enabled = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('debug') === '1',
    () => false
  );
  const [fps, setFps] = useState(60);

  useEffect(() => {
    if (!enabled) return;
    let frames = 0;
    let start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frames++;
      if (now - start >= 1000) {
        setFps(Math.round((frames * 1000) / (now - start)));
        frames = 0;
        start = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);

  if (!enabled) return null;

  const last50 = samples.slice(-50);
  const delays = last50.map((s) => s.delayMs).sort((a, b) => a - b);
  const p50 = percentile(delays, 50);
  const p95 = percentile(delays, 95);
  const latest = last50[last50.length - 1];

  return (
    <aside
      aria-label="Lag debug overlay"
      className="fixed bottom-4 right-4 z-50 w-72 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/95 backdrop-blur p-3.5 text-xs shadow-lg font-mono"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-semibold text-[var(--accent)]">DEBUG (?debug=1)</span>
        <span className="text-[var(--text-secondary)]">
          {fps} FPS · {quality}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div className="p-2 rounded bg-[var(--background)]">
          <div className="text-[var(--text-muted)]">p50 lag</div>
          <div className="text-sm font-semibold">{p50} ms</div>
        </div>
        <div className="p-2 rounded bg-[var(--background)]">
          <div className="text-[var(--text-muted)]">p95 lag</div>
          <div className={`text-sm font-semibold ${p95 > 2000 ? 'text-red-500' : 'text-[var(--accent)]'}`}>
            {p95} ms
          </div>
        </div>
      </div>
      {latest ? (
        <div className="space-y-0.5 text-[11px] text-[var(--text-secondary)]">
          <div>Chunk sent: {latest.chunkSentAt.toFixed(0)} ms</div>
          <div>Event recv: {latest.eventReceivedAt.toFixed(0)} ms</div>
          <div>Rendered: {latest.renderedAt.toFixed(0)} ms</div>
          <div>Samples: {last50.length}/50</div>
        </div>
      ) : (
        <div className="text-[11px] text-[var(--text-muted)]">Waiting for audio + transcript events...</div>
      )}
    </aside>
  );
}
