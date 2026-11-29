export interface AudioLevelsSnapshot {
  youLevel: number;
  remoteLevel: number;
  frequencies: Float32Array;
  lastSpokeAt: number;
}

const BIN_COUNT = 32;

// Module-level mutable snapshot so 60 FPS render loops never trigger React re-renders.
export const audioLevelsRef: { current: AudioLevelsSnapshot } = {
  current: {
    youLevel: 0,
    remoteLevel: 0,
    frequencies: new Float32Array(BIN_COUNT),
    lastSpokeAt: 0,
  },
};

export function pushAudioLevel(source: 'mic' | 'tab', rawLevel: number): void {
  const clamped = Math.max(0, Math.min(1, rawLevel));
  const snap = audioLevelsRef.current;

  if (source === 'mic') {
    snap.youLevel = snap.youLevel * 0.72 + clamped * 0.28;
  } else {
    snap.remoteLevel = snap.remoteLevel * 0.72 + clamped * 0.28;
  }

  if (clamped > 0.04) {
    snap.lastSpokeAt = performance.now();
  }

  // Synthesize smooth frequency bins from live dual levels without extra AnalyserNode allocation
  const combined = Math.max(snap.youLevel, snap.remoteLevel);
  const now = performance.now() * 0.004;
  for (let i = 0; i < snap.frequencies.length; i++) {
    const t = i / snap.frequencies.length;
    const envelope = Math.sin(t * Math.PI);
    const wave = 0.5 + 0.5 * Math.sin(now + i * 0.55);
    snap.frequencies[i] = Math.min(1, combined * envelope * (0.4 + 0.6 * wave));
  }
}

export function resetAudioLevels(): void {
  const snap = audioLevelsRef.current;
  snap.youLevel = 0;
  snap.remoteLevel = 0;
  snap.frequencies.fill(0);
  snap.lastSpokeAt = 0;
}
