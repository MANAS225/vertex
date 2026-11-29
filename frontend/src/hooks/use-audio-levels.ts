'use client';

import { useEffect, useRef } from 'react';
import { audioLevelsRef, type AudioLevelsSnapshot } from '@/lib/audio/levels-ref';

export interface UseAudioLevelsOptions {
  /** When true, drives smooth synthetic dual-speaker levels for landing demo. */
  demoMode?: boolean;
  /** Pause synthetic updates when tab is hidden or off-screen. */
  paused?: boolean;
}

/**
 * Returns a mutable ref to live audio levels (youLevel, remoteLevel, frequencies)
 * without storing high-frequency values in React state.
 */
export function useAudioLevels(options: UseAudioLevelsOptions = {}) {
  const { demoMode = false, paused = false } = options;
  const demoRef = useRef<AudioLevelsSnapshot>({
    youLevel: 0,
    remoteLevel: 0,
    frequencies: new Float32Array(32),
    lastSpokeAt: 0,
  });

  useEffect(() => {
    if (!demoMode || paused) return;

    let rafId = 0;
    const tick = () => {
      const t = performance.now() * 0.001;
      const snap = demoRef.current;

      // Alternate calm speaking phrases between You (green) and Remote (warm orange)
      const youRaw = Math.max(0, Math.sin(t * 1.1) * 0.45 + Math.sin(t * 3.7) * 0.15);
      const remoteRaw = Math.max(0, Math.sin(t * 0.85 + 2.4) * 0.42 + Math.cos(t * 2.9) * 0.14);

      snap.youLevel = snap.youLevel * 0.85 + youRaw * 0.15;
      snap.remoteLevel = snap.remoteLevel * 0.85 + remoteRaw * 0.15;
      if (snap.youLevel > 0.06 || snap.remoteLevel > 0.06) {
        snap.lastSpokeAt = performance.now();
      }

      for (let i = 0; i < snap.frequencies.length; i++) {
        const norm = i / snap.frequencies.length;
        const env = Math.sin(norm * Math.PI);
        snap.frequencies[i] =
          (snap.youLevel * 0.6 + snap.remoteLevel * 0.6) *
          env *
          (0.5 + 0.5 * Math.sin(t * 4.0 + i * 0.5));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [demoMode, paused]);

  return demoMode ? demoRef : audioLevelsRef;
}
