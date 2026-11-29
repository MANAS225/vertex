'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

export type VisualQuality = 'high' | 'medium' | 'low' | 'off';

const LEVELS: VisualQuality[] = ['high', 'medium', 'low', 'off'];

const subscribeToMotionPreference = (onChange: () => void) => {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

const getMotionPreference = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const subscribeToVisibility = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
};
const getVisibility = () => document.hidden;

/**
 * Automatic quality controller:
 * - Forces 'off' when prefers-reduced-motion is enabled.
 * - Measures FPS in 2-second windows; if < 45 FPS, drops one quality level.
 * - Tracks document visibility so animations pause when tab is hidden.
 */
export function useVisualQuality(initial: VisualQuality = 'high') {
  const [requestedQuality, setRequestedQuality] = useState<VisualQuality>(initial);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    getMotionPreference,
    () => false
  );
  const isTabHidden = useSyncExternalStore(subscribeToVisibility, getVisibility, () => false);
  const quality = prefersReducedMotion ? 'off' : requestedQuality;

  useEffect(() => {
    if (quality === 'off' || isTabHidden) return;

    let frames = 0;
    let windowStart = performance.now();
    let rafId = 0;

    const probe = (now: number) => {
      frames += 1;
      const elapsed = now - windowStart;
      if (elapsed >= 2000) {
        const fps = (frames * 1000) / elapsed;
        if (fps < 45) {
          setRequestedQuality((prev) => {
            const idx = LEVELS.indexOf(prev);
            return idx >= 0 && idx < LEVELS.length - 1 ? LEVELS[idx + 1] : prev;
          });
        }
        frames = 0;
        windowStart = now;
      }
      rafId = requestAnimationFrame(probe);
    };

    rafId = requestAnimationFrame(probe);
    return () => cancelAnimationFrame(rafId);
  }, [quality, isTabHidden]);

  return { quality, setQuality: setRequestedQuality, isTabHidden };
}
