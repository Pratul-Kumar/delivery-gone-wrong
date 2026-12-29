import * as THREE from 'three';
import { PACKAGE_SPECS, type PackageTypeId } from '../../data/packages';
import { getSignTexture } from '../engine/ProceduralTextures';

export function createPackageMesh(type: PackageTypeId): THREE.Group {
  const spec = PACKAGE_SPECS[type];
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({ color: spec.primaryColor, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.55 });
  const labelMat = new THREE.MeshBasicMaterial({
    map: getSignTexture(spec.decalText, spec.accentColor, '#111827'),
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height, spec.depth), mainMat);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.02, spec.height * 0.16, spec.depth + 0.02),
    accentMat
  );
  group.add(strap);

  const label = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.65, spec.height * 0.42, spec.depth + 0.03),
    labelMat
  );
  group.add(label);

  return group;
}
