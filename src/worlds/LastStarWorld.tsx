import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { getGlowSpriteTexture } from '../utils/proceduralTextures';
import { universeAudio } from '../audio/UniverseAudioEngine';
import { WorldActionCue } from '../types/universe';

interface LastStarWorldProps {
  restored: boolean;
  onMessage: (msg: string | null) => void;
  onRestore: () => void;
  onEnterFinale: () => void;
  onActionCue?: (cue: WorldActionCue | null) => void;
}

const STAR_LINES = [
  'You brought back time.',
  'You brought back wonder.',
  'You brought back life.',
  'You brought back imagination.',
  'Now there is only one thing left...',
  'Believe in your own dreams.'
];

export const LastStarWorld: React.FC<LastStarWorldProps> = ({
  restored,
  onMessage,
  onRestore,
  onEnterFinale,
  onActionCue
}) => {
  const [approached, setApproached] = useState(restored);
  const [lineIndex, setLineIndex] = useState(restored ? STAR_LINES.length - 1 : -1);
  const [awakened, setAwakened] = useState(restored);

  const glowTex = useMemo(() => getGlowSpriteTexture(), []);
  const starCoreRef = useRef<THREE.Group>(null);
  const layerRefs = useRef<(THREE.Mesh | null)[]>([]);
  const orbitersRef = useRef<THREE.Group>(null);
  const crystalsRef = useRef<THREE.Group>(null);
  const waveRef = useRef<THREE.Mesh>(null);

  const awakeBlend = useRef(restored ? 1 : 0);
  const expandWave = useRef(restored ? 1 : 0);

  // Volumetric Nebula Cloud Shader
  const nebulaMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAwake: { value: restored ? 1 : 0 }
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
        uniform float uAwake;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p);
          float swirl = sin(p.x * 3.5 + uTime * 0.25) * cos(p.y * 3.5 - uTime * 0.2);
          float cloud = smoothstep(1.0, 0.1, d) * (0.45 + 0.55 * (swirl * 0.5 + 0.5));
          vec3 dimCol = vec3(0.08, 0.14, 0.34);
          vec3 brightCol = mix(vec3(0.45, 0.32, 0.88), vec3(0.98, 0.78, 0.42), smoothstep(0.9, 0.1, d));
          vec3 col = mix(dimCol, brightCol, uAwake);
          gl_FragColor = vec4(col, cloud * mix(0.14, 0.52, uAwake));
        }
      `
    });
  }, [restored]);

  // Thousands of stars returning when the Final Star expands
  const cosmicStars = useMemo(() => {
    const count = 3200;
    const pos = new Float32Array(count * 3);
    const threshold = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 24 + Math.random() * 115;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
      threshold[i] = Math.random();
      const tint = Math.random();
      colors[i * 3] = tint > 0.5 ? 1.0 : 0.75;
      colors[i * 3 + 1] = tint > 0.5 ? 0.9 : 0.85;
      colors[i * 3 + 2] = tint > 0.5 ? 0.65 : 1.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aThresh', new THREE.BufferAttribute(threshold, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uAwake: { value: restored ? 1 : 0 },
        uSprite: { value: glowTex }
      },
      vertexShader: `
        attribute float aThresh;
        attribute vec3 aColor;
        uniform float uAwake;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          float born = smoothstep(aThresh * 0.85, aThresh * 0.85 + 0.15, uAwake);
          // Leave only 4% faint stars initially before awakening
          float initial = step(0.96, aThresh) * 0.4;
          vAlpha = max(initial, born);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (1.5 + 1.8 * born) * (260.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uSprite;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uSprite, gl_PointCoord);
          if (vAlpha < 0.01) discard;
          gl_FragColor = vec4(vColor, tex.a * vAlpha);
        }
      `
    });
    return { geo, mat };
  }, [glowTex, restored]);

  // Tumbling crystal shards in the empty cosmos
  const shards = useMemo(() => {
    return Array.from({ length: 28 }).map((_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const r = 14 + (i % 5) * 4.5;
      return {
        pos: [Math.cos(a) * r, ((i % 7) - 3) * 2.8, Math.sin(a) * r - 6] as [number, number, number],
        rot: [i * 0.4, i * 0.7, i * 0.2] as [number, number, number],
        scale: 0.35 + (i % 4) * 0.22
      };
    });
  }, []);

  // Paced emotional lines when Netraa approaches the Last Star
  useEffect(() => {
    if (!approached || restored) return;
    setLineIndex(0);
    onMessage(STAR_LINES[0]);

    const timers: number[] = [];
    STAR_LINES.slice(1).forEach((line, idx) => {
      const delay = (idx + 1) * 2100 + (idx === 4 ? 700 : 0);
      const tid = window.setTimeout(() => {
        setLineIndex(idx + 1);
        onMessage(line);
        universeAudio.playWarmPianoNote(440 + idx * 55, 0.09, 2.5);
      }, delay);
      timers.push(tid);
    });

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [approached, restored, onMessage]);

  useEffect(() => {
    return () => {
      nebulaMat.dispose();
      cosmicStars.geo.dispose();
      cosmicStars.mat.dispose();
    };
  }, [nebulaMat, cosmicStars]);

  const handleStarClick = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (!approached) {
      setApproached(true);
      universeAudio.playGlassChime(587.33, 0.12, 2.4);
      return;
    }
    if (!awakened) {
      setAwakened(true);
      universeAudio.playDreamRestored(5);
      onMessage('Believe in your own dreams.');
      onRestore();
    }
  };

  useEffect(() => {
    if (!onActionCue) return;
    if (awakened) {
      onActionCue(null);
    } else if (!approached) {
      onActionCue({
        label: 'Approach the Last Star',
        trigger: () => handleStarClick()
      });
    } else {
      onActionCue({
        label: 'Touch the Last Star',
        trigger: () => handleStarClick()
      });
    }
    return () => onActionCue(null);
  }, [approached, awakened, onActionCue]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (awakened) {
      // Unhurried, deeply emotional cosmic bloom
      awakeBlend.current = THREE.MathUtils.lerp(awakeBlend.current, 1, dt * 0.45);
      expandWave.current = Math.min(1, expandWave.current + dt * 0.25);
    }

    nebulaMat.uniforms.uTime.value = t;
    nebulaMat.uniforms.uAwake.value = awakeBlend.current;
    cosmicStars.mat.uniforms.uAwake.value = awakeBlend.current;

    if (starCoreRef.current) {
      const baseScale = approached ? (awakened ? 2.4 : 1.05) : 0.42;
      const cur = starCoreRef.current.scale.x;
      const next = THREE.MathUtils.lerp(cur, baseScale + Math.sin(t * 2.2) * 0.06, dt * 2.0);
      starCoreRef.current.scale.setScalar(next);
    }

    // 5 luminous layers of the star
    layerRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.rotation.y += dt * (0.25 + idx * 0.12);
      mesh.rotation.z -= dt * (0.18 + idx * 0.08);
      const visibleScale = approached ? 1 + idx * 0.38 : 0.15;
      mesh.scale.lerp(new THREE.Vector3(visibleScale, visibleScale, visibleScale), dt * 2.5);
    });

    if (orbitersRef.current) {
      orbitersRef.current.rotation.y += dt * (awakened ? 0.85 : 0.38);
      orbitersRef.current.rotation.x = Math.sin(t * 0.3) * 0.22;
    }

    if (crystalsRef.current) {
      crystalsRef.current.rotation.y += dt * 0.04;
    }

    if (waveRef.current) {
      const wp = expandWave.current;
      waveRef.current.visible = awakened && wp > 0.01 && wp < 0.99;
      const s = 1 + wp * 68;
      waveRef.current.scale.set(s, s, s);
      (waveRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - wp) * 0.7;
    }
  });

  const camPos = useMemo<[number, number, number]>(() => {
    if (awakened) return [0, 3.5, 24];
    if (approached) return [0, 1.2, 9.2];
    return [0, 2.2, 27];
  }, [approached, awakened]);

  const fragmentColors = ['#F3C969', '#5FE4E8', '#49E69B', '#E89268', '#FFF2B2'];

  return (
    <>
      <color attach="background" args={[awakened ? '#090c22' : '#02040b']} />
      <fogExp2 attach="fog" args={['#040714', 0.006]} />

      <CinematicCameraRig
        position={camPos}
        target={[0, 0.5, 0]}
        minDistance={5}
        maxDistance={46}
        lerpSpeed={0.95}
      />

      <ambientLight intensity={awakened ? 0.55 : 0.15} color="#8ba8ff" />
      <pointLight position={[0, 0.5, 0]} intensity={awakened ? 24 : approached ? 6 : 2} color="#ffe399" distance={85} />

      {/* Reappearing Thousands of Stars */}
      <points geometry={cosmicStars.geo} material={cosmicStars.mat} />

      {/* Distant Nebula Clouds */}
      {[
        { pos: [-22, 10, -45] as [number, number, number], scale: 42 },
        { pos: [24, -8, -48] as [number, number, number], scale: 48 },
        { pos: [0, 14, -55] as [number, number, number], scale: 58 }
      ].map((nb, i) => (
        <mesh key={i} position={nb.pos} material={nebulaMat}>
          <planeGeometry args={[nb.scale, nb.scale]} />
        </mesh>
      ))}

      {/* Gigantic Distant Celestial Ring Structure */}
      <group position={[0, 2, -46]} rotation={[0.45, -0.25, 0.3]}>
        <mesh>
          <torusGeometry args={[26, 0.25, 16, 120]} />
          <meshStandardMaterial
            color="#5a6b9e"
            emissive="#A78BFA"
            emissiveIntensity={awakened ? 1.1 : 0.15}
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* Floating Crystal Fragments */}
      <group ref={crystalsRef}>
        {shards.map((s, idx) => (
          <mesh key={idx} position={s.pos} rotation={s.rot} scale={s.scale}>
            <octahedronGeometry args={[1, 0]} />
            <meshPhysicalMaterial
              color={awakened ? '#e2d4ff' : '#4a5d8a'}
              emissive={awakened ? '#A78BFA' : '#1b2645'}
              emissiveIntensity={awakened ? 0.9 : 0.2}
              roughness={0.12}
              metalness={0.25}
              transmission={0.65}
              thickness={0.8}
            />
          </mesh>
        ))}
      </group>

      {/* THE LAST STAR AT THE CENTER */}
      <group
        ref={starCoreRef}
        position={[0, 0.5, 0]}
        onClick={handleStarClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = awakened ? 'auto' : 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Forgiving touch collider for mobile screens */}
        <mesh>
          <sphereGeometry args={[2.2, 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.48, 32, 32]} />
          <meshBasicMaterial color="#fff9e6" toneMapped={false} />
        </mesh>

        {/* Five Concentric Layers of Light */}
        {fragmentColors.map((col, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              layerRefs.current[idx] = el;
            }}
          >
            <icosahedronGeometry args={[0.7, 1]} />
            <meshBasicMaterial
              color={col}
              transparent
              opacity={approached ? 0.26 : 0.08}
              wireframe={idx % 2 === 1}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}

        <sprite scale={[5.5, 5.5, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#ffe599"
            transparent
            opacity={0.9}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      </group>

      {/* Five Restored Dream Fragments Orbiting the Star once approached */}
      {approached && (
        <group ref={orbitersRef} position={[0, 0.5, 0]}>
          {fragmentColors.map((col, idx) => {
            const a = (idx / 5) * Math.PI * 2;
            const r = awakened ? 4.8 : 3.2;
            return (
              <group key={idx} position={[Math.cos(a) * r, Math.sin(a * 2) * 0.65, Math.sin(a) * r]}>
                <mesh>
                  <octahedronGeometry args={[0.26, 0]} />
                  <meshBasicMaterial color={col} toneMapped={false} />
                </mesh>
                <sprite scale={[1.8, 1.8, 1]}>
                  <spriteMaterial
                    map={glowTex}
                    color={col}
                    transparent
                    opacity={0.85}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </sprite>
              </group>
            );
          })}
        </group>
      )}

      {/* Golden Supernova Light Wave */}
      <mesh ref={waveRef} position={[0, 0.5, 0]} visible={false}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          color="#ffe399"
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Portal to Grand Finale once all 5 Dreams are restored */}
      {awakened && (
        <group
          position={[0, 0.5, 8.2]}
          onClick={(e) => {
            e.stopPropagation();
            onEnterFinale();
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
            <meshBasicMaterial color="#F3C969" toneMapped={false} />
          </mesh>
          <mesh>
            <circleGeometry args={[1.48, 48]} />
            <meshBasicMaterial color="#F3C969" transparent opacity={0.2} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </>
  );
};
