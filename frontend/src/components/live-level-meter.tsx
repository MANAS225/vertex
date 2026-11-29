'use client';

import { useEffect, useRef } from 'react';
import type { AudioLevelsSnapshot } from '@/lib/audio/levels-ref';

interface LiveLevelMeterProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  source: 'mic' | 'tab';
  label: string;
  paused?: boolean;
}

/** Paints the live level directly into the DOM so audio samples never enter React state. */
export function LiveLevelMeter({ levelsRef, source, label, paused = false }: LiveLevelMeterProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(true);

  useEffect(() => {
    const root = rootRef.current;
    const fill = fillRef.current;
    if (!root || !fill) return;

    let raf = 0;
    let smoothed = 0;
    let lastAriaUpdate = 0;
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const start = () => {
      if (!paused && !document.hidden && visibleRef.current && !raf) {
        raf = requestAnimationFrame(tick);
      }
    };
    const tick = (now: number) => {
      if (!document.hidden && visibleRef.current) {
        const snap = levelsRef.current;
        const raw = source === 'mic' ? snap.youLevel : snap.remoteLevel;
        smoothed += (raw - smoothed) * 0.24;
        const percent = Math.max(2, Math.min(100, smoothed * 100));
        fill.style.width = `${percent}%`;
        if (now - lastAriaUpdate > 150) {
          root.setAttribute('aria-valuenow', String(Math.round(smoothed * 100)));
          lastAriaUpdate = now;
        }
      }
      raf = 0;
      start();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting;
      if (visibleRef.current) start();
      else stop();
    }, { threshold: 0.01 });
    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else start();
    };
    observer.observe(root);
    document.addEventListener('visibilitychange', onVisibilityChange);

    start();
    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [levelsRef, source, paused]);

  return (
    <div
      ref={rootRef}
      className="flex items-center gap-3"
      role="meter"
      aria-label={label}
      aria-valuenow={0}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span className="text-xs text-[var(--text-secondary)] w-14 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-[var(--card-border)] rounded-full overflow-hidden">
        <div ref={fillRef} className="h-full bg-[var(--accent)] rounded-full" style={{ width: '2%' }} />
      </div>
    </div>
  );
}
