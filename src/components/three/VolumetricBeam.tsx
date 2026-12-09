import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface VolumetricBeamProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  topRadius?: number;
  bottomRadius?: number;
  height?: number;
  color: string;
  opacity?: number;
}

/**
 * Soft Fresnel-faded volumetric light shaft without hard cylinder edges.
 */
export const VolumetricBeam: React.FC<VolumetricBeamProps> = ({
  position,
  rotation = [0, 0, 0],
  topRadius = 1.2,
  bottomRadius = 4.6,
  height = 18,
  color,
  opacity = 0.2
}) => {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float edgeFade = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 2.2);
          float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
          float alpha = edgeFade * vertFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
  }, []);

  useEffect(() => {
    material.uniforms.uColor.value.set(color);
    material.uniforms.uOpacity.value = opacity;
  }, [color, opacity, material]);

  useEffect(() => {
    return () => material.dispose();
  }, [material]);

  return (
    <mesh position={position} rotation={rotation} material={material}>
      <cylinderGeometry args={[topRadius, bottomRadius, height, 24, 1, true]} />
    </mesh>
  );
};
