import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface CinematicCameraRigProps {
  position: [number, number, number];
  target: [number, number, number];
  enableOrbit?: boolean;
  minDistance?: number;
  maxDistance?: number;
  maxPolarAngle?: number;
  minPolarAngle?: number;
  autoRotateSpeed?: number;
  parallaxStrength?: number;
  lerpSpeed?: number;
}

/**
 * Smooth cinematic camera controller that adapts FOV and distance for portrait phones
 * while blending programmatic story camera cues with touch/mouse orbit exploration.
 */
export const CinematicCameraRig: React.FC<CinematicCameraRigProps> = ({
  position,
  target,
  enableOrbit = true,
  minDistance = 4,
  maxDistance = 65,
  maxPolarAngle = Math.PI * 0.72,
  minPolarAngle = Math.PI * 0.12,
  autoRotateSpeed = 0,
  parallaxStrength = 0.65,
  lerpSpeed = 1.8
}) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...position));
  const desiredTarget = useRef(new THREE.Vector3(...target));
  const transitioning = useRef(true);
  const userInteracting = useRef(false);

  const aspect = size.width / Math.max(1, size.height);
  const isPortrait = aspect < 0.92;
  const portraitScale = isPortrait ? THREE.MathUtils.clamp(1.0 / Math.pow(aspect, 0.55), 1.08, 1.72) : 1.0;

  useEffect(() => {
    const tVec = new THREE.Vector3(...target);
    const pVec = new THREE.Vector3(...position);
    if (isPortrait) {
      const offset = pVec.clone().sub(tVec).multiplyScalar(portraitScale);
      pVec.copy(tVec).add(offset);
    }
    desiredPos.current.copy(pVec);
    desiredTarget.current.copy(tVec);
    transitioning.current = true;

    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const persp = camera as THREE.PerspectiveCamera;
      const targetFov = aspect < 0.75 ? 58 : aspect < 1.0 ? 53 : 48;
      if (Math.abs(persp.fov - targetFov) > 0.5) {
        persp.fov = targetFov;
        persp.updateProjectionMatrix();
      }
    }
  }, [position[0], position[1], position[2], target[0], target[1], target[2], isPortrait, portraitScale, aspect, camera]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;

    if (transitioning.current && !userInteracting.current) {
      const alpha = 1 - Math.exp(-lerpSpeed * dt);
      camera.position.lerp(desiredPos.current, alpha);
      if (controls) {
        controls.target.lerp(desiredTarget.current, alpha);
        controls.update();
      } else {
        camera.lookAt(desiredTarget.current);
      }

      if (camera.position.distanceTo(desiredPos.current) < 0.08) {
        transitioning.current = false;
      }
    } else if (controls && !userInteracting.current && !isPortrait) {
      // Gentle cursor parallax on desktop (skipped on portrait touch devices so taps stay rock-steady)
      const px = state.pointer.x * parallaxStrength * 0.015;
      const py = state.pointer.y * parallaxStrength * 0.01;
      controls.target.x = THREE.MathUtils.lerp(controls.target.x, desiredTarget.current.x + px * 12, dt * 1.5);
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, desiredTarget.current.y + py * 8, dt * 1.5);
      controls.update();
    }
  });

  if (!enableOrbit) {
    return null;
  }

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      enablePan={false}
      rotateSpeed={isPortrait ? 0.72 : 0.55}
      zoomSpeed={0.75}
      minDistance={minDistance}
      maxDistance={maxDistance * portraitScale}
      minPolarAngle={minPolarAngle}
      maxPolarAngle={maxPolarAngle}
      autoRotate={autoRotateSpeed !== 0}
      autoRotateSpeed={autoRotateSpeed}
      onStart={() => {
        userInteracting.current = true;
        transitioning.current = false;
      }}
      onEnd={() => {
        userInteracting.current = false;
      }}
    />
  );
};
