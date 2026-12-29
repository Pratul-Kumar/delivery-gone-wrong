import * as THREE from 'three';

export function createHighPolySedanBodyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.1, 0.24);
  shape.lineTo(2.1, 0.24);
  shape.lineTo(2.04, 0.72);
  shape.lineTo(1.25, 0.86);
  shape.lineTo(0.68, 1.38);
  shape.lineTo(-0.78, 1.38);
  shape.lineTo(-1.42, 0.88);
  shape.lineTo(-2.06, 0.74);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  geo.translate(0, 0.78, 0);
  geo.computeVertexNormals();
  return geo;
}

export function createHighPolySedanGlassGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1.54, 0.44, 1.56);
  geo.translate(0, 1.18, -0.05);
  return geo;
}
