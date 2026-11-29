'use client';

import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioLevelsSnapshot } from '@/lib/audio/levels-ref';
import type { VisualQuality } from '@/hooks/use-visual-quality';

interface RibbonMeshProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  color: string;
  phaseOffset: number;
  zOffset: number;
  isYou: boolean;
  segments: number;
}

function RibbonMesh({
  levelsRef,
  color,
  phaseOffset,
  zOffset,
  isYou,
  segments,
}: RibbonMeshProps) {
  const geomRef = useRef<THREE.PlaneGeometry>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const smoothAmp = useRef(0.08);
  const smoothSpeed = useRef(1.0);

  useFrame((state) => {
    const geom = geomRef.current;
    if (!geom) return;

    const snap = levelsRef.current;
    const raw = isYou ? snap.youLevel : snap.remoteLevel;
    const silenceMs = performance.now() - snap.lastSpokeAt;
    const silenceFactor = silenceMs > 3000 ? 0.35 : 1.0;

    const targetAmp = (0.08 + raw * 0.75) * silenceFactor;
    const targetSpeed = (1.0 + raw * 2.4) * silenceFactor;
    smoothAmp.current += (targetAmp - smoothAmp.current) * 0.08;
    smoothSpeed.current += (targetSpeed - smoothSpeed.current) * 0.06;

    const t = state.clock.elapsedTime * smoothSpeed.current + phaseOffset;
    const pos = geom.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const norm = (x + 3.2) / 6.4;
      const env = Math.sin(norm * Math.PI);
      const row = i <= segments ? 1 : -1;
      const wave =
        Math.sin(x * 1.8 + t) * 0.6 +
        Math.sin(x * 3.1 - t * 1.3) * 0.28 +
        Math.cos(x * 0.9 + t * 0.7) * 0.12;
      const y = wave * smoothAmp.current * env + row * (0.09 + raw * 0.08 * env);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    if (matRef.current) {
      matRef.current.opacity = 0.55 + Math.min(0.35, raw * 0.5);
    }
  });

  const planeArgs = useMemo<[number, number, number, number]>(
    () => [6.4, 0.22, segments, 1],
    [segments]
  );

  return (
    <mesh position={[0, 0, zOffset]}>
      <planeGeometry ref={geomRef} args={planeArgs} />
      <meshBasicMaterial
        ref={matRef}
        color={color}
        transparent
        opacity={0.65}
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.NormalBlending}
      />
    </mesh>
  );
}

interface VoiceFlow3DProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  quality: VisualQuality;
  active: boolean;
}

export default function VoiceFlow3D({ levelsRef, quality, active }: VoiceFlow3DProps) {
  const segments = quality === 'high' ? 64 : 36;

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 3.2], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      style={{ background: 'transparent' }}
    >
      <RibbonMesh
        levelsRef={levelsRef}
        color="#3A7A52"
        phaseOffset={0}
        zOffset={0.02}
        isYou
        segments={segments}
      />
      <RibbonMesh
        levelsRef={levelsRef}
        color="#E07A47"
        phaseOffset={1.9}
        zOffset={-0.02}
        isYou={false}
        segments={segments}
      />
    </Canvas>
  );
}
