import * as THREE from 'three';
import type { PackageSpec } from '../../data/packages';
import { getPackageDecalTexture } from '../engine/ProceduralTextures';

export interface PackageMeshBundle {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createPackageMesh(spec: PackageSpec): PackageMeshBundle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const decalTex = getPackageDecalTexture(
    spec.primaryColor,
    spec.accentColor,
    spec.decalText
  );

  const bodyMat = new THREE.MeshStandardMaterial({
    map: decalTex,
    roughness: 0.72,
  });
  materials.push(bodyMat);

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.6,
  });
  materials.push(accentMat);

  const boxGeo = new THREE.BoxGeometry(spec.width, spec.height, spec.depth);
  geometries.push(boxGeo);
  const box = new THREE.Mesh(boxGeo, bodyMat);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Tape / strap band across the top for low-poly silhouette detail
  const tapeGeo = new THREE.BoxGeometry(spec.width + 0.02, 0.03, spec.depth * 0.22);
  geometries.push(tapeGeo);
  const tape = new THREE.Mesh(tapeGeo, accentMat);
  tape.position.y = spec.height / 2 + 0.008;
  group.add(tape);

  return {
    group,
    bodyMat,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
