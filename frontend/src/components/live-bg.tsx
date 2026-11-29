'use client';

import { useEffect, useRef } from 'react';
import type { AudioLevelsSnapshot } from '@/lib/audio/levels-ref';
import type { VisualQuality } from '@/hooks/use-visual-quality';

interface LiveBackgroundProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  quality: VisualQuality;
  dim?: boolean;
  paused?: boolean;
}

export function LiveBackground({
  levelsRef,
  quality,
  dim = false,
  paused = false,
}: LiveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (quality === 'low' || quality === 'off' || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let smoothLevel = 0;

    const render = () => {
      const scale = quality === 'high' ? 0.5 : 0.35; // Lightweight low-res soft mesh
      const w = Math.max(240, Math.floor(window.innerWidth * scale));
      const h = Math.max(180, Math.floor(window.innerHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const snap = levelsRef.current;
      const voice = Math.max(snap.youLevel, snap.remoteLevel);
      smoothLevel += (voice - smoothLevel) * 0.06;
      t += 0.004 + smoothLevel * 0.012;

      ctx.clearRect(0, 0, w, h);

      const alphaBase = dim ? 0.07 : 0.14;
      const greenAlpha = alphaBase + snap.youLevel * (dim ? 0.05 : 0.1);
      const orangeAlpha = alphaBase * 0.8 + snap.remoteLevel * (dim ? 0.05 : 0.1);

      // Blob 1: Deep forest green (You)
      const x1 = w * (0.28 + Math.sin(t) * 0.12);
      const y1 = h * (0.26 + Math.cos(t * 0.8) * 0.1);
      const g1 = ctx.createRadialGradient(x1, y1, 0, x1, y1, w * 0.55);
      g1.addColorStop(0, `rgba(45, 90, 61, ${greenAlpha.toFixed(3)})`);
      g1.addColorStop(1, 'rgba(45, 90, 61, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      // Blob 2: Warm orange/amber (Remote)
      const x2 = w * (0.74 + Math.cos(t * 0.9) * 0.12);
      const y2 = h * (0.68 + Math.sin(t * 0.7) * 0.1);
      const g2 = ctx.createRadialGradient(x2, y2, 0, x2, y2, w * 0.52);
      g2.addColorStop(0, `rgba(224, 122, 71, ${orangeAlpha.toFixed(3)})`);
      g2.addColorStop(1, 'rgba(224, 122, 71, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [levelsRef, quality, dim, paused]);

  if (quality === 'off' || quality === 'low') {
    return (
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-10 pointer-events-none ${
          quality === 'low' ? 'animate-pulse [animation-duration:10s]' : ''
        }`}
        style={{
          background: dim
            ? 'radial-gradient(circle at 25% 20%, rgba(45,90,61,0.06), transparent 50%), radial-gradient(circle at 78% 75%, rgba(224,122,71,0.05), transparent 50%)'
            : 'radial-gradient(circle at 25% 20%, rgba(45,90,61,0.12), transparent 52%), radial-gradient(circle at 78% 75%, rgba(224,122,71,0.10), transparent 52%)',
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full -z-10 pointer-events-none"
    />
  );
}
