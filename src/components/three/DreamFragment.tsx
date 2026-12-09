import React, { useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { getGlowSpriteTexture } from '../../utils/proceduralTextures';

interface DreamFragmentProps {
  position: [number, number, number];
  color: string;
  secondaryColor?: string;
  scale?: number;
  awakened?: boolean;
  ascending?: boolean;
  label?: string;
  onApproach?: () => void;
  onActivate?: () => void;
}

export const DreamFragment: React.FC<DreamFragmentProps> = ({
  position,
  color,
  secondaryColor = '#ffffff',
  scale = 1,
  awakened = false,
  ascending = false,
  onApproach,
  onActivate
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const spriteRef = useRef<THREE.Sprite>(null);
  const [hovered, setHovered] = useState(false);
  const approachFired = useRef(false);
  const ascendProgress = useRef(0);

  const glowTex = useMemo(() => getGlowSpriteTexture(), []);
  const basePos = useMemo(() => new THREE.Vector3(...position), [position]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (!groupRef.current) return;

    const bob = Math.sin(t * 1.9) * 0.22;
    if (ascending) {
      ascendProgress.current = Math.min(1, ascendProgress.current + delta * 0.35);
      const lift = Math.pow(ascendProgress.current, 1.5) * 16;
      groupRef.current.position.set(basePos.x, basePos.y + bob + lift, basePos.z);
    } else {
      ascendProgress.current = 0;
      groupRef.current.position.set(basePos.x, basePos.y + bob, basePos.z);
    }

    // Proximity check from pointer / camera ray
    const distToCam = state.camera.position.distanceTo(groupRef.current.position);
    if (!approachFired.current && (hovered || distToCam < 11)) {
      if (hovered && onApproach) {
        approachFired.current = true;
        onApproach();
      }
    }

    const boost = hovered || awakened ? 1.35 : 1.0;
    const targetScale = scale * (hovered ? 1.16 : 1.0) * (ascending ? 1.25 : 1.0);
    groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);

    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.9 * boost;
      coreRef.current.rotation.x = Math.sin(t * 0.8) * 0.25;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.7 * boost;
      ring1Ref.current.rotation.x += delta * 0.45 * boost;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y -= delta * 0.85 * boost;
      ring2Ref.current.rotation.z -= delta * 0.35;
    }
    if (spriteRef.current) {
      const pulse = 5.2 + Math.sin(t * 3.1) * 0.85 + (hovered ? 1.4 : 0);
      spriteRef.current.scale.set(pulse, pulse, 1);
      (spriteRef.current.material as THREE.SpriteMaterial).opacity = hovered || awakened ? 0.9 : 0.62;
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
    if (!approachFired.current && onApproach) {
      approachFired.current = true;
      onApproach();
    }
  };

  const handlePointerOut = () => {
    setHovered(false);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (onActivate) onActivate();
  };

  return (
    <group ref={groupRef} position={position}>
      {/* Generous invisible touch hitbox for mobile fingers */}
      <mesh
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <sphereGeometry args={[1.65, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Core faceted octahedron crystal */}
      <mesh
        ref={coreRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <octahedronGeometry args={[0.72, 1]} />
        <meshPhysicalMaterial
          color={color}
          emissive={color}
          emissiveIntensity={hovered || awakened ? 2.4 : 1.3}
          roughness={0.08}
          metalness={0.2}
          transmission={0.65}
          thickness={1.2}
          ior={1.65}
          clearcoat={1}
        />
      </mesh>

      {/* Inner bright star core */}
      <mesh scale={0.38}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={secondaryColor} toneMapped={false} />
      </mesh>

      {/* Filigree orbit rings */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.22, 0.025, 16, 64]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.6}
          metalness={0.9}
          roughness={0.15}
        />
      </mesh>

      <mesh ref={ring2Ref} rotation={[Math.PI / 3, 0.5, 0]}>
        <torusGeometry args={[1.55, 0.018, 12, 64]} />
        <meshStandardMaterial
          color={secondaryColor}
          emissive={color}
          emissiveIntensity={1.2}
          metalness={0.85}
          roughness={0.2}
        />
      </mesh>

      {/* Soft halo sprite */}
      <sprite ref={spriteRef}>
        <spriteMaterial
          map={glowTex}
          color={color}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <pointLight color={color} intensity={hovered || awakened ? 8 : 4.5} distance={18} decay={2} />
    </group>
  );
};
