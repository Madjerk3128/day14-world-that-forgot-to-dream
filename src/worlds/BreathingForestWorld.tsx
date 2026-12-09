import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { DreamFragment } from '../components/three/DreamFragment';
import { VolumetricBeam } from '../components/three/VolumetricBeam';
import { WorldActionCue } from '../types/universe';
import { getAncientBarkTextures, getGlowSpriteTexture } from '../utils/proceduralTextures';
import { universeAudio } from '../audio/UniverseAudioEngine';

interface BreathingForestWorldProps {
  restored: boolean;
  onMessage: (msg: string | null) => void;
  onRestore: () => void;
  onEnterNextWorld: () => void;
  onActionCue?: (cue: WorldActionCue | null) => void;
}

export const BreathingForestWorld: React.FC<BreathingForestWorldProps> = ({
  restored,
  onMessage,
  onRestore,
  onEnterNextWorld,
  onActionCue
}) => {
  const [guided, setGuided] = useState(restored);
  const [awakened, setAwakened] = useState(restored);
  const awakeRef = useRef(restored ? 1 : 0);

  const barkTex = useMemo(() => getAncientBarkTextures(), []);
  const glowTex = useMemo(() => getGlowSpriteTexture(), []);

  const wispRef = useRef<THREE.Group>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const butterfliesRef = useRef<(THREE.Group | null)[]>([]);
  const flowerGroupsRef = useRef<(THREE.Group | null)[]>([]);
  const pointerWorld = useRef(new THREE.Vector3(0, 0.5, 4));
  const pollenRef = useRef<THREE.Points>(null);

  // Twisting root tubes for the Central Ancient Mother Tree
  const rootGeometries = useMemo(() => {
    const curves: THREE.TubeGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 1.1, 2.8, Math.sin(a) * 1.1),
        new THREE.Vector3(Math.cos(a + 0.2) * 2.5, 0.9, Math.sin(a + 0.2) * 2.5),
        new THREE.Vector3(Math.cos(a - 0.15) * 4.8, 0.15, Math.sin(a - 0.15) * 4.8),
        new THREE.Vector3(Math.cos(a) * 7.2, -0.35, Math.sin(a) * 7.2)
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      curves.push(new THREE.TubeGeometry(curve, 24, 0.34, 8, false));
    }
    return curves;
  }, []);

  // Surrounding gigantic ancient trees
  const surroundingTrees = useMemo(() => {
    const trees: { pos: [number, number, number]; h: number; r: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 14 + (i % 3) * 5.5;
      // Keep camera sightline open
      if (Math.sin(a) > 0.78 && dist < 21) continue;
      trees.push({
        pos: [Math.cos(a) * dist, -0.5, Math.sin(a) * dist - 4],
        h: 14 + (i % 4) * 4,
        r: 0.9 + (i % 3) * 0.35
      });
    }
    return trees;
  }, []);

  // Grass blades data (1200 reactive blades)
  const grassData = useMemo(() => {
    const arr: { x: number; z: number; h: number; phase: number }[] = [];
    for (let i = 0; i < 1200; i++) {
      const r = 2.4 + Math.sqrt(Math.random()) * 20;
      const a = Math.random() * Math.PI * 2;
      arr.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r - 3,
        h: 0.45 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2
      });
    }
    return arr;
  }, []);

  // Interactive flowers
  const flowers = useMemo(() => {
    return Array.from({ length: 24 }).map((_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const r = 4.5 + (i % 4) * 2.4;
      return {
        pos: [Math.cos(a) * r, 0.05, Math.sin(a) * r - 3] as [number, number, number],
        color: i % 3 === 0 ? '#49E69B' : i % 3 === 1 ? '#FFE58F' : '#85E8FF'
      };
    });
  }, []);

  // Butterflies
  const butterflies = useMemo(() => {
    return Array.from({ length: 18 }).map((_, i) => ({
      offset: i * 1.3,
      radius: 3 + (i % 5) * 1.8,
      height: 1.5 + (i % 4) * 1.1,
      color: i % 2 === 0 ? '#79ffd2' : '#ffe699'
    }));
  }, []);

  // Reflective Stream Shader
  const streamMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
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
          float ripple = sin(vUv.y * 28.0 - uTime * 2.4) * 0.5 + 0.5;
          float shimmer = sin(vUv.x * 16.0 + uTime * 1.6) * 0.5 + 0.5;
          vec3 darkWater = vec3(0.05, 0.16, 0.22);
          vec3 glowWater = mix(vec3(0.16, 0.72, 0.65), vec3(0.95, 0.88, 0.55), ripple * 0.45);
          vec3 col = mix(darkWater, glowWater, 0.35 + uAwake * 0.55) + shimmer * 0.18;
          float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          gl_FragColor = vec4(col, edge * 0.82);
        }
      `
    });
  }, [restored]);

  // Pollen cloud
  const pollenGeo = useMemo(() => {
    const count = 650;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = 0.3 + Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 44 - 3;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    return () => {
      rootGeometries.forEach((g) => g.dispose());
      streamMat.dispose();
      pollenGeo.dispose();
    };
  }, [rootGeometries, streamMat, pollenGeo]);

  const handleGuideClick = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    setGuided(true);
    universeAudio.playGlassChime(659.25, 0.12, 2.2);
  };

  const handleRestoreTree = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation();
    if (awakened) return;
    setGuided(true);
    setAwakened(true);
    onMessage('Never stop growing, even when nobody sees how hard you are trying.');
    onRestore();
  };

  useEffect(() => {
    if (!onActionCue) return;
    if (awakened) {
      onActionCue(null);
    } else if (!guided) {
      onActionCue({
        label: 'Follow the Glowing Wisp',
        trigger: () => handleGuideClick()
      });
    } else {
      onActionCue({
        label: 'Restore Ancient Tree',
        trigger: () => handleRestoreTree()
      });
    }
    return () => onActionCue(null);
  }, [awakened, guided, onActionCue]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (awakened) {
      awakeRef.current = THREE.MathUtils.lerp(awakeRef.current, 1, dt * 1.1);
    }

    streamMat.uniforms.uTime.value = t;
    streamMat.uniforms.uAwake.value = awakeRef.current;

    // Update world pointer proxy on ground plane
    pointerWorld.current.set(state.pointer.x * 12, 0.5, -3 + state.pointer.y * 8);

    // Guiding glowing forest creature
    if (wispRef.current) {
      const targetPos = guided
        ? new THREE.Vector3(0, 1.9 + Math.sin(t * 2.5) * 0.25, -2.2)
        : new THREE.Vector3(Math.sin(t * 0.9) * 2.8, 1.8 + Math.sin(t * 2.2) * 0.3, 4.5 + Math.cos(t * 0.9) * 1.4);
      wispRef.current.position.lerp(targetPos, dt * 2.2);
    }

    // Reactive swaying grass
    if (grassRef.current) {
      for (let i = 0; i < grassData.length; i++) {
        const g = grassData[i];
        const dx = g.x - pointerWorld.current.x;
        const dz = g.z - pointerWorld.current.z;
        const distSq = dx * dx + dz * dz;
        const push = distSq < 9 ? (1 - distSq / 9) * 0.45 : 0;
        const swayX = Math.sin(t * 1.8 + g.phase) * 0.16 + push * Math.sign(dx);
        const swayZ = Math.cos(t * 1.5 + g.phase) * 0.12 + push * Math.sign(dz);
        dummy.position.set(g.x, g.h * 0.5, g.z);
        dummy.rotation.set(swayZ, g.phase, swayX);
        dummy.scale.set(1, g.h, 1);
        dummy.updateMatrix();
        grassRef.current.setMatrixAt(i, dummy.matrix);
      }
      grassRef.current.instanceMatrix.needsUpdate = true;
    }

    // Flowers open when Netraa's light approaches or when awakened
    flowerGroupsRef.current.forEach((fg, idx) => {
      if (!fg) return;
      const fp = flowers[idx].pos;
      const near = Math.hypot(fp[0] - pointerWorld.current.x, fp[2] - pointerWorld.current.z) < 5.5;
      const openFactor = awakened ? 1.35 : near ? 1.2 : 0.55;
      fg.scale.lerp(new THREE.Vector3(openFactor, openFactor, openFactor), dt * 4);
      fg.rotation.y += dt * 0.3;
    });

    // Butterflies flutter gently around Netraa's pointer & awakened canopy
    butterfliesRef.current.forEach((bf, idx) => {
      if (!bf) return;
      const spec = butterflies[idx];
      const a = t * 0.75 + spec.offset;
      const centerX = awakened ? 0 : pointerWorld.current.x * 0.4;
      const centerZ = awakened ? -4 : pointerWorld.current.z * 0.4;
      bf.position.set(
        centerX + Math.cos(a) * spec.radius,
        spec.height + Math.sin(t * 2.2 + idx) * 0.45 + awakeRef.current * 1.5,
        centerZ + Math.sin(a) * spec.radius
      );
      bf.rotation.y = -a;
      // Flap wings
      const leftWing = bf.children[0];
      const rightWing = bf.children[1];
      const flap = Math.sin(t * 14 + idx) * 0.7;
      if (leftWing) leftWing.rotation.z = flap;
      if (rightWing) rightWing.rotation.z = -flap;
    });

    if (pollenRef.current) {
      pollenRef.current.rotation.y += dt * 0.03;
    }
  });

  const camPos = useMemo<[number, number, number]>(() => {
    if (awakened) return [0, 5.2, 20.5];
    if (guided) return [0, 3.2, 12.2];
    return [0, 3.6, 17.5];
  }, [guided, awakened]);

  return (
    <>
      <color attach="background" args={[awakened ? '#071b16' : '#050c0e']} />
      <fogExp2 attach="fog" args={[awakened ? '#0b261e' : '#061114', 0.022]} />

      <CinematicCameraRig
        position={camPos}
        target={[0, 3.0, -4]}
        minDistance={6}
        maxDistance={34}
        maxPolarAngle={Math.PI * 0.52}
        lerpSpeed={1.5}
      />

      <ambientLight intensity={awakened ? 0.72 : 0.28} color={awakened ? '#a8ffda' : '#4a7a78'} />
      <directionalLight position={[14, 24, 10]} intensity={awakened ? 2.1 : 0.85} color="#ffe7a6" castShadow />
      <pointLight position={[0, 4.5, -4]} intensity={awakened ? 20 : 3.2} color="#49E69B" distance={42} />

      {/* Mossy Forest Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[55, 48]} />
        <meshStandardMaterial color="#0b1f18" roughness={0.95} metalness={0.04} />
      </mesh>

      {/* Reflective Winding Stream */}
      <mesh position={[5.8, 0.03, 0]} rotation={[-Math.PI / 2, 0, -0.25]} material={streamMat}>
        <planeGeometry args={[3.4, 52, 8, 32]} />
      </mesh>

      {/* Natural Stepping Stones */}
      {[-5, -2, 1, 4, 7].map((z, idx) => (
        <mesh key={idx} position={[(idx % 2 === 0 ? -0.4 : 0.5), 0.06, z]} receiveShadow>
          <cylinderGeometry args={[0.75, 0.9, 0.14, 8]} />
          <meshStandardMaterial color="#273d36" roughness={0.88} />
        </mesh>
      ))}

      {/* Sunbeams slicing through misty forest */}
      {[-6, 0, 7].map((bx, i) => (
        <VolumetricBeam
          key={i}
          position={[bx, 9, -4 + i * 2]}
          rotation={[0.1, 0, -0.24]}
          topRadius={0.9}
          bottomRadius={3.6}
          height={20}
          color={awakened ? '#b6ffd9' : '#6ec2a8'}
          opacity={awakened ? 0.24 : 0.12}
        />
      ))}

      {/* CENTRAL GIGANTIC ANCIENT TREE */}
      <group
        position={[0, 0, -4]}
        onClick={handleRestoreTree}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = awakened ? 'auto' : 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Main Gnarled Trunk */}
        <mesh position={[0, 5.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.25, 2.35, 11.5, 14]} />
          <meshStandardMaterial
            color={awakened ? '#5c4b3b' : '#2a2421'}
            map={barkTex.map}
            normalMap={barkTex.normalMap}
            normalScale={new THREE.Vector2(1.8, 1.8)}
            roughnessMap={barkTex.roughnessMap}
            emissive="#2ee69a"
            emissiveIntensity={awakened ? 0.35 : 0.02}
            roughness={0.88}
          />
        </mesh>

        {/* Massive Twisting Roots */}
        {rootGeometries.map((geo, idx) => (
          <mesh key={idx} geometry={geo} castShadow receiveShadow>
            <meshStandardMaterial
              color={awakened ? '#4e634e' : '#24211f'}
              map={barkTex.map}
              normalMap={barkTex.normalMap}
              emissive="#49E69B"
              emissiveIntensity={awakened ? 0.85 : 0.05}
              roughness={0.82}
            />
          </mesh>
        ))}

        {/* Radiant Canopy Blossoms */}
        {[
          [0, 11.5, 0, 4.6],
          [-2.8, 10.2, 1.5, 3.2],
          [3.1, 10.4, -1.1, 3.4],
          [0.5, 12.6, -2.2, 3.0]
        ].map(([cx, cy, cz, cr], idx) => (
          <mesh key={idx} position={[cx, cy, cz]}>
            <icosahedronGeometry args={[cr, 2]} />
            <meshStandardMaterial
              color={awakened ? '#2fd18a' : '#132620'}
              emissive={awakened ? '#49E69B' : '#0b221a'}
              emissiveIntensity={awakened ? 0.95 : 0.08}
              roughness={0.75}
            />
          </mesh>
        ))}

        {/* Root Heart Activation Crystal */}
        <mesh position={[0, 1.35, 1.8]}>
          <octahedronGeometry args={[0.55, 1]} />
          <meshStandardMaterial
            color="#49E69B"
            emissive="#49E69B"
            emissiveIntensity={awakened ? 2.5 : 1.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Surrounding Gigantic Ancient Trees */}
      {surroundingTrees.map((tree, idx) => (
        <group key={idx} position={tree.pos}>
          <mesh position={[0, tree.h * 0.5, 0]} castShadow>
            <cylinderGeometry args={[tree.r * 0.65, tree.r, tree.h, 10]} />
            <meshStandardMaterial
              map={barkTex.map}
              normalMap={barkTex.normalMap}
              roughnessMap={barkTex.roughnessMap}
              color="#3a332e"
              roughness={0.9}
            />
          </mesh>
          <mesh position={[0, tree.h, 0]}>
            <dodecahedronGeometry args={[tree.r * 3.8, 1]} />
            <meshStandardMaterial
              color={awakened ? '#1e5c45' : '#0f221d'}
              emissive="#39d48b"
              emissiveIntensity={awakened ? 0.35 : 0.04}
              roughness={0.85}
            />
          </mesh>
        </group>
      ))}

      {/* Bioluminescent Mushroom Clusters */}
      {[
        [-3.6, 0.1, 2.2],
        [3.4, 0.1, 1.4],
        [-5.2, 0.1, -1.8],
        [4.5, 0.1, -5.2]
      ].map((mp, idx) => (
        <group key={idx} position={mp as [number, number, number]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.08, 0.11, 0.5, 8]} />
            <meshStandardMaterial color="#d4f5ea" />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <sphereGeometry args={[0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial
              color="#49E69B"
              emissive="#49E69B"
              emissiveIntensity={awakened ? 2.0 : 0.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Reactive Instanced Grass */}
      <instancedMesh ref={grassRef} args={[undefined, undefined, grassData.length]}>
        <coneGeometry args={[0.045, 0.9, 4]} />
        <meshStandardMaterial
          color={awakened ? '#34d18b' : '#184034'}
          emissive="#49E69B"
          emissiveIntensity={awakened ? 0.35 : 0.05}
          roughness={0.75}
        />
      </instancedMesh>

      {/* Interactive Opening Flowers */}
      {flowers.map((f, idx) => (
        <group
          key={idx}
          ref={(el) => {
            flowerGroupsRef.current[idx] = el;
          }}
          position={f.pos}
        >
          {[0, 1, 2, 3, 4].map((p) => {
            const pa = (p / 5) * Math.PI * 2;
            return (
              <mesh
                key={p}
                position={[Math.cos(pa) * 0.18, 0.16, Math.sin(pa) * 0.18]}
                rotation={[0.45, -pa, 0]}
              >
                <sphereGeometry args={[0.14, 8, 8]} />
                <meshStandardMaterial
                  color={f.color}
                  emissive={f.color}
                  emissiveIntensity={awakened ? 1.8 : 0.65}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* Translucent-Winged Butterflies */}
      {butterflies.map((b, idx) => (
        <group
          key={idx}
          ref={(el) => {
            butterfliesRef.current[idx] = el;
          }}
        >
          <mesh position={[-0.14, 0, 0]}>
            <planeGeometry args={[0.28, 0.2]} />
            <meshBasicMaterial
              color={b.color}
              transparent
              opacity={0.78}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh position={[0.14, 0, 0]}>
            <planeGeometry args={[0.28, 0.2]} />
            <meshBasicMaterial
              color={b.color}
              transparent
              opacity={0.78}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      ))}

      {/* Small Glowing Guiding Forest Wisp */}
      <group
        ref={wispRef}
        position={[0, 1.8, 4.5]}
        onClick={handleGuideClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshBasicMaterial color="#fff8d6" toneMapped={false} />
        </mesh>
        <sprite scale={[1.8, 1.8, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#49E69B"
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <pointLight color="#49E69B" intensity={3} distance={8} />
      </group>

      {/* Third Dream Fragment produced when tree awakens */}
      {awakened && (
        <DreamFragment
          position={[0, 4.2, -1.6]}
          color="#49E69B"
          secondaryColor="#FFF5B8"
          scale={0.95}
          awakened={true}
          ascending={false}
          onActivate={onEnterNextWorld}
        />
      )}

      {/* Portal Gate to World 4 */}
      {awakened && (
        <group
          position={[0, 2.8, 10.5]}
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
            <meshBasicMaterial color="#E89268" toneMapped={false} />
          </mesh>
          <mesh>
            <circleGeometry args={[1.38, 48]} />
            <meshBasicMaterial color="#E89268" transparent opacity={0.22} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Floating Pollen */}
      <points ref={pollenRef} geometry={pollenGeo}>
        <pointsMaterial
          map={glowTex}
          color={awakened ? '#baffdd' : '#6ec79c'}
          size={0.28}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </>
  );
};
