import * as THREE from 'three';

/**
 * Builds a smooth, high-poly beveled sedan body profile (side profile extruded along X).
 * Local space: +Z is forward, +Y is up, centered on X=0.
 */
export function createHighPolySedanBodyGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Side profile in (Z, Y) coordinates (mapped to X, Y before rotation)
  shape.moveTo(-2.05, 0.28);
  shape.lineTo(2.05, 0.28);
  // Front bumper -> nose -> sloped hood
  shape.lineTo(2.12, 0.48);
  shape.lineTo(2.04, 0.72);
  shape.lineTo(1.12, 0.88);
  // Sloped windshield -> curved roof -> fastback rear window -> trunk
  shape.lineTo(0.48, 1.36);
  shape.lineTo(-0.72, 1.36);
  shape.lineTo(-1.38, 0.92);
  shape.lineTo(-2.02, 0.84);
  shape.lineTo(-2.1, 0.52);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 4,
    curveSegments: 8,
  });
  // Extrude is along +Z; rotate so profile Z->+Z, depth->X centered at 0
  geo.translate(0, 0, -0.86);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth, high-poly beveled greenhouse/cabin glass shell.
 */
export function createHighPolySedanGlassGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.32, 0.89);
  shape.lineTo(1.06, 0.87);
  shape.lineTo(0.45, 1.32);
  shape.lineTo(-0.68, 1.32);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.77);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
