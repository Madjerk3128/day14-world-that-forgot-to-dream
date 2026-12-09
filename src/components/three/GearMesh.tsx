import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getBrushedMetalTextures } from '../../utils/proceduralTextures';

interface GearMeshProps {
  radius?: number;
  thickness?: number;
  teeth?: number;
  spokes?: number;
  color?: string;
  emissive?: string;
  emissiveIntensity?: number;
  metalness?: number;
  roughness?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

/**
 * Generates an extruded mechanical gear with beveled teeth, spoked cutouts, and brushed-metal PBR maps.
 */
export const GearMesh: React.FC<GearMeshProps> = ({
  radius = 2,
  thickness = 0.28,
  teeth = 18,
  spokes = 6,
  color = '#C99E52',
  emissive = '#000000',
  emissiveIntensity = 0,
  metalness = 0.88,
  roughness = 0.28,
  position = [0, 0, 0],
  rotation = [0, 0, 0]
}) => {
  const metalTex = useMemo(() => getBrushedMetalTextures(), []);

  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    const outerR = radius;
    const rootR = radius * 0.86;
    const step = (Math.PI * 2) / teeth;

    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.62;
      const a4 = a0 + step * 0.78;

      if (i === 0) {
        shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      } else {
        shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      }
      shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
      shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
    }
    shape.closePath();

    // Central axle hole
    const centerHole = new THREE.Path();
    centerHole.absarc(0, 0, radius * 0.16, 0, Math.PI * 2, true);
    shape.holes.push(centerHole);

    // Spoke cutouts
    if (spokes >= 3) {
      const spokeInner = radius * 0.28;
      const spokeOuter = radius * 0.72;
      const spokeStep = (Math.PI * 2) / spokes;
      for (let s = 0; s < spokes; s++) {
        const sa0 = s * spokeStep + spokeStep * 0.16;
        const sa1 = (s + 1) * spokeStep - spokeStep * 0.16;
        const hole = new THREE.Path();
        hole.moveTo(Math.cos(sa0) * spokeInner, Math.sin(sa0) * spokeInner);
        hole.absarc(0, 0, spokeOuter, sa0, sa1, false);
        hole.lineTo(Math.cos(sa1) * spokeInner, Math.sin(sa1) * spokeInner);
        hole.absarc(0, 0, spokeInner, sa1, sa0, true);
        shape.holes.push(hole);
      }
    }

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: Math.min(0.05, thickness * 0.18),
      bevelSize: Math.min(0.04, radius * 0.025),
      bevelSegments: 2,
      curveSegments: 16
    });
    extrude.center();
    return extrude;
  }, [radius, thickness, teeth, spokes]);

  return (
    <mesh geometry={geometry} position={position} rotation={rotation} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        map={metalTex.map}
        normalMap={metalTex.normalMap}
        roughnessMap={metalTex.roughnessMap}
        metalness={metalness}
        roughness={roughness}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  );
};
