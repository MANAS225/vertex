'use client';

import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';
import type { AudioLevelsSnapshot } from '@/lib/audio/levels-ref';
import type { VisualQuality } from '@/hooks/use-visual-quality';

interface SceneProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  scrollRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  quality: VisualQuality;
}

function bandWeight(progress: number, center: number, width: number): number {
  const d = Math.abs(progress - center) / width;
  return Math.max(0, 1 - d * d);
}

function ScrollRig({ levelsRef, scrollRef, mouseRef, quality }: SceneProps) {
  const heroRef = useRef<THREE.Group>(null);
  const recordRef = useRef<THREE.Group>(null);
  const transcriptRef = useRef<THREE.Group>(null);
  const notesRef = useRef<THREE.Group>(null);

  const ringsRef = useRef<THREE.InstancedMesh>(null);
  const cardsRef = useRef<THREE.InstancedMesh>(null);
  const checksRef = useRef<THREE.InstancedMesh>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orbMatRef = useRef<any>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const smoothScroll = useRef(0);
  const smoothLevel = useRef(0);

  const sphereDetail = quality === 'high' ? 48 : 28;
  const ringCount = 6;
  const cardCount = 10;
  const checkCount = 3;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    smoothScroll.current += (scrollRef.current - smoothScroll.current) * 0.08;
    const p = smoothScroll.current;

    const snap = levelsRef.current;
    const voice = Math.max(snap.youLevel, snap.remoteLevel);
    smoothLevel.current += (voice - smoothLevel.current) * 0.1;
    const lv = smoothLevel.current;

    // Gentle camera parallax from mouse
    state.camera.position.x += (mouseRef.current.x * 0.35 - state.camera.position.x) * 0.05;
    state.camera.position.y += (mouseRef.current.y * 0.25 - state.camera.position.y) * 0.05;
    state.camera.lookAt(0, 0, 0);

    // 1) Hero floating glass orb
    const wHero = bandWeight(p, 0.08, 0.28);
    if (heroRef.current) {
      heroRef.current.visible = wHero > 0.01;
      heroRef.current.scale.setScalar((0.85 + lv * 0.32) * Math.max(0.001, wHero));
      heroRef.current.position.set(1.15, (0.08 - p) * 2.0, 0);
      heroRef.current.rotation.y = t * 0.18;
    }
    if (orbMatRef.current) {
      orbMatRef.current.distort = 0.22 + lv * 0.42;
    }

    // 2) Record stage: mic + browser tab + instanced sound rings
    const wRecord = bandWeight(p, 0.38, 0.25);
    if (recordRef.current) {
      recordRef.current.visible = wRecord > 0.01;
      recordRef.current.scale.setScalar(Math.max(0.001, wRecord));
      recordRef.current.position.set(-0.9, (0.38 - p) * 2.5, 0);
      recordRef.current.rotation.y = Math.sin(t * 0.5) * 0.12;
    }
    if (ringsRef.current && wRecord > 0.01) {
      for (let i = 0; i < ringCount; i++) {
        const cycle = (t * 0.55 + i / ringCount) % 1;
        const s = 0.4 + cycle * (1.4 + lv * 0.6);
        dummy.position.set(0, 0, -0.2 - cycle * 0.4);
        dummy.scale.setScalar(s);
        dummy.rotation.set(0, 0, t * 0.1);
        dummy.updateMatrix();
        ringsRef.current.setMatrixAt(i, dummy.matrix);
      }
      ringsRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3) Live transcript stage: instanced streaming cards
    const wTrans = bandWeight(p, 0.64, 0.24);
    if (transcriptRef.current) {
      transcriptRef.current.visible = wTrans > 0.01;
      transcriptRef.current.scale.setScalar(Math.max(0.001, wTrans));
      transcriptRef.current.position.set(0.95, (0.64 - p) * 2.5, 0);
    }
    if (cardsRef.current && wTrans > 0.01) {
      for (let i = 0; i < cardCount; i++) {
        const flow = ((t * 0.22 + i / cardCount) % 1) * 2.2 - 1.1;
        const xOff = i % 2 === 0 ? -0.25 : 0.25;
        dummy.position.set(xOff, flow, -i * 0.05);
        dummy.rotation.set(0, Math.sin(t * 0.4 + i) * 0.06, 0);
        dummy.scale.set(1.0, 0.22, 0.05);
        dummy.updateMatrix();
        cardsRef.current.setMatrixAt(i, dummy.matrix);
      }
      cardsRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4) Notes stage: merged clean sheet + animated action checkmarks
    const wNotes = bandWeight(p, 0.9, 0.26);
    if (notesRef.current) {
      notesRef.current.visible = wNotes > 0.01;
      notesRef.current.scale.setScalar(Math.max(0.001, wNotes));
      notesRef.current.position.set(0, (0.9 - p) * 2.0, 0);
      notesRef.current.rotation.y = Math.sin(t * 0.4) * 0.08;
    }
    if (checksRef.current && wNotes > 0.01) {
      for (let i = 0; i < checkCount; i++) {
        const pop = 0.75 + 0.25 * Math.sin(t * 2.2 - i * 0.8);
        dummy.position.set(-0.52, 0.25 - i * 0.34, 0.08);
        dummy.scale.setScalar(pop);
        dummy.rotation.set(0, 0, Math.PI * 0.25);
        dummy.updateMatrix();
        checksRef.current.setMatrixAt(i, dummy.matrix);
      }
      checksRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 5, 4]} intensity={0.9} />
      <pointLight position={[-3, -2, 3]} intensity={0.45} color="#E07A47" />

      {/* Stage 0: Hero Glass Orb */}
      <group ref={heroRef}>
        <Float speed={1.4} rotationIntensity={0.3} floatIntensity={0.45}>
          <mesh>
            <sphereGeometry args={[1, sphereDetail, sphereDetail]} />
            <MeshDistortMaterial
              ref={orbMatRef}
              color="#3A7A52"
              emissive="#1e402a"
              emissiveIntensity={0.18}
              roughness={0.25}
              metalness={0.15}
              distort={0.25}
              speed={2}
              transparent
              opacity={0.78}
            />
          </mesh>
        </Float>
      </group>

      {/* Stage 1: Stylized Mic + Browser Tab + Instanced Sound Rings */}
      <group ref={recordRef} visible={false}>
        <mesh position={[-0.35, 0.1, 0.1]}>
          <capsuleGeometry args={[0.18, 0.42, 12, 20]} />
          <meshStandardMaterial color="#2D5A3D" roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0.35, -0.05, 0]}>
          <boxGeometry args={[0.95, 0.65, 0.06]} />
          <meshStandardMaterial color="#E07A47" roughness={0.3} transparent opacity={0.82} />
        </mesh>
        <instancedMesh ref={ringsRef} args={[undefined, undefined, ringCount]}>
          <torusGeometry args={[0.75, 0.018, 8, 36]} />
          <meshBasicMaterial color="#5AAF7B" transparent opacity={0.45} />
        </instancedMesh>
      </group>

      {/* Stage 2: Streaming Transcript Cards (instanced) */}
      <group ref={transcriptRef} visible={false}>
        <instancedMesh ref={cardsRef} args={[undefined, undefined, cardCount]}>
          <boxGeometry args={[1.35, 1, 1]} />
          <meshStandardMaterial color="#3A7A52" roughness={0.35} transparent opacity={0.75} />
        </instancedMesh>
      </group>

      {/* Stage 3: Clean Notes Sheet + Animated Checkmarks */}
      <group ref={notesRef} visible={false}>
        <mesh>
          <boxGeometry args={[1.5, 1.8, 0.08]} />
          <meshStandardMaterial color="#FAF7F2" roughness={0.4} metalness={0.05} />
        </mesh>
        <instancedMesh ref={checksRef} args={[undefined, undefined, checkCount]}>
          <boxGeometry args={[0.14, 0.14, 0.06]} />
          <meshStandardMaterial color="#2D5A3D" roughness={0.25} />
        </instancedMesh>
      </group>
    </>
  );
}

interface LandingSceneProps {
  levelsRef: React.MutableRefObject<AudioLevelsSnapshot>;
  scrollRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  quality: VisualQuality;
  active: boolean;
}

export default function LandingScene({
  levelsRef,
  scrollRef,
  mouseRef,
  quality,
  active,
}: LandingSceneProps) {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={active ? 'always' : 'never'}
        camera={{ position: [0, 0, 5.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        style={{ background: 'transparent' }}
      >
        <fog attach="fog" args={['#FAF7F2', 6, 15]} />
        <ScrollRig
          levelsRef={levelsRef}
          scrollRef={scrollRef}
          mouseRef={mouseRef}
          quality={quality}
        />
      </Canvas>
    </div>
  );
}
