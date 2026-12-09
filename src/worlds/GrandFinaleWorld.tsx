import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from '../components/three/CinematicCameraRig';
import { getGlowSpriteTexture } from '../utils/proceduralTextures';

interface GrandFinaleWorldProps {
  stage: number; // 0: converge, 1: five world spheres, 2: celestial planet reveal, 3: approach for letter
  letterOpen: boolean;
}

export const GrandFinaleWorld: React.FC<GrandFinaleWorldProps> = ({ stage, letterOpen }) => {
  const glowTex = useMemo(() => getGlowSpriteTexture(), []);
  const spheresGroupRef = useRef<THREE.Group>(null);
  const planetShellRef = useRef<THREE.Group>(null);
  const beaconLightRef = useRef<THREE.Sprite>(null);

  const planetRevealBlend = useRef(stage >= 2 ? 1 : 0);
  const convergeBlend = useRef(stage >= 1 ? 1 : 0);

  // Transparent Celestial Planet Fresnel / Aurora Shell Shader
  const celestialShellMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uReveal;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec2 vUv;

        void main() {
          float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.3);
          float aurora = sin(vUv.x * 18.0 + uTime * 0.45) * cos(vUv.y * 12.0 - uTime * 0.35);
          vec3 gold = vec3(0.98, 0.82, 0.45);
          vec3 violet = vec3(0.65, 0.54, 0.98);
          vec3 cyan = vec3(0.37, 0.89, 0.91);

          vec3 col = mix(violet, cyan, aurora * 0.5 + 0.5);
          col = mix(col, gold, fresnel * 0.65);

          float alpha = (0.08 + fresnel * 0.72 + max(0.0, aurora) * 0.08) * uReveal;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }, []);

  // Rich starfield around the reborn universe
  const starGeo = useMemo(() => {
    const count = 3500;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 34 + Math.random() * 130;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  // 5 Living Worlds inside the Celestial Planet
  const worldSpheres = useMemo(
    () => [
      { name: 'City', color: '#F3C969', accent: '#6BA8FF', angle: 0, yOffset: 0.4 },
      { name: 'Ocean', color: '#5FE4E8', accent: '#FFE29A', angle: (Math.PI * 2) / 5, yOffset: -0.7 },
      { name: 'Forest', color: '#49E69B', accent: '#FFE68A', angle: ((Math.PI * 2) / 5) * 2, yOffset: 0.8 },
      { name: 'Machines', color: '#E89268', accent: '#B58DFF', angle: ((Math.PI * 2) / 5) * 3, yOffset: -0.5 },
      { name: 'Star', color: '#FFE599', accent: '#A78BFA', angle: ((Math.PI * 2) / 5) * 4, yOffset: 0.2 }
    ],
    []
  );

  // Energy connection arcs between the 5 worlds
  const connectionTubes = useMemo(() => {
    const tubes: THREE.TubeGeometry[] = [];
    const radius = 5.4;
    for (let i = 0; i < 5; i++) {
      const wA = worldSpheres[i];
      const wB = worldSpheres[(i + 1) % 5];
      const pA = new THREE.Vector3(Math.cos(wA.angle) * radius, wA.yOffset, Math.sin(wA.angle) * radius);
      const pB = new THREE.Vector3(Math.cos(wB.angle) * radius, wB.yOffset, Math.sin(wB.angle) * radius);
      const mid = pA.clone().add(pB).multiplyScalar(0.5).add(new THREE.Vector3(0, 1.4, 0));
      const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
      tubes.push(new THREE.TubeGeometry(curve, 24, 0.055, 8, false));
    }
    return tubes;
  }, [worldSpheres]);

  useEffect(() => {
    return () => {
      celestialShellMat.dispose();
      starGeo.dispose();
      connectionTubes.forEach((t) => t.dispose());
    };
  }, [celestialShellMat, starGeo, connectionTubes]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    convergeBlend.current = THREE.MathUtils.lerp(convergeBlend.current, stage >= 1 ? 1 : 0.25, dt * 1.4);
    planetRevealBlend.current = THREE.MathUtils.lerp(planetRevealBlend.current, stage >= 2 ? 1 : 0, dt * 0.9);

    celestialShellMat.uniforms.uTime.value = t;
    celestialShellMat.uniforms.uReveal.value = planetRevealBlend.current;

    if (spheresGroupRef.current) {
      spheresGroupRef.current.rotation.y += dt * 0.22;
      const spread = stage === 0 ? 0.35 : 1.0;
      spheresGroupRef.current.scale.lerp(new THREE.Vector3(spread, spread, spread), dt * 1.4);
    }

    if (planetShellRef.current) {
      planetShellRef.current.rotation.y -= dt * 0.08;
      planetShellRef.current.visible = planetRevealBlend.current > 0.02;
    }

    if (beaconLightRef.current) {
      const approach = stage >= 3 || letterOpen ? 1 : 0;
      const s = THREE.MathUtils.lerp(beaconLightRef.current.scale.x, approach ? 7.5 : 2.2, dt * 1.5);
      beaconLightRef.current.scale.set(s, s, 1);
    }
  });

  const camPos = useMemo<[number, number, number]>(() => {
    if (letterOpen || stage >= 3) return [0, 2.5, 16.5];
    if (stage >= 2) return [0, 7.5, 31.5];
    if (stage >= 1) return [0, 5.2, 22.0];
    return [0, 2.2, 13.5];
  }, [stage, letterOpen]);

  return (
    <>
      <color attach="background" args={['#040612']} />
      <fogExp2 attach="fog" args={['#050817', 0.0045]} />

      <CinematicCameraRig
        position={camPos}
        target={[0, 0, 0]}
        minDistance={12}
        maxDistance={48}
        autoRotateSpeed={stage >= 2 && !letterOpen ? 0.45 : 0.2}
        lerpSpeed={0.9}
      />

      <ambientLight intensity={0.65} color="#cbd8ff" />
      <directionalLight position={[22, 18, 24]} intensity={2.2} color="#ffe3a8" />
      <directionalLight position={[-20, -14, -18]} intensity={1.1} color="#8c6eff" />
      <pointLight position={[0, 0, 0]} intensity={16} color="#ffd984" distance={60} />

      {/* Full reborn starfield */}
      <points geometry={starGeo}>
        <pointsMaterial
          map={glowTex}
          color="#fff1d6"
          size={0.42}
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* FIVE LIVING WORLDS ORBITING & INTERCONNECTED INSIDE */}
      <group ref={spheresGroupRef}>
        {/* Central Radiant Heart */}
        <mesh>
          <sphereGeometry args={[1.05, 32, 32]} />
          <meshBasicMaterial color="#fff3cf" toneMapped={false} />
        </mesh>
        <sprite ref={beaconLightRef} scale={[3.5, 3.5, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#F3C969"
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        {worldSpheres.map((w, idx) => {
          const r = 5.4;
          const pos: [number, number, number] = [Math.cos(w.angle) * r, w.yOffset, Math.sin(w.angle) * r];
          return (
            <group key={w.name} position={pos}>
              {/* Outer World Bubble */}
              <mesh>
                <sphereGeometry args={[1.65, 32, 32]} />
                <meshPhysicalMaterial
                  color={w.color}
                  emissive={w.color}
                  emissiveIntensity={0.45}
                  roughness={0.12}
                  metalness={0.15}
                  transmission={0.62}
                  thickness={0.8}
                  transparent
                  opacity={0.82}
                />
              </mesh>
              {/* Miniature living core inside each sphere */}
              <mesh scale={0.58}>
                <icosahedronGeometry args={[1.2, 1]} />
                <meshStandardMaterial
                  color={w.accent}
                  emissive={w.color}
                  emissiveIntensity={1.6}
                  wireframe={idx === 3}
                />
              </mesh>
              {/* Delicate World Ring */}
              <mesh rotation={[Math.PI / 2.6, idx * 0.4, 0]}>
                <torusGeometry args={[2.1, 0.03, 12, 48]} />
                <meshBasicMaterial color={w.color} transparent opacity={0.75} />
              </mesh>
              <sprite scale={[4.8, 4.8, 1]}>
                <spriteMaterial
                  map={glowTex}
                  color={w.color}
                  transparent
                  opacity={0.48}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            </group>
          );
        })}

        {/* Interconnecting Energy Threads */}
        {stage >= 1 &&
          connectionTubes.map((tube, idx) => (
            <mesh key={idx} geometry={tube}>
              <meshBasicMaterial
                color="#ffe49e"
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
      </group>

      {/* GIGANTIC TRANSPARENT CELESTIAL PLANET CONTAINING THE ENTIRE UNIVERSE */}
      <group ref={planetShellRef} visible={false}>
        {/* Refractive Transparent Glass Planet Shell */}
        <mesh>
          <sphereGeometry args={[10.8, 64, 64]} />
          <meshPhysicalMaterial
            color="#a9c6ff"
            roughness={0.05}
            metalness={0.08}
            transmission={0.9}
            thickness={1.6}
            ior={1.45}
            iridescence={0.85}
            iridescenceIOR={1.35}
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Atmospheric Aurora Rim Shader */}
        <mesh scale={1.03} material={celestialShellMat}>
          <sphereGeometry args={[10.8, 64, 64]} />
        </mesh>

        {/* Celestial Orbital Filigree Rings */}
        <mesh rotation={[Math.PI / 2.35, 0.28, 0]}>
          <torusGeometry args={[13.8, 0.08, 16, 128]} />
          <meshStandardMaterial
            color="#f3c969"
            emissive="#f3c969"
            emissiveIntensity={0.85}
            metalness={0.95}
            roughness={0.18}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 3.1, -0.42, 0.2]}>
          <torusGeometry args={[15.4, 0.045, 16, 128]} />
          <meshStandardMaterial
            color="#A78BFA"
            emissive="#A78BFA"
            emissiveIntensity={0.75}
            metalness={0.9}
            roughness={0.22}
          />
        </mesh>
      </group>
    </>
  );
};
