import * as THREE from 'three';
import type { PackageSpec } from '../../data/packages';

export interface PackageMeshBundle {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createPackageMesh(spec: PackageSpec): PackageMeshBundle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const decalTex = createPackageDecalTexture(spec.primaryColor, spec.accentColor, spec.decalText);
  textures.push(decalTex);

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
      textures.forEach((t) => t.dispose());
    },
  };
}

function createPackageDecalTexture(
  bg: string,
  accent: string,
  label: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 116, 116);

    ctx.fillStyle = '#222B36';
    ctx.fillRect(16, 44, 96, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 65);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
