import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { DreamFragment } from '../components/three/DreamFragment';
import { VolumetricBeam } from '../components/three/VolumetricBeam';
import { WorldActionCue } from '../types/universe';
import { getGlowSpriteTexture } from '../utils/proceduralTextures';
import { universeAudio } from '../audio/UniverseAudioEngine';

interface UpsideDownOceanWorldProps {
  restored: boolean;
  onMessage: (msg: string | null) => void;
  onRestore: () => void;
  onEnterNextWorld: () => void;
  onActionCue?: (cue: WorldActionCue | null) => void;
}

export const UpsideDownOceanWorld: React.FC<UpsideDownOceanWorldProps> = ({
  restored,
  onMessage,
  onRestore,
  onEnterNextWorld,
  onActionCue
}) => {
  const [insideBubble, setInsideBubble] = useState(false);
  const [awakened, setAwakened] = useState(restored);

  const glowTex = useMemo(() => getGlowSpriteTexture(), []);
  const bubbleGroupRef = useRef<THREE.Group>(null);
  const bubbleSphereRef = useRef<THREE.Mesh>(null);
  const fishMeshRef = useRef<THREE.InstancedMesh>(null);
  const whaleRefs = useRef<(THREE.Group | null)[]>([]);
  const whaleTailRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bubbleParticlesRef = useRef<THREE.Points>(null);

  const awakeBlend = useRef(restored ? 1 : 0);
  const bubbleScaleRef = useRef(1);

  // Physically inspired upside-down ocean shader (Fresnel + caustics + rainbow dispersion)
  const oceanShaderMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uAwake: { value: restored ? 1 : 0 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        void main() {
          vUv = uv;
          vec3 pos = position;
          float w1 = sin(pos.x * 0.16 + uTime * 1.1) * 0.75;
          float w2 = cos(pos.y * 0.21 - uTime * 0.9) * 0.65;
          float w3 = sin((pos.x + pos.y) * 0.12 + uTime * 1.5) * 0.45;
          pos.z += w1 + w2 + w3;

          float dx = cos(pos.x * 0.16 + uTime * 1.1) * 0.16 * 0.75 + cos((pos.x + pos.y) * 0.12 + uTime * 1.5) * 0.12 * 0.45;
          float dy = -sin(pos.y * 0.21 - uTime * 0.9) * 0.21 * 0.65 + cos((pos.x + pos.y) * 0.12 + uTime * 1.5) * 0.12 * 0.45;
          vec3 n = normalize(vec3(-dx, -dy, 1.0));

          vNormal = normalize(normalMatrix * n);
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uAwake;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.4);

          // Caustic shimmer & rainbow refraction
          float c1 = sin(vWorldPos.x * 0.45 + uTime * 1.6) * cos(vWorldPos.z * 0.45 - uTime * 1.3);
          float c2 = sin((vWorldPos.x - vWorldPos.z) * 0.32 + uTime * 2.1);
          float caustic = pow(max(0.0, (c1 + c2) * 0.5 + 0.35), 2.5);

          vec3 deepSea = vec3(0.04, 0.22, 0.45);
          vec3 tealAqua = vec3(0.18, 0.78, 0.88);
          vec3 rainbow = vec3(
            0.55 + 0.45 * sin(fresnel * 5.0 + uTime * 0.6),
            0.65 + 0.35 * sin(fresnel * 5.0 + 2.1 + uTime * 0.6),
            0.85 + 0.15 * sin(fresnel * 5.0 + 4.2 + uTime * 0.6)
          );
          vec3 goldGlow = vec3(1.0, 0.85, 0.48);

          vec3 base = mix(deepSea, tealAqua, fresnel * 0.75 + caustic * 0.35);
          base = mix(base, rainbow, fresnel * 0.42);
          base += goldGlow * caustic * (0.18 + uAwake * 0.65);

          float distFade = 1.0 - smoothstep(32.0, 58.0, length(vWorldPos.xz));
          gl_FragColor = vec4(base, (0.66 + fresnel * 0.28) * distFade);
        }
      `
    });
  }, [restored]);

  // Upward-flowing waterfall shader
  const upwardFallMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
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
          // Upward motion: subtract uTime from vUv.y
          float flow = sin((vUv.y * 12.0 - uTime * 3.4) * 3.14159) * 0.5 + 0.5;
          float ribs = sin(vUv.x * 24.0) * 0.5 + 0.5;
          float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          vec3 col = mix(vec3(0.32, 0.88, 0.96), vec3(1.0, 0.88, 0.58), flow * uAwake * 0.65);
          float alpha = edge * (0.28 + flow * 0.45 + ribs * 0.15) * (0.65 + uAwake * 0.45);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }, [restored]);

  // School of 140 fish data
  const fishData = useMemo(() => {
    return Array.from({ length: 140 }).map((_, i) => ({
      radius: 10 + (i % 7) * 3.2,
      height: 15.5 + (i % 5) * 1.4,
      speed: 0.18 + (i % 6) * 0.035,
      offset: (i / 140) * Math.PI * 2 * 3,
      scale: 0.22 + (i % 4) * 0.06
    }));
  }, []);

  const dummyObj = useMemo(() => new THREE.Object3D(), []);

  // Floating sky-bubbles particles
  const bubblesGeo = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 62;
      pos[i * 3 + 1] = -6 + Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 62;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      oceanShaderMat.dispose();
      upwardFallMat.dispose();
      bubblesGeo.dispose();
    };
  }, [oceanShaderMat, upwardFallMat, bubblesGeo]);

  const handleTouchBubble = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (!insideBubble) {
      universeAudio.playGlassChime(740, 0.14, 2.2);
      setInsideBubble(true);
      onMessage('Even the smallest moments can hold the biggest happiness.');
    }
  };

  const handleCollectFragment = () => {
    if (!insideBubble) {
      setInsideBubble(true);
      onMessage('Even the smallest moments can hold the biggest happiness.');
      return;
    }
    if (!awakened) {
      setAwakened(true);
      universeAudio.playWhaleCall();
      onRestore();
    }
  };

  useEffect(() => {
    if (!onActionCue) return;
    if (awakened) {
      onActionCue(null);
    } else if (!insideBubble) {
      onActionCue({
        label: 'Enter Memory Bubble',
        trigger: () => handleTouchBubble()
      });
    } else {
      onActionCue({
        label: 'Collect Dream Fragment',
        trigger: handleCollectFragment
      });
    }
    return () => onActionCue(null);
  }, [awakened, insideBubble, onActionCue]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (awakened) {
      awakeBlend.current = THREE.MathUtils.lerp(awakeBlend.current, 1, dt * 1.2);
    }

    oceanShaderMat.uniforms.uTime.value = t;
    oceanShaderMat.uniforms.uAwake.value = awakeBlend.current;
    upwardFallMat.uniforms.uTime.value = t;
    upwardFallMat.uniforms.uAwake.value = awakeBlend.current;

    // Expand memory bubble dramatically when Netraa enters it
    const targetBubbleScale = insideBubble ? (awakened ? 1.4 : 4.2) : 1.0;
    bubbleScaleRef.current = THREE.MathUtils.lerp(bubbleScaleRef.current, targetBubbleScale, dt * 2.2);
    if (bubbleGroupRef.current) {
      bubbleGroupRef.current.scale.setScalar(bubbleScaleRef.current);
      bubbleGroupRef.current.position.y = 1.6 + Math.sin(t * 1.1) * 0.25;
    }

    // Animate sky whales in graceful orbital arcs
    whaleRefs.current.forEach((w, idx) => {
      if (!w) return;
      const speed = 0.14 + idx * 0.04;
      const radius = 16 + idx * 7;
      const a = t * speed + idx * 2.1;
      const nx = Math.cos(a) * radius;
      const nz = Math.sin(a) * radius - 4;
      const ny = 10.5 + idx * 2.4 + Math.sin(t * 0.9 + idx) * 1.1;
      w.position.set(nx, ny, nz);
      w.rotation.y = -a;
      w.rotation.z = Math.sin(t * 0.9 + idx) * 0.08;

      const tail = whaleTailRefs.current[idx];
      if (tail) {
        tail.rotation.x = Math.sin(t * 2.6 + idx) * 0.35;
      }
    });

    // Update schooling fish instances
    if (fishMeshRef.current) {
      for (let i = 0; i < fishData.length; i++) {
        const f = fishData[i];
        const a = t * f.speed + f.offset;
        dummyObj.position.set(
          Math.cos(a) * f.radius,
          f.height + Math.sin(t * 1.5 + i) * 0.55,
          Math.sin(a) * f.radius - 4
        );
        dummyObj.rotation.set(0, -a, Math.sin(t * 4 + i) * 0.15);
        dummyObj.scale.set(f.scale, f.scale * 0.55, f.scale * 1.8);
        dummyObj.updateMatrix();
        fishMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      fishMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Rising bubbles
    if (bubbleParticlesRef.current) {
      const posAttr = bubbleParticlesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * (0.9 + (i % 3) * 0.35);
        if (y > 18) y = -6;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }
  });

  const camPos = useMemo<[number, number, number]>(() => {
    if (awakened) return [0, 3.2, 26];
    if (insideBubble) return [0, 1.8, 7.6];
    return [0, 2.2, 18.5];
  }, [insideBubble, awakened]);

  const camTarget = useMemo<[number, number, number]>(() => {
    if (insideBubble && !awakened) return [0, 1.6, 4.2];
    return [0, 5.5, -2];
  }, [insideBubble, awakened]);

  return (
    <>
      <color attach="background" args={[awakened ? '#0a223d' : '#08172c']} />
      <fogExp2 attach="fog" args={[awakened ? '#103554' : '#091b33', 0.011]} />

      <CinematicCameraRig
        position={camPos}
        target={camTarget}
        minDistance={3.5}
        maxDistance={44}
        lerpSpeed={1.6}
      />

      <ambientLight intensity={0.65} color="#8fe3ff" />
      <directionalLight position={[18, 28, 12]} intensity={2.2} color="#fff0c9" />
      <directionalLight position={[-15, -10, -10]} intensity={1.1} color="#4ad4ff" />
      <pointLight position={[0, 14, -4]} intensity={awakened ? 16 : 7} color="#5FE4E8" distance={55} />

      {/* ENORMOUS UPSIDE-DOWN OCEAN SUSPENDED OVERHEAD */}
      <group position={[0, 14.5, -4]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={oceanShaderMat}>
          <planeGeometry args={[120, 120, 96, 96]} />
        </mesh>
        {/* Transparent upper water volume */}
        <mesh position={[0, 5.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[120, 120]} />
          <meshBasicMaterial color="#12688c" transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>

        {/* Sunlit volumetric god-rays piercing downward from ocean */}
        {[-14, -4, 7, 16].map((rx, idx) => (
          <VolumetricBeam
            key={idx}
            position={[rx, -6.5, idx % 2 === 0 ? -4 : 3]}
            rotation={[0, 0, 0.14]}
            topRadius={1.4}
            bottomRadius={4.8}
            height={18}
            color={awakened ? '#ffe599' : '#7ae8ff'}
            opacity={awakened ? 0.26 : 0.14}
          />
        ))}
      </group>

      {/* Distant Mountain Valley Below */}
      <group position={[0, -13, -10]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[85, 48]} />
          <meshStandardMaterial color="#0b1d2e" roughness={0.92} metalness={0.08} />
        </mesh>
        {Array.from({ length: 16 }).map((_, i) => {
          const a = (i / 16) * Math.PI * 2;
          const r = 46 + (i % 3) * 8;
          const h = 14 + (i % 4) * 5;
          return (
            <mesh key={i} position={[Math.cos(a) * r, h * 0.4, Math.sin(a) * r]}>
              <coneGeometry args={[12 + (i % 3) * 3, h, 6]} />
              <meshStandardMaterial color="#10283f" roughness={0.9} />
            </mesh>
          );
        })}
      </group>

      {/* Floating Sky-Islands + Upward Waterfalls */}
      {[
        { pos: [-13, -2.5, -8] as [number, number, number], s: 1.25 },
        { pos: [14, -1.2, -10] as [number, number, number], s: 1.4 },
        { pos: [-6, -5.5, -18] as [number, number, number], s: 1.0 },
        { pos: [7, -4.5, 4] as [number, number, number], s: 0.9 }
      ].map((isl, idx) => (
        <group key={idx} position={isl.pos} scale={isl.s}>
          {/* Lush Island Top */}
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[3.4, 2.8, 0.7, 12]} />
            <meshStandardMaterial color="#216e63" roughness={0.78} />
          </mesh>
          {/* Rocky Underside */}
          <mesh position={[0, -1.8, 0]}>
            <coneGeometry args={[2.9, 3.8, 9]} />
            <meshStandardMaterial color="#25364a" roughness={0.9} />
          </mesh>
          {/* Waterfall flowing UPWARDS into the sky ocean */}
          <mesh position={[0, 8.2, 0]} material={upwardFallMat}>
            <planeGeometry args={[2.2, 16.5]} />
          </mesh>
        </group>
      ))}

      {/* Articulated Whales Swimming Through the Sky */}
      {[0, 1, 2].map((wIdx) => (
        <group
          key={wIdx}
          ref={(el) => {
            whaleRefs.current[wIdx] = el;
          }}
          scale={1.0 + wIdx * 0.28}
        >
          {/* Whale Body */}
          <mesh rotation={[0, Math.PI / 2, 0]} scale={[1, 0.75, 2.5]}>
            <sphereGeometry args={[1.1, 24, 24]} />
            <meshStandardMaterial
              color="#1b4f72"
              emissive={awakened ? '#5FE4E8' : '#1b5a7a'}
              emissiveIntensity={awakened ? 0.95 : 0.25}
              roughness={0.35}
              metalness={0.2}
            />
          </mesh>
          {/* Luminous belly stripes */}
          <mesh position={[0, -0.25, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.85, 0.45, 2.2]}>
            <sphereGeometry args={[1.05, 16, 16]} />
            <meshBasicMaterial color={awakened ? '#ffe599' : '#7ae8ff'} transparent opacity={0.45} />
          </mesh>
          {/* Pectoral Fins */}
          <mesh position={[0.4, -0.2, 1.3]} rotation={[0.4, 0.3, 0.2]}>
            <boxGeometry args={[0.9, 0.08, 1.6]} />
            <meshStandardMaterial color="#23658f" roughness={0.4} />
          </mesh>
          <mesh position={[0.4, -0.2, -1.3]} rotation={[-0.4, -0.3, 0.2]}>
            <boxGeometry args={[0.9, 0.08, 1.6]} />
            <meshStandardMaterial color="#23658f" roughness={0.4} />
          </mesh>
          {/* Tail Fluke */}
          <mesh
            ref={(el) => {
              whaleTailRefs.current[wIdx] = el;
            }}
            position={[-2.6, 0, 0]}
          >
            <boxGeometry args={[1.1, 0.12, 2.2]} />
            <meshStandardMaterial
              color="#297aa8"
              emissive={awakened ? '#5FE4E8' : '#000000'}
              emissiveIntensity={0.6}
            />
          </mesh>
          {/* Light stream trail when awakened */}
          {awakened && (
            <sprite position={[-3.5, 0, 0]} scale={[6.5, 2.2, 1]}>
              <spriteMaterial
                map={glowTex}
                color="#5FE4E8"
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          )}
        </group>
      ))}

      {/* Instanced School of Fish */}
      <instancedMesh ref={fishMeshRef} args={[undefined, undefined, fishData.length]}>
        <octahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial
          color="#79f2ff"
          emissive="#5FE4E8"
          emissiveIntensity={awakened ? 1.2 : 0.45}
          metalness={0.7}
          roughness={0.2}
        />
      </instancedMesh>

      {/* GIANT GLOWING MEMORY BUBBLE + MINIATURE WORLD INSIDE */}
      <group ref={bubbleGroupRef} position={[0, 1.6, 4.2]}>
        {/* Refractive outer bubble membrane */}
        <mesh
          ref={bubbleSphereRef}
          raycast={insideBubble ? () => null : undefined}
          onClick={handleTouchBubble}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = insideBubble ? 'auto' : 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[2.1, 48, 48]} />
          <meshPhysicalMaterial
            color="#a8f5ff"
            roughness={0.05}
            metalness={0.05}
            transmission={0.86}
            thickness={0.8}
            ior={1.38}
            iridescence={1}
            iridescenceIOR={1.33}
            transparent
            opacity={insideBubble ? 0.24 : 0.72}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Miniature coral / sea-garden inside the bubble */}
        <group position={[0, -0.85, 0]} scale={0.48}>
          <mesh>
            <cylinderGeometry args={[1.8, 1.1, 0.6, 16]} />
            <meshStandardMaterial color="#1d6d7a" roughness={0.6} />
          </mesh>
          {[-0.8, 0.6, 0.0].map((cx, idx) => (
            <mesh key={idx} position={[cx, 0.7, (idx - 1) * 0.4]}>
              <coneGeometry args={[0.28, 1.2, 8]} />
              <meshStandardMaterial
                color={idx === 1 ? '#ff94c2' : '#5fe4e8'}
                emissive={idx === 1 ? '#ff94c2' : '#5fe4e8'}
                emissiveIntensity={0.9}
              />
            </mesh>
          ))}
        </group>

        {/* Collectible Dream Fragment inside the bubble */}
        <DreamFragment
          position={[0, 0.15, 0]}
          color="#5FE4E8"
          secondaryColor="#FFE79E"
          scale={insideBubble ? 0.45 : 0.6}
          awakened={awakened}
          ascending={awakened}
          onActivate={handleCollectFragment}
        />
      </group>

      {/* Portal / Light Trail to World 3 once restored */}
      {awakened && (
        <group
          position={[0, 3.8, 11.5]}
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
            <torusGeometry args={[1.45, 0.08, 16, 64]} />
            <meshBasicMaterial color="#49E69B" toneMapped={false} />
          </mesh>
          <mesh>
            <circleGeometry args={[1.38, 48]} />
            <meshBasicMaterial color="#49E69B" transparent opacity={0.22} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Floating Ascending Bubbles */}
      <points ref={bubbleParticlesRef} geometry={bubblesGeo}>
        <pointsMaterial
          map={glowTex}
          color={awakened ? '#b8fff9' : '#6ed6f0'}
          size={0.34}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </>
  );
};
