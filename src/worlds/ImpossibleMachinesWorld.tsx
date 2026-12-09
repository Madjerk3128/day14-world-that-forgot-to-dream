import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { DreamFragment } from '../components/three/DreamFragment';
import { GearMesh } from '../components/three/GearMesh';
import { getBrushedMetalTextures, getGlowSpriteTexture } from '../utils/proceduralTextures';
import { universeAudio } from '../audio/UniverseAudioEngine';
import { WorldActionCue } from '../types/universe';

interface ImpossibleMachinesWorldProps {
  restored: boolean;
  onMessage: (msg: string | null) => void;
  onRestore: () => void;
  onEnterNextWorld: () => void;
  onActionCue?: (cue: WorldActionCue | null) => void;
}

export const ImpossibleMachinesWorld: React.FC<ImpossibleMachinesWorldProps> = ({
  restored,
  onMessage,
  onRestore,
  onEnterNextWorld,
  onActionCue
}) => {
  const [ringStep, setRingStep] = useState(restored ? 0 : 2); // 0 means aligned (modulo 4)
  const [leftConnected, setLeftConnected] = useState(restored);
  const [rightConnected, setRightConnected] = useState(restored);
  const [awakened, setAwakened] = useState(restored);

  const ringAligned = ringStep % 4 === 0;
  const readyForCore = ringAligned && leftConnected && rightConnected;

  const metalTex = useMemo(() => getBrushedMetalTextures(), []);
  const glowTex = useMemo(() => getGlowSpriteTexture(), []);

  const outerRingRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const gearRefs = useRef<(THREE.Group | null)[]>([]);
  const towerRefs = useRef<(THREE.Group | null)[]>([]);
  const planetRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shockwaveRef = useRef<THREE.Mesh>(null);

  const awakeBlend = useRef(restored ? 1 : 0);
  const waveProgress = useRef(restored ? 1 : 0);
  const ringAngleCurrent = useRef(restored ? 0 : (2 * Math.PI) / 4);

  const rotateRing = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (awakened) return;
    universeAudio.playClockTick(true);
    setRingStep((prev) => prev + 1);
  };

  const toggleLeftConduit = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (awakened || leftConnected) return;
    universeAudio.playGlassChime(523.25, 0.12, 1.5);
    setLeftConnected(true);
  };

  const toggleRightConduit = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (awakened || rightConnected) return;
    universeAudio.playGlassChime(587.33, 0.12, 1.5);
    setRightConnected(true);
  };

  const igniteHeart = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (awakened) return;
    if (!readyForCore) {
      // Gently guide if user taps core before finishing alignment
      universeAudio.playClockTick(false);
      return;
    }
    setAwakened(true);
    onMessage('Your dreams are worth every little effort.');
    onRestore();
  };

  useEffect(() => {
    if (!onActionCue) return;
    if (awakened) {
      onActionCue(null);
    } else if (!ringAligned) {
      onActionCue({ label: 'Rotate Astrolabe Ring', trigger: () => rotateRing() });
    } else if (!leftConnected) {
      onActionCue({ label: 'Connect Left Conduit', trigger: () => toggleLeftConduit() });
    } else if (!rightConnected) {
      onActionCue({ label: 'Connect Right Conduit', trigger: () => toggleRightConduit() });
    } else {
      onActionCue({ label: 'Ignite Heart of Imagination', trigger: () => igniteHeart() });
    }
    return () => onActionCue(null);
  }, [awakened, ringAligned, leftConnected, rightConnected, onActionCue]);

  useEffect(() => {
    if (readyForCore && !awakened) {
      universeAudio.playGlassChime(783.99, 0.14, 2.0);
    }
  }, [readyForCore, awakened]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (awakened) {
      awakeBlend.current = THREE.MathUtils.lerp(awakeBlend.current, 1, dt * 1.1);
      waveProgress.current = Math.min(1, waveProgress.current + dt * 0.45);
    }

    // Smoothly snap outer interactive astrolabe ring
    const targetAngle = (ringStep * Math.PI) / 2;
    ringAngleCurrent.current = THREE.MathUtils.lerp(ringAngleCurrent.current, targetAngle, dt * 7);
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = ringAngleCurrent.current;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.y += dt * (awakened ? 0.9 : 0.18);
      innerRingRef.current.rotation.x += dt * (awakened ? 0.45 : 0.08);
    }

    // Background & interlocking gears
    gearRefs.current.forEach((g, idx) => {
      if (!g) return;
      const dir = idx % 2 === 0 ? 1 : -1;
      const spd = (0.12 + awakeBlend.current * 0.65) * dir;
      g.rotation.z += dt * spd;
    });

    // Moving mechanical towers breathing vertically
    towerRefs.current.forEach((tw, idx) => {
      if (!tw) return;
      const amp = awakened ? 1.4 : 0.25;
      tw.position.y = -4 + (idx % 3) * 2 + Math.sin(t * (0.6 + idx * 0.12) + idx) * amp;
    });

    // Rotating celestial planets in mechanical sky
    planetRefs.current.forEach((pl, idx) => {
      if (!pl) return;
      pl.rotation.y += dt * (0.1 + idx * 0.05);
    });

    if (shockwaveRef.current) {
      const wp = waveProgress.current;
      shockwaveRef.current.visible = awakened && wp > 0.01 && wp < 0.99;
      const s = 1 + wp * 48;
      shockwaveRef.current.scale.set(s, s, s);
      (shockwaveRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - wp) * 0.72;
    }
  });

  // 5 Energy Chambers around the Heart of Imagination (index 0 starts faintly glowing)
  const chamberPositions = useMemo<[number, number, number][]>(() => {
    return Array.from({ length: 5 }).map((_, i) => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(a) * 2.15, Math.sin(a) * 2.15, 0.3];
    });
  }, []);

  return (
    <>
      <color attach="background" args={[awakened ? '#140e1f' : '#0b0912']} />
      <fogExp2 attach="fog" args={[awakened ? '#1c122b' : '#0e0b16', 0.013]} />

      <CinematicCameraRig
        position={awakened ? [0, 4.5, 25] : [0, 3.2, 20.5]}
        target={[0, 1.8, -2]}
        minDistance={8}
        maxDistance={42}
        lerpSpeed={1.5}
      />

      <ambientLight intensity={awakened ? 0.7 : 0.35} color="#ffd5b8" />
      <directionalLight position={[18, 22, 16]} intensity={2.4} color="#ffcf9e" castShadow />
      <directionalLight position={[-18, -10, -14]} intensity={1.1} color="#9e7bff" />
      <pointLight position={[0, 2.2, -2]} intensity={awakened ? 20 : 6} color="#E89268" distance={50} />

      {/* Large Rotating Mechanical Planets in Deep Sky */}
      {[
        { pos: [-24, 15, -34] as [number, number, number], r: 5.5, color: '#9c6644' },
        { pos: [26, 12, -38] as [number, number, number], r: 4.2, color: '#6b5b95' }
      ].map((p, idx) => (
        <group key={idx} position={p.pos}>
          <mesh
            ref={(el) => {
              planetRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[p.r, 36, 36]} />
            <meshStandardMaterial
              color={p.color}
              map={metalTex.map}
              normalMap={metalTex.normalMap}
              roughnessMap={metalTex.roughnessMap}
              metalness={0.65}
              roughness={0.42}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2.4, 0.3, 0]}>
            <torusGeometry args={[p.r * 1.48, 0.12, 12, 64]} />
            <meshStandardMaterial color="#d4a36a" metalness={0.9} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* Monumental Interlocking Background Gears */}
      {[
        { pos: [-11, 4, -14] as [number, number, number], rot: [0.1, 0.3, 0] as [number, number, number], r: 6.2, t: 28, col: '#b87d4b' },
        { pos: [12, 5.5, -15] as [number, number, number], rot: [-0.1, -0.35, 0] as [number, number, number], r: 7.0, t: 32, col: '#7d8fa8' },
        { pos: [0, -7.5, -12] as [number, number, number], rot: [Math.PI / 2.2, 0, 0] as [number, number, number], r: 9.5, t: 36, col: '#9e6b43' },
        { pos: [-16, -2, -6] as [number, number, number], rot: [0, 0.8, 0] as [number, number, number], r: 4.4, t: 20, col: '#6e7f99' },
        { pos: [16, -1.5, -6] as [number, number, number], rot: [0, -0.8, 0] as [number, number, number], r: 4.4, t: 20, col: '#c78c59' }
      ].map((g, idx) => (
        <group
          key={idx}
          ref={(el) => {
            gearRefs.current[idx] = el;
          }}
          position={g.pos}
          rotation={g.rot}
        >
          <GearMesh radius={g.r} thickness={0.45} teeth={g.t} spokes={8} color={g.col} metalness={0.88} roughness={0.26} />
        </group>
      ))}

      {/* Moving Mechanical Towers */}
      {[
        [-17, -4, -18],
        [17, -3, -18],
        [-22, -2, 2],
        [22, -2, 2]
      ].map((tp, idx) => (
        <group
          key={idx}
          ref={(el) => {
            towerRefs.current[idx] = el;
          }}
          position={tp as [number, number, number]}
        >
          <mesh>
            <boxGeometry args={[2.8, 16, 2.8]} />
            <meshStandardMaterial
              color="#2b3040"
              map={metalTex.map}
              normalMap={metalTex.normalMap}
              roughnessMap={metalTex.roughnessMap}
              metalness={0.82}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, 8.5, 0]}>
            <cylinderGeometry args={[0.8, 1.5, 2.2, 8]} />
            <meshStandardMaterial
              color="#E89268"
              emissive="#E89268"
              emissiveIntensity={awakened ? 1.8 : 0.25}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Floating Platforms & Suspended Bridges */}
      <group position={[0, -3.5, -2]}>
        {/* Central Platform */}
        <mesh receiveShadow>
          <cylinderGeometry args={[5.5, 4.2, 1.1, 12]} />
          <meshStandardMaterial
            color="#262b38"
            map={metalTex.map}
            normalMap={metalTex.normalMap}
            roughnessMap={metalTex.roughnessMap}
            metalness={0.82}
            roughness={0.3}
          />
        </mesh>

        {/* Left & Right Conduit Platforms */}
        {[-9.2, 9.2].map((px, idx) => (
          <group key={idx} position={[px, 0.6, 1.5]}>
            <mesh>
              <cylinderGeometry args={[2.3, 1.7, 0.8, 8]} />
              <meshStandardMaterial
                color="#2a2f3e"
                map={metalTex.map}
                normalMap={metalTex.normalMap}
                metalness={0.84}
                roughness={0.28}
              />
            </mesh>
          </group>
        ))}

        {/* Energy Conduit Channels */}
        <mesh position={[-4.8, 0.7, 0.8]} rotation={[0, -0.15, 0]}>
          <boxGeometry args={[5.2, 0.22, 0.5]} />
          <meshStandardMaterial
            color={leftConnected ? '#E89268' : '#3d4252'}
            emissive={leftConnected ? '#E89268' : '#000000'}
            emissiveIntensity={leftConnected ? 1.8 : 0}
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[4.8, 0.7, 0.8]} rotation={[0, 0.15, 0]}>
          <boxGeometry args={[5.2, 0.22, 0.5]} />
          <meshStandardMaterial
            color={rightConnected ? '#E89268' : '#3d4252'}
            emissive={rightConnected ? '#E89268' : '#000000'}
            emissiveIntensity={rightConnected ? 1.8 : 0}
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* INTERACTIVE CONDUIT RELAYS ON LEFT & RIGHT PLATFORMS */}
      <group
        position={[-9.2, -1.6, -0.5]}
        onClick={toggleLeftConduit}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = leftConnected ? 'auto' : 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh>
          <sphereGeometry args={[2.3, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <GearMesh
          radius={1.15}
          thickness={0.25}
          teeth={12}
          spokes={4}
          color={leftConnected ? '#f5b07d' : '#6f7c94'}
          emissive="#E89268"
          emissiveIntensity={leftConnected ? 1.8 : 0.45}
        />
        <mesh position={[0, 1.35, 0]}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial
            color={leftConnected ? '#ffe0bd' : '#ff9f73'}
            emissive="#E89268"
            emissiveIntensity={leftConnected ? 2.4 : 0.9}
            toneMapped={false}
          />
        </mesh>
      </group>

      <group
        position={[9.2, -1.6, -0.5]}
        onClick={toggleRightConduit}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = rightConnected ? 'auto' : 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh>
          <sphereGeometry args={[2.3, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <GearMesh
          radius={1.15}
          thickness={0.25}
          teeth={12}
          spokes={4}
          color={rightConnected ? '#f5b07d' : '#6f7c94'}
          emissive="#E89268"
          emissiveIntensity={rightConnected ? 1.8 : 0.45}
        />
        <mesh position={[0, 1.35, 0]}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial
            color={rightConnected ? '#ffe0bd' : '#ff9f73'}
            emissive="#E89268"
            emissiveIntensity={rightConnected ? 2.4 : 0.9}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* CENTRAL STRUCTURE: THE HEART OF IMAGINATION */}
      <group position={[0, 2.2, -2]}>
        {/* Top alignment marker beacon */}
        <mesh position={[0, 4.65, 0.2]}>
          <coneGeometry args={[0.28, 0.7, 4]} />
          <meshStandardMaterial
            color={ringAligned ? '#ffe082' : '#7a869e'}
            emissive={ringAligned ? '#f3c969' : '#3a4254'}
            emissiveIntensity={ringAligned ? 2.2 : 0.4}
            toneMapped={false}
          />
        </mesh>

        {/* Interactive Rotating Astrolabe Ring (Click to align notch to top beacon) */}
        <group
          ref={outerRingRef}
          onClick={rotateRing}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = awakened ? 'auto' : 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh>
            <torusGeometry args={[4.1, 0.22, 16, 64]} />
            <meshStandardMaterial
              color={ringAligned ? '#f3c969' : '#b88252'}
              map={metalTex.map}
              normalMap={metalTex.normalMap}
              metalness={0.9}
              roughness={0.2}
              emissive={ringAligned ? '#f3c969' : '#5e351c'}
              emissiveIntensity={ringAligned ? 0.65 : 0.15}
            />
          </mesh>
          {/* Alignment Keystone Notch */}
          <mesh position={[0, 4.1, 0.1]}>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#fff0c4"
              emissive={ringAligned ? '#ffe082' : '#E89268'}
              emissiveIntensity={ringAligned ? 2.5 : 1.1}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Inner Gimbal Rings */}
        <group ref={innerRingRef}>
          <mesh>
            <torusGeometry args={[3.15, 0.12, 14, 64]} />
            <meshStandardMaterial color="#8fa5c7" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.8, 0.1, 14, 64]} />
            <meshStandardMaterial color="#d49562" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>

        {/* 5 Energy Chambers (index 0 starts faintly glowing, others ignite when awakened) */}
        {chamberPositions.map((cp, idx) => {
          const isInitial = idx === 0;
          const active = awakened || (isInitial && !awakened);
          const intensity = awakened ? 2.6 : isInitial ? 0.65 : 0.06;
          return (
            <group key={idx} position={cp}>
              <mesh>
                <cylinderGeometry args={[0.38, 0.38, 0.9, 12]} />
                <meshStandardMaterial
                  color={active ? '#ffb982' : '#262b36'}
                  emissive={idx % 2 === 0 ? '#E89268' : '#B58DFF'}
                  emissiveIntensity={intensity}
                  metalness={0.6}
                  roughness={0.25}
                />
              </mesh>
            </group>
          );
        })}

        {/* Central Ignitable Heart Core */}
        <group
          onClick={igniteHeart}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = readyForCore && !awakened ? 'pointer' : 'auto';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh>
            <icosahedronGeometry args={[1.15, 1]} />
            <meshPhysicalMaterial
              color={awakened ? '#ffe099' : readyForCore ? '#ffab73' : '#4a4154'}
              emissive={awakened ? '#f3c969' : readyForCore ? '#E89268' : '#7d5242'}
              emissiveIntensity={awakened ? 2.4 : readyForCore ? 1.4 : 0.25}
              metalness={0.35}
              roughness={0.15}
              clearcoat={1}
            />
          </mesh>
          <sprite scale={[awakened ? 7 : readyForCore ? 5.2 : 2.6, awakened ? 7 : readyForCore ? 5.2 : 2.6, 1]}>
            <spriteMaterial
              map={glowTex}
              color={awakened ? '#ffd782' : '#E89268'}
              transparent
              opacity={awakened ? 0.85 : readyForCore ? 0.72 : 0.3}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>

        {/* Expanding Energy Wave on Ignition */}
        <mesh ref={shockwaveRef} visible={false}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshBasicMaterial
            color="#ffb57d"
            transparent
            opacity={0.7}
            wireframe
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Fourth Dream Fragment & Dark Portal to World 5 */}
      {awakened && (
        <>
          <DreamFragment
            position={[0, 2.2, 4.8]}
            color="#E89268"
            secondaryColor="#FFE7B3"
            scale={0.9}
            awakened={true}
            onActivate={onEnterNextWorld}
          />
          <group
            position={[0, 2.2, 11.2]}
            onClick={(e) => {
              e.stopPropagation();
              onEnterNextWorld();
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <mesh>
              <torusGeometry args={[1.55, 0.09, 16, 64]} />
              <meshBasicMaterial color="#A78BFA" toneMapped={false} />
            </mesh>
            <mesh>
              <circleGeometry args={[1.48, 48]} />
              <meshBasicMaterial color="#190e36" transparent opacity={0.85} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </>
      )}
    </>
  );
};
