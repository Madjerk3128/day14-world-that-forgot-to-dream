import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { WorldActionCue } from '../types/universe';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { DreamFragment } from '../components/three/DreamFragment';
import { GearMesh } from '../components/three/GearMesh';
import {
  getBrushedMetalTextures,
  getCityFacadeTextures,
  getClockDialTexture,
  getGlowSpriteTexture
} from '../utils/proceduralTextures';

interface FrozenCityWorldProps {
  restored: boolean;
  onMessage: (msg: string | null) => void;
  onRestore: () => void;
  onEnterNextWorld: () => void;
  onActionCue?: (cue: WorldActionCue | null) => void;
}

interface BuildingSpec {
  pos: [number, number, number];
  size: [number, number, number];
  hasSpire: boolean;
}

interface VehicleSpec {
  laneY: number;
  laneZ: number;
  offsetX: number;
  speed: number;
  dir: number;
}

export const FrozenCityWorld: React.FC<FrozenCityWorldProps> = ({
  restored,
  onMessage,
  onRestore,
  onEnterNextWorld,
  onActionCue
}) => {
  const [fragmentDiscovered, setFragmentDiscovered] = useState(restored);
  const [awakening, setAwakening] = useState(restored);
  const [mechanismHovered, setMechanismHovered] = useState(false);

  const cityLitRef = useRef(restored ? 1 : 0.08);
  const waveProgressRef = useRef(restored ? 1 : 0);
  const waveRingRef = useRef<THREE.Mesh>(null);
  const gearMainRef = useRef<THREE.Group>(null);
  const gearSub1Ref = useRef<THREE.Group>(null);
  const gearSub2Ref = useRef<THREE.Group>(null);
  const minuteHandRef = useRef<THREE.Group>(null);
  const hourHandRef = useRef<THREE.Group>(null);
  const vehiclesRef = useRef<(THREE.Group | null)[]>([]);
  const waterfallsRef = useRef<THREE.Mesh[]>([]);
  const dustRef = useRef<THREE.Points>(null);

  const facadeTex = useMemo(() => getCityFacadeTextures(), []);
  const metalTex = useMemo(() => getBrushedMetalTextures(), []);
  const dialTex = useMemo(() => getClockDialTexture(), []);
  const glowTex = useMemo(() => getGlowSpriteTexture(), []);

  // Generate massive metropolis skyline
  const buildings = useMemo<BuildingSpec[]>(() => {
    const list: BuildingSpec[] = [];
    for (let ring = 0; ring < 4; ring++) {
      const count = 12 + ring * 6;
      const radius = 14 + ring * 9.5;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.28;
        const x = Math.cos(a) * radius + ((i % 3) - 1) * 1.4;
        const z = Math.sin(a) * radius - 8;
        // Keep the central camera sightline corridor completely unobstructed
        if (z > 2 && Math.abs(x) < 12) continue;
        const h = 10 + ((i * 7 + ring * 13) % 24) + ring * 2.5;
        const w = 2.6 + ((i + ring) % 3) * 1.1;
        const d = 2.6 + ((i * 2 + ring) % 3) * 1.1;
        list.push({
          pos: [x, h / 2 - 14, z],
          size: [w, h, d],
          hasSpire: i % 3 === 0
        });
      }
    }
    return list;
  }, []);

  // Suspended futuristic air vehicles
  const vehicles = useMemo<VehicleSpec[]>(() => {
    const arr: VehicleSpec[] = [];
    for (let i = 0; i < 16; i++) {
      arr.push({
        laneY: -4 + (i % 5) * 3.2,
        laneZ: -12 + ((i * 5) % 22),
        offsetX: -28 + (i * 4.1),
        speed: 3.5 + (i % 4) * 1.3,
        dir: i % 2 === 0 ? 1 : -1
      });
    }
    return arr;
  }, []);

  // Waterfall shader that transitions from crystalline ice to flowing luminous water
  const waterfallMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFlow: { value: restored ? 1 : 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFlow;
        varying vec2 vUv;
        void main() {
          float flowOffset = uTime * 2.2 * uFlow;
          float streak1 = sin(vUv.x * 28.0) * 0.5 + 0.5;
          float streak2 = sin((vUv.y * 14.0 + flowOffset) * 3.14159) * 0.5 + 0.5;
          float shimmer = mix(0.25, 0.95, streak1 * 0.5 + streak2 * 0.5);

          vec3 iceCol = vec3(0.55, 0.78, 0.95);
          vec3 awakeCol = mix(vec3(0.32, 0.85, 1.0), vec3(1.0, 0.86, 0.52), streak2 * 0.45);
          vec3 col = mix(iceCol, awakeCol, uFlow) * (0.65 + shimmer * 0.65);

          float edge = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
          gl_FragColor = vec4(col, edge * mix(0.55, 0.85, uFlow));
        }
      `
    });
  }, [restored]);

  // Floating dust motes
  const dustGeo = useMemo(() => {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 68;
      pos[i * 3 + 1] = -12 + Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 68 - 6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const buildingMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: '#6b7e9d',
      map: facadeTex.map,
      normalMap: facadeTex.normalMap,
      roughnessMap: facadeTex.roughnessMap,
      emissiveMap: facadeTex.emissiveMap,
      emissive: new THREE.Color('#ffd384'),
      emissiveIntensity: restored ? 1.55 : 0.08,
      metalness: 0.62,
      roughness: 0.35
    });
  }, [facadeTex, restored]);

  const handleFragmentApproach = () => {
    if (!fragmentDiscovered) {
      setFragmentDiscovered(true);
      onMessage('Every beautiful moment deserves to live.');
    }
  };

  const handleActivateClock = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (awakening) return;
    setFragmentDiscovered(true);
    setAwakening(true);
    onMessage('Every beautiful moment deserves to live.');
    onRestore();
  };

  useEffect(() => {
    if (!onActionCue) return;
    if (awakening) {
      onActionCue(null);
    } else if (!fragmentDiscovered) {
      onActionCue({
        label: 'Approach Energy Fragment',
        trigger: () => {
          setFragmentDiscovered(true);
          onMessage('Every beautiful moment deserves to live.');
        }
      });
    } else {
      onActionCue({
        label: 'Activate Clock Mechanism',
        trigger: () => handleActivateClock()
      });
    }
    return () => onActionCue(null);
  }, [awakening, fragmentDiscovered, onActionCue]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (awakening) {
      cityLitRef.current = THREE.MathUtils.lerp(cityLitRef.current, 1, dt * 1.1);
      waveProgressRef.current = Math.min(1, waveProgressRef.current + dt * 0.42);
    }

    buildingMat.emissiveIntensity = 0.08 + cityLitRef.current * 1.55;
    waterfallMat.uniforms.uTime.value = t;
    waterfallMat.uniforms.uFlow.value = cityLitRef.current;

    if (waveRingRef.current) {
      const wp = waveProgressRef.current;
      const visible = awakening && wp > 0.01 && wp < 0.99;
      waveRingRef.current.visible = visible;
      const s = 1 + wp * 52;
      waveRingRef.current.scale.set(s, s, 1);
      (waveRingRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - wp) * 0.78;
    }

    // Clock gears & hands rotate once awakened
    const rotSpeed = awakening ? 1.0 : 0.0;
    if (gearMainRef.current) gearMainRef.current.rotation.z -= dt * 0.45 * rotSpeed;
    if (gearSub1Ref.current) gearSub1Ref.current.rotation.z += dt * 0.85 * rotSpeed;
    if (gearSub2Ref.current) gearSub2Ref.current.rotation.z -= dt * 0.95 * rotSpeed;
    if (minuteHandRef.current) minuteHandRef.current.rotation.z -= dt * 0.55 * rotSpeed;
    if (hourHandRef.current) hourHandRef.current.rotation.z -= dt * 0.14 * rotSpeed;

    // Suspended vehicles resume flight smoothly
    vehiclesRef.current.forEach((vMesh, idx) => {
      if (!vMesh) return;
      const spec = vehicles[idx];
      if (awakening) {
        vMesh.position.x += spec.dir * spec.speed * dt * cityLitRef.current;
        if (vMesh.position.x > 34) vMesh.position.x = -34;
        if (vMesh.position.x < -34) vMesh.position.x = 34;
      }
      vMesh.position.y = spec.laneY + Math.sin(t * 1.2 + idx) * (awakening ? 0.18 : 0.03);
    });

    // Dust drifts gently once time flows
    if (dustRef.current && awakening) {
      dustRef.current.rotation.y += dt * 0.025;
    }
  });

  const camPos = useMemo<[number, number, number]>(() => {
    if (awakening) return [0, 5.5, 29];
    if (fragmentDiscovered) return [2.2, 0.8, 12.5];
    return [0, 4.2, 25.5];
  }, [fragmentDiscovered, awakening]);

  const camTarget = useMemo<[number, number, number]>(() => {
    if (awakening) return [0, 3.2, -8];
    if (fragmentDiscovered) return [0, 0.5, 1.5];
    return [0, 2.5, -8];
  }, [fragmentDiscovered, awakening]);

  return (
    <>
      <color attach="background" args={[awakening ? '#0c152b' : '#060a16']} />
      <fogExp2 attach="fog" args={[awakening ? '#121f3d' : '#080d1c', 0.015]} />

      <CinematicCameraRig
        position={camPos}
        target={camTarget}
        minDistance={8}
        maxDistance={46}
        maxPolarAngle={Math.PI * 0.58}
        lerpSpeed={1.5}
      />

      <ambientLight intensity={awakening ? 0.65 : 0.25} color={awakening ? '#ffe4b5' : '#6f8ac7'} />
      <directionalLight
        position={[24, 34, 18]}
        intensity={awakening ? 2.4 : 1.0}
        color={awakening ? '#ffd48a' : '#8db0ff'}
        castShadow
      />
      <directionalLight position={[-20, 14, -18]} intensity={0.9} color="#4d88ff" />
      <pointLight
        position={[0, 5, -8]}
        intensity={awakening ? 18 : 3.5}
        color="#f3c969"
        distance={55}
      />

      {/* Distant Mountain Silhouette Ring */}
      <group position={[0, -14, -8]}>
        {Array.from({ length: 18 }).map((_, i) => {
          const a = (i / 18) * Math.PI * 2;
          const r = 64;
          const h = 18 + (i % 4) * 7;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * r, h * 0.35, Math.sin(a) * r]}
              rotation={[0, -a, 0]}
            >
              <coneGeometry args={[14 + (i % 3) * 4, h, 5]} />
              <meshStandardMaterial color="#0b1224" roughness={0.95} metalness={0.05} />
            </mesh>
          );
        })}
      </group>

      {/* City Metropolis Skyscrapers */}
      <group>
        {buildings.map((b, idx) => (
          <group key={idx} position={b.pos}>
            <mesh material={buildingMat} castShadow receiveShadow>
              <boxGeometry args={b.size} />
            </mesh>
            {b.hasSpire && (
              <mesh position={[0, b.size[1] / 2 + 2.2, 0]} material={buildingMat}>
                <coneGeometry args={[b.size[0] * 0.35, 4.4, 4]} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Floating Bridges & Sky Roads */}
      <group>
        {[
          { pos: [0, -1.6, 1.5] as [number, number, number], rotY: 0, len: 24 },
          { pos: [-11, 2.5, -6] as [number, number, number], rotY: 0.45, len: 22 },
          { pos: [11, 4.0, -5] as [number, number, number], rotY: -0.45, len: 22 },
          { pos: [0, -6.5, -2] as [number, number, number], rotY: 0.12, len: 42 }
        ].map((bridge, i) => (
          <group key={i} position={bridge.pos} rotation={[0, bridge.rotY, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[2.6, 0.42, bridge.len]} />
              <meshStandardMaterial
                color="#263147"
                map={metalTex.map}
                normalMap={metalTex.normalMap}
                roughnessMap={metalTex.roughnessMap}
                metalness={0.78}
                roughness={0.32}
              />
            </mesh>
            {/* Glowing bridge edge rails */}
            {[-1.25, 1.25].map((rx, j) => (
              <mesh key={j} position={[rx, 0.25, 0]}>
                <boxGeometry args={[0.08, 0.08, bridge.len]} />
                <meshStandardMaterial
                  color={awakening ? '#f3c969' : '#4a6b9e'}
                  emissive={awakening ? '#f3c969' : '#35548a'}
                  emissiveIntensity={awakening ? 1.8 : 0.4}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Frozen Waterfalls cascading off elevated stone aqueducts */}
      {[
        [-16, 2, -10],
        [16, 3, -10],
        [-22, -1, -18],
        [22, 0, -18]
      ].map((pos, idx) => (
        <group key={idx} position={pos as [number, number, number]}>
          <mesh position={[0, 6.2, 0]}>
            <boxGeometry args={[3.4, 0.8, 4.5]} />
            <meshStandardMaterial color="#1f293d" roughness={0.75} metalness={0.3} />
          </mesh>
          <mesh
            ref={(el) => {
              if (el) waterfallsRef.current[idx] = el;
            }}
            material={waterfallMat}
          >
            <planeGeometry args={[2.4, 14]} />
          </mesh>
        </group>
      ))}

      {/* Suspended Mid-Air Futuristic Vehicles */}
      <group>
        {vehicles.map((v, idx) => (
          <group
            key={idx}
            ref={(el) => {
              vehiclesRef.current[idx] = el;
            }}
            position={[v.offsetX, v.laneY, v.laneZ]}
            rotation={[0, v.dir > 0 ? 0 : Math.PI, 0]}
          >
            <mesh>
              <boxGeometry args={[1.6, 0.35, 0.65]} />
              <meshStandardMaterial color="#27344d" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0.75, 0, 0]}>
              <boxGeometry args={[0.18, 0.14, 0.55]} />
              <meshBasicMaterial color={awakening ? '#ffdf8e' : '#7ea8e8'} toneMapped={false} />
            </mesh>
            <mesh position={[-0.85, 0, 0]}>
              <boxGeometry args={[0.25, 0.12, 0.48]} />
              <meshBasicMaterial color={awakening ? '#5fe4e8' : '#355078'} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Giant Suspended Ambient Clocks in Skyline */}
      {[
        { pos: [-14, 9.5, -14] as [number, number, number], rot: [0.1, 0.5, 0] as [number, number, number], s: 0.55 },
        { pos: [14, 11.5, -15] as [number, number, number], rot: [0.1, -0.5, 0] as [number, number, number], s: 0.62 }
      ].map((c, idx) => (
        <group key={idx} position={c.pos} rotation={c.rot} scale={c.s}>
          <mesh>
            <circleGeometry args={[3.4, 48]} />
            <meshBasicMaterial map={dialTex} transparent opacity={awakening ? 0.95 : 0.45} side={THREE.DoubleSide} />
          </mesh>
          <GearMesh radius={3.9} teeth={24} spokes={6} color="#b48f48" />
        </group>
      ))}

      {/* CENTRAL CELESTIAL CLOCK TOWER LANDMARK */}
      <group position={[0, -2, -8]}>
        {/* Tower Base & Monumental Pedestal */}
        <mesh position={[0, -6.5, 0]} receiveShadow>
          <cylinderGeometry args={[4.4, 6.2, 13, 8]} />
          <meshStandardMaterial
            color="#1c2436"
            map={metalTex.map}
            normalMap={metalTex.normalMap}
            roughnessMap={metalTex.roughnessMap}
            metalness={0.65}
            roughness={0.45}
          />
        </mesh>

        {/* Main Tower Shaft */}
        <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.1, 4.1, 14, 8]} />
          <meshStandardMaterial
            color="#242e45"
            map={facadeTex.map}
            normalMap={facadeTex.normalMap}
            roughnessMap={facadeTex.roughnessMap}
            emissiveMap={facadeTex.emissiveMap}
            emissive="#f3c969"
            emissiveIntensity={awakening ? 1.2 : 0.15}
            metalness={0.72}
            roughness={0.32}
          />
        </mesh>

        {/* Crown Spire */}
        <mesh position={[0, 14.5, 0]}>
          <coneGeometry args={[3.2, 7.5, 8]} />
          <meshStandardMaterial
            color="#c79e52"
            map={metalTex.map}
            normalMap={metalTex.normalMap}
            metalness={0.9}
            roughness={0.22}
          />
        </mesh>

        {/* Giant Celestial Clock Face */}
        <group position={[0, 7.2, 3.35]}>
          <mesh>
            <circleGeometry args={[3.8, 64]} />
            <meshBasicMaterial
              map={dialTex}
              transparent
              opacity={awakening ? 1.0 : 0.65}
              side={THREE.DoubleSide}
            />
          </mesh>
          <group ref={gearMainRef} position={[0, 0, -0.35]}>
            <GearMesh
              radius={4.3}
              thickness={0.34}
              teeth={28}
              spokes={8}
              color="#d4aa57"
              emissive="#f3c969"
              emissiveIntensity={awakening ? 0.55 : 0.08}
            />
          </group>
          <group ref={gearSub1Ref} position={[-3.3, -2.5, -0.5]}>
            <GearMesh radius={1.9} thickness={0.28} teeth={16} spokes={5} color="#8fa4c9" />
          </group>
          <group ref={gearSub2Ref} position={[3.2, -2.3, -0.5]}>
            <GearMesh radius={1.7} thickness={0.28} teeth={14} spokes={5} color="#c79557" />
          </group>

          {/* Clock Hands */}
          <group ref={minuteHandRef} position={[0, 0, 0.18]}>
            <mesh position={[0, 1.35, 0]}>
              <boxGeometry args={[0.14, 2.7, 0.08]} />
              <meshStandardMaterial color="#f8e09d" emissive="#f3c969" emissiveIntensity={awakening ? 1.4 : 0.3} metalness={0.95} roughness={0.15} />
            </mesh>
          </group>
          <group ref={hourHandRef} position={[0, 0, 0.24]} rotation={[0, 0, -1.2]}>
            <mesh position={[0, 0.95, 0]}>
              <boxGeometry args={[0.2, 1.9, 0.08]} />
              <meshStandardMaterial color="#f8e09d" emissive="#f3c969" emissiveIntensity={awakening ? 1.4 : 0.3} metalness={0.95} roughness={0.15} />
            </mesh>
          </group>
        </group>

        {/* INTERACTIVE CLOCK ACTIVATION MECHANISM ON BRIDGE ALTAR */}
        <group
          position={[0, 0.8, 5.2]}
          onClick={handleActivateClock}
          onPointerOver={(e) => {
            e.stopPropagation();
            setMechanismHovered(true);
            document.body.style.cursor = awakening ? 'auto' : 'pointer';
          }}
          onPointerOut={() => {
            setMechanismHovered(false);
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh>
            <sphereGeometry args={[2.3, 12, 12]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <GearMesh
            radius={1.55}
            thickness={0.26}
            teeth={16}
            spokes={6}
            color={awakening ? '#ffe082' : '#d4a652'}
            emissive="#f3c969"
            emissiveIntensity={awakening ? 1.5 : mechanismHovered ? 1.25 : 0.45}
          />
          <mesh position={[0, 0, 0.22]}>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#fff3cc"
              emissive="#f3c969"
              emissiveIntensity={awakening ? 2.5 : mechanismHovered ? 2.0 : 0.9}
              toneMapped={false}
            />
          </mesh>
          <sprite scale={[mechanismHovered ? 4.8 : 3.4, mechanismHovered ? 4.8 : 3.4, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#f3c969"
              transparent
              opacity={awakening ? 0.8 : 0.5}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>

        {/* Golden Light Wave Ring on Awakening */}
        <mesh ref={waveRingRef} position={[0, 2, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.82, 1.0, 64]} />
          <meshBasicMaterial
            color="#ffd97d"
            transparent
            opacity={0.75}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Collectible / Discoverable Energy Fragment near the bridge */}
      <DreamFragment
        position={[0, 0.2, 4.2]}
        color="#F3C969"
        secondaryColor="#FFF7DE"
        scale={0.85}
        awakened={awakening}
        ascending={awakening}
        onApproach={handleFragmentApproach}
        onActivate={() => {
          handleFragmentApproach();
          if (fragmentDiscovered && !awakening) {
            handleActivateClock();
          }
        }}
      />

      {/* Portal Gate to World 2 once Dream 1 is restored */}
      {awakening && (
        <group
          position={[0, 2.8, 12.5]}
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
            <torusGeometry args={[1.5, 0.08, 16, 64]} />
            <meshBasicMaterial color="#5FE4E8" toneMapped={false} />
          </mesh>
          <mesh>
            <circleGeometry args={[1.42, 48]} />
            <meshBasicMaterial color="#5FE4E8" transparent opacity={0.22} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Atmospheric Clouds Strata */}
      <group position={[0, 22, -22]}>
        {[
          [-22, 0, 0],
          [0, 3, -6],
          [24, -1, 2],
          [-12, -2, 8],
          [14, 2, -10]
        ].map((cp, i) => (
          <sprite key={i} position={cp as [number, number, number]} scale={[26, 9, 1]}>
            <spriteMaterial
              map={glowTex}
              color={awakening ? '#6f87bd' : '#1b2745'}
              transparent
              opacity={0.22}
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>

      {/* Floating Dust Motes */}
      <points ref={dustRef} geometry={dustGeo}>
        <pointsMaterial
          map={glowTex}
          color={awakening ? '#ffe299' : '#9eb8e8'}
          size={0.26}
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </>
  );
};
