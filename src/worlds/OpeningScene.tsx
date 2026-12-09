import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { GearMesh } from '../components/three/GearMesh';
import {
  getClockDialTexture,
  getCrackedPlanetTextures,
  getGlowSpriteTexture
} from '../utils/proceduralTextures';

interface OpeningSceneProps {
  stage: number; // 0..4 narrative beats
  enteringPortal: boolean;
}

export const OpeningScene: React.FC<OpeningSceneProps> = ({ stage, enteringPortal }) => {
  const planetGroupRef = useRef<THREE.Group>(null);
  const debrisGroupRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const clockGroupRef = useRef<THREE.Group>(null);

  const planetTex = useMemo(() => getCrackedPlanetTextures(), []);
  const dialTex = useMemo(() => getClockDialTexture(), []);
  const glowTex = useMemo(() => getGlowSpriteTexture(), []);

  // Disappearing starfield shader
  const starField = useMemo(() => {
    const count = 2600;
    const positions = new Float32Array(count * 3);
    const fadeOffsets = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const r = 32 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      fadeOffsets[i] = Math.random();
      sizes[i] = 0.9 + Math.random() * 2.2;

      const warm = Math.random() > 0.6;
      colors[i * 3] = warm ? 1.0 : 0.72;
      colors[i * 3 + 1] = warm ? 0.88 : 0.85;
      colors[i * 3 + 2] = warm ? 0.68 : 1.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aOffset', new THREE.BufferAttribute(fadeOffsets, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uExtinguish: { value: 0 },
        uSprite: { value: glowTex }
      },
      vertexShader: `
        attribute float aOffset;
        attribute float aSize;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uExtinguish;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          float twinkle = 0.65 + 0.35 * sin(uTime * 1.4 + aOffset * 40.0);
          // Stars disappear one by one as uExtinguish progresses
          float survive = 1.0 - smoothstep(aOffset - 0.08, aOffset + 0.04, uExtinguish * 0.86);
          vAlpha = twinkle * survive;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (280.0 / -mvPosition.z) * (0.4 + 0.6 * survive);
          gl_Position = projectionMatrix * mvPosition;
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
  }, [glowTex]);

  // Broken floating landmasses around the planet
  const landmasses = useMemo(() => {
    const items: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number]; speed: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.2;
      const dist = 7.4 + (i % 4) * 1.25;
      const y = ((i % 5) - 2) * 1.55;
      items.push({
        pos: [Math.cos(angle) * dist, y, Math.sin(angle) * dist],
        rot: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI],
        scale: [0.45 + (i % 3) * 0.35, 0.25 + (i % 2) * 0.22, 0.5 + (i % 4) * 0.25],
        speed: 0.04 + (i % 5) * 0.012
      });
    }
    return items;
  }, []);

  // Atmospheric rim shader
  const atmosphereMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#5a86ff') },
        uGlow: { value: new THREE.Color('#f3c969') },
        uBoost: { value: 0 }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uGlow;
        uniform float uBoost;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(0.68 - dot(vNormal, vViewDir), 3.2);
          vec3 col = mix(uColor, uGlow, uBoost * 0.55);
          gl_FragColor = vec4(col, clamp(rim * (0.85 + uBoost * 0.5), 0.0, 0.9));
        }
      `
    });
  }, []);

  useEffect(() => {
    return () => {
      starField.geo.dispose();
      starField.mat.dispose();
      atmosphereMat.dispose();
    };
  }, [starField, atmosphereMat]);

  const cameraTargetPos = useMemo<[number, number, number]>(() => {
    if (enteringPortal) return [0, 1.2, 4.5];
    if (stage >= 3) return [2.5, 1.8, 17.5];
    if (stage >= 2) return [3.8, 2.2, 21.5];
    return [6.5, 3.0, 29.0];
  }, [stage, enteringPortal]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    starField.mat.uniforms.uTime.value = t;
    const extinguishTarget = stage >= 1 ? (stage >= 3 ? 0.72 : 0.55) : 0.12;
    starField.mat.uniforms.uExtinguish.value = THREE.MathUtils.lerp(
      starField.mat.uniforms.uExtinguish.value,
      extinguishTarget,
      delta * 0.5
    );

    atmosphereMat.uniforms.uBoost.value = THREE.MathUtils.lerp(
      atmosphereMat.uniforms.uBoost.value,
      stage >= 3 ? 1.0 : 0.15,
      delta * 1.4
    );

    if (planetGroupRef.current) {
      planetGroupRef.current.rotation.y += delta * 0.035;
    }
    if (debrisGroupRef.current) {
      debrisGroupRef.current.rotation.y -= delta * 0.055;
      debrisGroupRef.current.rotation.z = Math.sin(t * 0.12) * 0.08;
    }
    if (clockGroupRef.current) {
      clockGroupRef.current.position.y = 7.2 + Math.sin(t * 0.45) * 0.35;
    }

    // Sweeping beam of light when stage >= 2
    if (beamRef.current) {
      const activeBeam = stage >= 2;
      const mat = beamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, activeBeam ? 0.42 : 0.0, delta * 2.2);
      beamRef.current.position.x = THREE.MathUtils.lerp(
        beamRef.current.position.x,
        activeBeam ? 1.5 : -28,
        delta * 0.85
      );
      beamRef.current.rotation.z = -0.35 + Math.sin(t * 0.5) * 0.04;
    }
  });

  return (
    <>
      <color attach="background" args={['#020309']} />
      <fogExp2 attach="fog" args={['#030510', 0.0085]} />

      <CinematicCameraRig
        position={cameraTargetPos}
        target={[0, 1.0, 0]}
        minDistance={10}
        maxDistance={45}
        lerpSpeed={0.9}
        parallaxStrength={0.8}
      />

      <ambientLight intensity={0.22} color="#6b80b5" />
      <directionalLight position={[18, 12, 14]} intensity={1.9} color="#ffd8a8" castShadow />
      <directionalLight position={[-16, -8, -10]} intensity={0.85} color="#4d79ff" />
      <pointLight position={[0, 0, 0]} intensity={stage >= 3 ? 6 : 2.5} color="#f3c969" distance={26} />

      {/* Disappearing thousands of stars */}
      <points geometry={starField.geo} material={starField.mat} />

      {/* Floating cosmic dust motes */}
      <mesh>
        <sphereGeometry args={[0.02, 4, 4]} />
        <meshBasicMaterial visible={false} />
      </mesh>

      {/* Gigantic Broken Planet */}
      <group ref={planetGroupRef} position={[-1.5, -0.8, 0]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[5.4, 96, 96]} />
          <meshStandardMaterial
            map={planetTex.map}
            normalMap={planetTex.normalMap}
            normalScale={new THREE.Vector2(1.4, 1.4)}
            roughnessMap={planetTex.roughnessMap}
            emissiveMap={planetTex.emissiveMap}
            emissive="#ff9f43"
            emissiveIntensity={stage >= 3 ? 2.4 : 1.1}
            roughness={0.85}
            metalness={0.18}
          />
        </mesh>

        {/* Glowing inner core peeking between cracked crust */}
        <mesh scale={0.965}>
          <icosahedronGeometry args={[5.35, 3]} />
          <meshBasicMaterial color="#ffb347" wireframe transparent opacity={0.12} />
        </mesh>

        {/* Atmospheric depth rim */}
        <mesh scale={1.14} material={atmosphereMat}>
          <sphereGeometry args={[5.4, 64, 64]} />
        </mesh>

        {/* Broken Floating Landmasses */}
        <group ref={debrisGroupRef}>
          {landmasses.map((chunk, i) => (
            <mesh key={i} position={chunk.pos} rotation={chunk.rot} scale={chunk.scale} castShadow>
              <dodecahedronGeometry args={[1, 1]} />
              <meshStandardMaterial
                map={planetTex.map}
                normalMap={planetTex.normalMap}
                roughnessMap={planetTex.roughnessMap}
                emissiveMap={planetTex.emissiveMap}
                emissive="#ff9f43"
                emissiveIntensity={0.6}
                roughness={0.88}
                metalness={0.15}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Massive Frozen Celestial Clock in the distance */}
      <group ref={clockGroupRef} position={[12, 7.2, -24]} rotation={[0.15, -0.45, 0.08]}>
        <mesh>
          <circleGeometry args={[7.2, 64]} />
          <meshBasicMaterial
            map={dialTex}
            transparent
            opacity={0.78}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <GearMesh radius={7.8} thickness={0.35} teeth={36} spokes={8} color="#9f8245" emissive="#2a1d08" emissiveIntensity={0.3} />
        <GearMesh radius={4.2} thickness={0.25} teeth={24} spokes={6} position={[0, 0, -0.4]} color="#7e94b8" />
        {/* Frozen Clock Hands */}
        <mesh position={[0, 1.8, 0.25]} rotation={[0, 0, -0.3]}>
          <boxGeometry args={[0.18, 3.8, 0.1]} />
          <meshStandardMaterial color="#f3c969" emissive="#f3c969" emissiveIntensity={0.7} metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[1.4, -0.2, 0.28]} rotation={[0, 0, 1.35]}>
          <boxGeometry args={[0.12, 2.8, 0.1]} />
          <meshStandardMaterial color="#cfe2ff" emissive="#8cb8ff" emissiveIntensity={0.5} metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* Mysterious Sweeping Beam of Light */}
      <mesh ref={beamRef} position={[-28, 1.5, 4]} rotation={[0, 0, -0.35]}>
        <planeGeometry args={[54, 2.2]} />
        <meshBasicMaterial
          map={glowTex}
          color="#ffe399"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </>
  );
};
