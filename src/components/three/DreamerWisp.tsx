import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getGlowSpriteTexture } from '../../utils/proceduralTextures';

interface DreamerWispProps {
  color?: string;
  onWorldPositionChange?: (pos: THREE.Vector3) => void;
}

/**
 * Netraa's subtle luminous presence in 3D space.
 * Follows pointer/touch gently in front of the camera so worlds feel alive to her presence.
 */
export const DreamerWisp: React.FC<DreamerWispProps> = ({ color = '#F3C969', onWorldPositionChange }) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const smoothPos = useRef(new THREE.Vector3(0, 0, 0));
  const rayVec = useMemo(() => new THREE.Vector3(), []);
  const glowTex = useMemo(() => getGlowSpriteTexture(), []);

  useFrame((state, delta) => {
    rayVec.set(state.pointer.x, state.pointer.y, 0.72).unproject(camera);
    const dir = rayVec.sub(camera.position).normalize();
    const target = camera.position.clone().add(dir.multiplyScalar(9.5));

    smoothPos.current.lerp(target, Math.min(1, delta * 7));
    if (groupRef.current) {
      groupRef.current.position.copy(smoothPos.current);
      const s = 0.7 + Math.sin(state.clock.elapsedTime * 3.5) * 0.12;
      groupRef.current.scale.setScalar(s);
    }
    if (onWorldPositionChange) {
      onWorldPositionChange(smoothPos.current);
    }
  });

  return (
    <group ref={groupRef}>
      <sprite scale={[1.15, 1.15, 1]}>
        <spriteMaterial
          map={glowTex}
          color={color}
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <mesh>
        <sphereGeometry args={[0.065, 12, 12]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
};
