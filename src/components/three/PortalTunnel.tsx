import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface PortalTunnelProps {
  active: boolean;
  color: string;
}

/**
 * Full-screen volumetric 3D wormhole tunnel attached ahead of the camera
 * during world transitions so moving between worlds feels physical and continuous.
 */
export const PortalTunnel: React.FC<PortalTunnelProps> = ({ active, color }) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color(color) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vDepth;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying float vDepth;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          float angle = vUv.x * 6.2831853;
          float flow = vUv.y * 8.0 - uTime * 3.8;
          float spiral = sin(angle * 7.0 + flow * 2.0) * 0.5 + 0.5;
          float streaks = sin(angle * 22.0 - uTime * 2.5) * 0.5 + 0.5;
          float rib = pow(spiral * 0.65 + streaks * 0.35, 2.2);

          float edgeFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          vec3 col = mix(uColor, vec3(0.95, 0.97, 1.0), rib * 0.65);
          float alpha = rib * edgeFade * uIntensity * 0.85;
          gl_FragColor = vec4(col * 1.4, alpha);
        }
      `
    });
  }, []);

  useFrame((state, delta) => {
    const target = active ? 1 : 0;
    progressRef.current = THREE.MathUtils.lerp(progressRef.current, target, Math.min(1, delta * 4.5));

    shaderMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    shaderMaterial.uniforms.uIntensity.value = progressRef.current;
    shaderMaterial.uniforms.uColor.value.lerp(new THREE.Color(color), 0.1);

    if (groupRef.current) {
      groupRef.current.visible = progressRef.current > 0.015;
      groupRef.current.position.copy(camera.position);
      groupRef.current.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0, -10]} rotation={[Math.PI / 2, 0, 0]} material={shaderMaterial}>
        <cylinderGeometry args={[6.5, 1.2, 26, 48, 24, true]} />
      </mesh>
    </group>
  );
};
