'use client';

import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { MeshDistortMaterial, Float } from '@react-three/drei';
import * as THREE from 'three';

interface OrbProps {
  micLevel?: number;
}

function Orb({ micLevel = 0 }: OrbProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial & { distort: number }>(null);

  // Smooth the mic level to avoid jarring jumps
  const smoothLevel = useRef(0);

  useFrame((state) => {
    if (!meshRef.current) return;

    // Smooth interpolation
    smoothLevel.current += (micLevel - smoothLevel.current) * 0.1;
    const level = smoothLevel.current;

    // Gentle rotation
    meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.1;
    meshRef.current.rotation.y = state.clock.elapsedTime * 0.15;

    // Scale reacts to mic level
    const baseScale = 1.6;
    const reactiveScale = baseScale + level * 0.4;
    meshRef.current.scale.setScalar(reactiveScale);

    // Distortion reacts to mic level
    if (materialRef.current) {
      materialRef.current.distort = 0.3 + level * 0.5;
    }
  });

  const color = useMemo(() => new THREE.Color('#2D5A3D'), []);
  const emissive = useMemo(() => new THREE.Color('#1a3a24'), []);

  return (
    <Float speed={1.5} rotationIntensity={0.4} floatIntensity={0.6}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 64, 64]} />
        <MeshDistortMaterial
          ref={materialRef as never}
          color={color}
          emissive={emissive}
          emissiveIntensity={0.15}
          roughness={0.6}
          metalness={0.3}
          distort={0.3}
          speed={2}
          transparent
          opacity={0.85}
        />
      </mesh>
    </Float>
  );
}

interface HeroOrbProps {
  micLevel?: number;
  className?: string;
}

export default function HeroOrb({ micLevel = 0, className = '' }: HeroOrbProps) {
  return (
    <div className={`${className}`} aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 4], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 5, 5]} intensity={0.8} />
        <pointLight position={[-3, -3, 2]} intensity={0.4} color="#5AAF7B" />
        <Orb micLevel={micLevel} />
      </Canvas>
    </div>
  );
}
