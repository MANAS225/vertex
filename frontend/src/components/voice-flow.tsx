'use client';

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { AudioLevelsSnapshot } from '@/lib/audio/levels-ref';
import type { VisualQuality } from '@/hooks/use-visual-quality';

const VoiceFlow3D = lazy(() => import('@/components/voice-flow-3d'));

interface VoiceFlowProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  quality: VisualQuality;
  variant?: 'hero' | 'recorder' | 'button';
  paused?: boolean;
  className?: string;
}

function VoiceFlow2D({
  levelsRef,
  variant,
  paused,
}: {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  variant: 'hero' | 'recorder' | 'button';
  paused: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || paused) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let smoothYou = 0.08;
    let smoothRemote = 0.06;
    let phase = 0;

    const draw = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const snap = levelsRef.current;
      const silenceMs = performance.now() - snap.lastSpokeAt;
      const silenceFactor = silenceMs > 3000 ? 0.35 : 1.0;

      smoothYou += ((0.08 + snap.youLevel * 0.8) * silenceFactor - smoothYou) * 0.1;
      smoothRemote += ((0.06 + snap.remoteLevel * 0.8) * silenceFactor - smoothRemote) * 0.1;
      phase += (0.025 + Math.max(smoothYou, smoothRemote) * 0.06) * silenceFactor;

      ctx.clearRect(0, 0, w, h);
      const midY = h / 2;
      const maxAmp = h * (variant === 'button' ? 0.36 : 0.34);

      const drawWave = (amp: number, freq: number, offset: number, stroke: string) => {
        ctx.beginPath();
        ctx.lineWidth = (variant === 'button' ? 1.8 : 2.5) * dpr;
        ctx.strokeStyle = stroke;
        const steps = variant === 'button' ? 24 : 60;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = t * w;
          const env = Math.sin(t * Math.PI);
          const y =
            midY +
            Math.sin(t * Math.PI * freq + phase + offset) * maxAmp * amp * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };

      ctx.globalCompositeOperation = 'source-over';
      drawWave(smoothYou, 3.0, 0, 'rgba(58, 122, 82, 0.85)');
      drawWave(smoothRemote, 2.6, 1.8, 'rgba(224, 122, 71, 0.8)');

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [levelsRef, variant, paused]);

  return <canvas ref={canvasRef} className="w-full h-full block" aria-hidden="true" />;
}

export function VoiceFlow({
  levelsRef,
  quality,
  variant = 'recorder',
  paused = false,
  className = '',
}: VoiceFlowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const active = !paused && inView;

  if (quality === 'off') {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className={`rounded-full bg-gradient-to-r from-[#3A7A52]/25 via-[#8BB09A]/25 to-[#E07A47]/25 ${className}`}
      />
    );
  }

  const use3D = variant !== 'button' && (quality === 'high' || quality === 'medium');

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`} aria-hidden="true">
      {use3D ? (
        <Suspense
          fallback={
            <div className="w-full h-full rounded-full bg-gradient-to-r from-[#3A7A52]/20 to-[#E07A47]/20" />
          }
        >
          <VoiceFlow3D levelsRef={levelsRef} quality={quality} active={active} />
        </Suspense>
      ) : (
        <VoiceFlow2D levelsRef={levelsRef} variant={variant} paused={!active} />
      )}
    </div>
  );
}
