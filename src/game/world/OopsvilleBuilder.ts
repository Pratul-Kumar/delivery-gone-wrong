import * as THREE from 'three';
import {
  BUILDINGS,
  ROADS,
  TOWN_BOUNDS,
  type BuildingSpec,
} from '../../data/townLayout';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface WorldBuildResult {
  root: THREE.Group;
  dispose: () => void;
}

export function buildOopsville(
  scene: THREE.Scene,
  physics: PhysicsWorld
): WorldBuildResult {
  const root = new THREE.Group();
  root.name = 'OopsvilleRoot';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Base ground grass + physics floor
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#A8C98A', roughness: 0.95 })
  );
  const groundGeo = trackGeo(new THREE.BoxGeometry(230, 2, 220));
  const groundMesh = new THREE.Mesh(groundGeo, grassMat);
  groundMesh.position.set(0, -1, -2);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  physics.addStaticBox({ x: 0, y: -1, z: -2, hx: 115, hy: 1, hz: 110, friction: 0.9 });

  // Boundary invisible walls so player/van never fall off the world
  const wallSpecs = [
    { x: 0, z: TOWN_BOUNDS.minZ - 3, hx: 115, hz: 2 },
    { x: 0, z: TOWN_BOUNDS.maxZ + 3, hx: 115, hz: 2 },
    { x: TOWN_BOUNDS.minX - 3, z: 0, hx: 2, hz: 110 },
    { x: TOWN_BOUNDS.maxX + 3, z: 0, hx: 2, hz: 110 },
  ];
  for (const w of wallSpecs) {
    physics.addStaticBox({ x: w.x, y: 4, z: w.z, hx: w.hx, hy: 5, hz: w.hz });
  }

  // 2. Roads & Sidewalk Curbs
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#626B75', roughness: 0.88 })
  );
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#C9D0D8', roughness: 0.9 })
  );
  const stripeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#F5E6B8', roughness: 0.7 })
  );

  const stripeMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (const r of ROADS) {
    const roadMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(r.width, 0.06, r.length)),
      roadMat
    );
    roadMesh.position.set(r.x, 0.03, r.z);
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    if (r.hasCenterLine) {
      const span = r.axis === 'x' ? r.width : r.length;
      for (let offset = -span / 2 + 4; offset <= span / 2 - 4; offset += 6) {
        // Leave intersections clean
        if (r.axis === 'x' && (Math.abs(offset) < 6 || Math.abs(Math.abs(offset) - 65) < 6)) {
          continue;
        }
        if (r.axis === 'z' && (Math.abs(offset) < 6 || Math.abs(offset + 56) < 6 || Math.abs(offset - 51) < 6)) {
          continue;
        }
        dummy.position.set(
          r.axis === 'x' ? r.x + offset : r.x,
          0.065,
          r.axis === 'z' ? r.z + offset : r.z
        );
        dummy.rotation.set(0, r.axis === 'x' ? 0 : Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stripeMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // City block sidewalk pads (raised slightly for curb feel, walkable via autostep)
  const blockPads = [
    { x: -33, z: -28, w: 56, d: 44 },
    { x: 33, z: -28, w: 56, d: 44 },
    { x: -33, z: 25.5, w: 56, d: 41 },
    { x: 33, z: 25.5, w: 56, d: 41 },
  ];
  for (const pad of blockPads) {
    const mesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(pad.w, 0.14, pad.d)),
      sidewalkMat
    );
    mesh.position.set(pad.x, 0.07, pad.z);
    mesh.receiveShadow = true;
    root.add(mesh);
    physics.addStaticBox({
      x: pad.x,
      y: 0.07,
      z: pad.z,
      hx: pad.w / 2,
      hy: 0.07,
      hz: pad.d / 2,
    });
  }

  if (stripeMatrices.length > 0) {
    const stripeGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.02, 0.24));
    const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeMatrices.length);
    stripes.receiveShadow = true;
    stripeMatrices.forEach((m, i) => stripes.setMatrixAt(i, m));
    stripes.instanceMatrix.needsUpdate = true;
    root.add(stripes);
  }

  // 3. Hillside Road Ramp & Upper Plateau (Real 3D elevation)
  buildHillside(root, physics, trackGeo, trackMat, grassMat, roadMat);

  // 4. Buildings
  for (const b of BUILDINGS) {
    buildBuilding(root, physics, b, trackGeo, trackMat, textures);
  }

  // 5. Public Park, Construction Zone, Parking Lot, & Instanced Props
  buildPark(root, physics, trackGeo, trackMat);
  buildConstructionZone(root, physics, trackGeo, trackMat);
  buildParkingLot(root, trackGeo, trackMat);
  buildInstancedTownProps(root, physics, trackGeo, trackMat);

  scene.add(root);

  return {
    root,
    dispose: () => {
      scene.remove(root);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function buildHillside(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  grassMat: THREE.Material,
  roadMat: THREE.Material
): void {
  // Upper plateau: x = -102..-72, z = -88..-44, top at y = 6.0
  const plateauW = 30;
  const plateauD = 44;
  const plateauH = 6.0;
  const plateauMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(plateauW, plateauH, plateauD)),
    grassMat
  );
  plateauMesh.position.set(-87, plateauH / 2, -66);
  plateauMesh.receiveShadow = true;
  plateauMesh.castShadow = true;
  root.add(plateauMesh);
  physics.addStaticBox({
    x: -87,
    y: plateauH / 2,
    z: -66,
    hx: plateauW / 2,
    hy: plateauH / 2,
    hz: plateauD / 2,
  });

  // Hillside asphalt top pad
  const padMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10, 0.08, 22)),
    roadMat
  );
  padMesh.position.set(-77, 6.04, -57);
  padMesh.receiveShadow = true;
  root.add(padMesh);

  // Sloped 3D ramp rising from z = -12 (y = 0) to z = -44 (y = 6.0) at x = -77
  const rampLen = 32.56;
  const angle = Math.atan2(6.0, 32.0);
  const rampGroup = new THREE.Group();
  rampGroup.position.set(-77, 2.85, -28);
  rampGroup.rotation.x = angle;

  const rampMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8, 0.5, rampLen)),
    roadMat
  );
  rampMesh.receiveShadow = true;
  rampMesh.castShadow = true;
  rampGroup.add(rampMesh);

  // Low guardrails along hillside ramp
  const railMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.6 }));
  for (const side of [-3.9, 3.9]) {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.65, rampLen)),
      railMat
    );
    rail.position.set(side, 0.55, 0);
    rampGroup.add(rail);
  }
  root.add(rampGroup);

  physics.addStaticBox({
    x: -77,
    y: 2.85,
    z: -28,
    hx: 4,
    hy: 0.25,
    hz: rampLen / 2,
    rotX: angle,
    friction: 0.95,
  });

  // Connector road from West St (x=-65) to ramp base (x=-77, z=-12)
  const conn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.06, 8)), roadMat);
  conn.position.set(-73, 0.03, -12);
  conn.receiveShadow = true;
  root.add(conn);
}

function buildBuilding(
  root: THREE.Group,
  physics: PhysicsWorld,
  b: BuildingSpec,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  textures: THREE.Texture[]
): void {
  const baseY = (b.y ?? 0) + 0.14;
  const group = new THREE.Group();
  group.position.set(b.x, baseY, b.z);

  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.8 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.75 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#222B36', roughness: 0.6 }));
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#8FD3F4', roughness: 0.25, metalness: 0.1 })
  );
  const doorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5D4037', roughness: 0.7 }));

  // Main body
  const body = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(b.width, b.height, b.depth)),
    wallMat
  );
  body.position.y = b.height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Roof
  if (b.roofStyle === 'gable') {
    const roofH = 2.2;
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.74, roofH, 4));
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = b.height + roofH / 2 - 0.05;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);
  } else {
    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 0.4, 0.45, b.depth + 0.4)),
      roofMat
    );
    parapet.position.y = b.height + 0.2;
    parapet.castShadow = true;
    group.add(parapet);
  }

  // Door & Windows on front side
  const frontAngle =
    b.doorSide === 'south'
      ? 0
      : b.doorSide === 'north'
      ? Math.PI
      : b.doorSide === 'east'
      ? Math.PI / 2
      : -Math.PI / 2;
  const frontGroup = new THREE.Group();
  frontGroup.rotation.y = frontAngle;
  const halfFront = b.doorSide === 'east' || b.doorSide === 'west' ? b.width / 2 : b.depth / 2;

  const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 2.3, 0.16)), doorMat);
  door.position.set(0, 1.15, halfFront + 0.04);
  frontGroup.add(door);

  for (const wx of [-b.width * 0.28, b.width * 0.28]) {
    if (Math.abs(wx) < 1.2) continue;
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 1.1, 0.12)), glassMat);
    win.position.set(wx, 2.3, halfFront + 0.04);
    frontGroup.add(win);
  }

  if (b.awningColor) {
    const awningMat = trackMat(
      new THREE.MeshStandardMaterial({ color: b.awningColor, roughness: 0.7 })
    );
    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width * 0.75, 0.25, 1.6)),
      awningMat
    );
    awning.position.set(0, 2.9, halfFront + 0.75);
    awning.rotation.x = 0.18;
    awning.castShadow = true;
    frontGroup.add(awning);
  }

  if (b.signText || b.houseNumber) {
    const labelText = b.signText ?? `#${b.houseNumber}`;
    const tex = createSignTexture(labelText, b.signText ? '#222B36' : '#FFFFFF', b.signText ? '#F5B942' : '#222B36');
    textures.push(tex);
    const signMat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
    const signMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.signText ? 5.2 : 1.4, b.signText ? 1.2 : 0.7, 0.14)),
      signMat
    );
    signMesh.position.set(0, b.signText ? b.height - 1.1 : 3.5, halfFront + 0.1);
    frontGroup.add(signMesh);
  }

  // Side accent trim base
  const plinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(b.width + 0.2, 0.35, b.depth + 0.2)),
    trimMat
  );
  plinth.position.y = 0.175;
  group.add(plinth);

  group.add(frontGroup);
  root.add(group);

  physics.addStaticBox({
    x: b.x,
    y: baseY + b.height / 2,
    z: b.z,
    hx: b.width / 2,
    hy: b.height / 2,
    hz: b.depth / 2,
  });
}

function buildPark(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const parkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8FBF6E', roughness: 0.95 }));
  const parkLawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.18, 34)), parkMat);
  parkLawn.position.set(-49, 0.09, 25);
  parkLawn.receiveShadow = true;
  root.add(parkLawn);

  // Fountain in park center
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#D4D9DF', roughness: 0.8 }));
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4E9ED8', roughness: 0.15, metalness: 0.1 })
  );
  const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.5, 0.7, 12)), stoneMat);
  basin.position.set(-49, 0.5, 25);
  basin.castShadow = true;
  basin.receiveShadow = true;
  root.add(basin);

  const water = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.8, 2.8, 0.55, 12)), waterMat);
  water.position.set(-49, 0.55, 25);
  root.add(water);

  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.7, 1.8, 8)), stoneMat);
  spire.position.set(-49, 1.1, 25);
  spire.castShadow = true;
  root.add(spire);

  physics.addStaticBox({ x: -49, y: 0.6, z: 25, hx: 3.1, hy: 0.6, hz: 3.1 });
}

function buildConstructionZone(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const dirtMat = trackMat(new THREE.MeshStandardMaterial({ color: '#B5926B', roughness: 0.96 }));
  const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.16, 36)), dirtMat);
  pad.position.set(46, 0.1, -28);
  pad.receiveShadow = true;
  root.add(pad);

  // Unfinished steel/wood frame + ramp
  const beamMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E09F3E', roughness: 0.6 }));
  const framePositions = [
    [52, -38],
    [57, -38],
    [52, -28],
    [57, -28],
  ];
  for (const [fx, fz] of framePositions) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 5.5, 0.5)), beamMat);
    col.position.set(fx!, 2.85, fz!);
    col.castShadow = true;
    root.add(col);
    physics.addStaticBox({ x: fx!, y: 2.85, z: fz!, hx: 0.35, hy: 2.75, hz: 0.35 });
  }

  // Playful stunt/construction ramp
  const rampMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.7 }));
  const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.35, 7)), rampMat);
  ramp.position.set(40, 0.85, -34);
  ramp.rotation.x = -0.22;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  root.add(ramp);
  physics.addStaticBox({ x: 40, y: 0.85, z: -34, hx: 2.1, hy: 0.18, hz: 3.5, rotX: -0.22 });
}

function buildParkingLot(
  root: THREE.Group,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const asphalt = trackMat(new THREE.MeshStandardMaterial({ color: '#565F68', roughness: 0.9 }));
  const lineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 }));
  const lot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 0.16, 14)), asphalt);
  lot.position.set(17, 0.08, 37);
  lot.receiveShadow = true;
  root.add(lot);

  for (let i = 0; i < 4; i++) {
    const line = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.02, 4.5)), lineMat);
    line.position.set(11 + i * 4, 0.17, 39.5);
    root.add(line);
  }
}

function buildInstancedTownProps(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const dummy = new THREE.Object3D();

  // Trees around park, residential lawns, and town perimeter
  const treeCoords: Array<[number, number, number]> = [
    [-56, 12, 1.1],
    [-56, 36, 1.0],
    [-42, 12, 0.95],
    [-42, 36, 1.15],
    [-56, -15, 1.0],
    [-36, -15, 0.9],
    [-14, -36, 1.05],
    [25, -32, 1.0],
    [-85, -75, 1.25],
    [-96, -52, 1.15],
    [76, -30, 1.2],
    [76, 12, 1.15],
    [-76, 40, 1.2],
    [20, 62, 1.2],
    [-30, 62, 1.15],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.4, 2.2, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#7D5A44', roughness: 0.9 }));
  const leavesGeo = trackGeo(new THREE.ConeGeometry(1.7, 3.6, 7));
  const leavesMat = trackMat(new THREE.MeshStandardMaterial({ color: '#589A55', roughness: 0.85 }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const leaves = new THREE.InstancedMesh(leavesGeo, leavesMat, treeCoords.length);
  trunks.castShadow = true;
  leaves.castShadow = true;
  leaves.receiveShadow = true;

  treeCoords.forEach(([tx, tz, scale], idx) => {
    const baseY = tx < -70 && tz < -40 ? 6.0 : 0.0;
    dummy.position.set(tx, baseY + 1.1 * scale, tz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, baseY + 3.4 * scale, tz);
    dummy.updateMatrix();
    leaves.setMatrixAt(idx, dummy.matrix);

    physics.addStaticBox({
      x: tx,
      y: baseY + 1.4 * scale,
      z: tz,
      hx: 0.42 * scale,
      hy: 1.4 * scale,
      hz: 0.42 * scale,
    });
  });
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  root.add(trunks, leaves);

  // Streetlights along Main Ave & Central St
  const lampCoords: Array<[number, number]> = [
    [-40, -6],
    [-16, -6],
    [16, -6],
    [40, -6],
    [-40, 6],
    [16, 6],
    [6, -32],
    [-6, 32],
  ];
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 4.8, 6));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.5 }));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.25, 0.5));
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFF3B0', emissive: '#F5B942', emissiveIntensity: 0.5 })
  );

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);
  poles.castShadow = true;

  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.5, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 4.95, lz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);

    physics.addStaticBox({ x: lx, y: 2.4, z: lz, hx: 0.2, hy: 2.4, hz: 0.2 });
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  root.add(poles, bulbs);

  // Instanced Park Benches & Residential Fences & Traffic Signs (low draw call impact)
  const benchSeats = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(1.8, 0.25, 0.65)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.85 })),
    4
  );
  const benchCoords: Array<[number, number, number]> = [
    [-44, 21, 0],
    [-44, 29, 0],
    [-54, 21, Math.PI],
    [-54, 29, Math.PI],
  ];
  benchCoords.forEach(([bx, bz, ry], idx) => {
    dummy.position.set(bx, 0.42, bz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchSeats.setMatrixAt(idx, dummy.matrix);
    physics.addStaticBox({ x: bx, y: 0.42, z: bz, hx: 0.9, hy: 0.3, hz: 0.35 });
  });
  benchSeats.instanceMatrix.needsUpdate = true;
  root.add(benchSeats);

  // Residential Fences (instanced white picket rails)
  const fenceSpecs: Array<[number, number, number]> = [
    [-48, -28, 0],
    [-24, -28, 0],
    [16, -28, 0],
    [-36, -35, 0],
    [16, -35, 0],
    [-54, -22, Math.PI / 2],
    [22, -22, Math.PI / 2],
  ];
  const fences = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(4.5, 0.85, 0.16)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#F3F4F6', roughness: 0.8 })),
    fenceSpecs.length
  );
  fenceSpecs.forEach(([fx, fz, ry], idx) => {
    dummy.position.set(fx, 0.56, fz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fences.setMatrixAt(idx, dummy.matrix);
    physics.addStaticBox({
      x: fx,
      y: 0.56,
      z: fz,
      hx: ry === 0 ? 2.25 : 0.12,
      hy: 0.45,
      hz: ry === 0 ? 0.12 : 2.25,
    });
  });
  fences.instanceMatrix.needsUpdate = true;
  root.add(fences);

  // Instanced Traffic Signs at main intersections
  const signCoords: Array<[number, number]> = [
    [-5.5, -5.5],
    [5.5, 5.5],
    [-59, -5.5],
    [59, 5.5],
  ];
  const signPoles = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6)),
    poleMat,
    signCoords.length
  );
  const signHeadGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 8));
  signHeadGeo.rotateX(Math.PI / 2);
  const signHeads = new THREE.InstancedMesh(
    signHeadGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: '#F16B59', roughness: 0.5 })),
    signCoords.length
  );
  signCoords.forEach(([sx, sz], idx) => {
    dummy.position.set(sx, 1.35, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    signPoles.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(sx, 2.65, sz);
    dummy.updateMatrix();
    signHeads.setMatrixAt(idx, dummy.matrix);
  });
  signPoles.instanceMatrix.needsUpdate = true;
  signHeads.instanceMatrix.needsUpdate = true;
  root.add(signPoles, signHeads);

  // Parked static low-poly vehicles in parking lot & residential curbs
  const parkedSpecs: Array<{ x: number; z: number; rotY: number; color: string }> = [
    { x: 13, z: 40, rotY: 0, color: '#D95D39' },
    { x: 21, z: 40, rotY: Math.PI, color: '#5D8AA8' },
    { x: -34, z: -8, rotY: Math.PI / 2, color: '#7FB069' },
  ];
  for (const car of parkedSpecs) {
    const carGroup = new THREE.Group();
    carGroup.position.set(car.x, 0.14, car.z);
    carGroup.rotation.y = car.rotY;

    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.85, 0.85, 3.7)),
      trackMat(new THREE.MeshStandardMaterial({ color: car.color, roughness: 0.55 }))
    );
    body.position.y = 0.6;
    body.castShadow = true;
    body.receiveShadow = true;
    carGroup.add(body);

    const cabin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.6, 0.65, 1.9)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#CBE4F9', roughness: 0.3 }))
    );
    cabin.position.set(0, 1.25, -0.15);
    cabin.castShadow = true;
    carGroup.add(cabin);

    root.add(carGroup);
    physics.addStaticBox({
      x: car.x,
      y: 0.85,
      z: car.z,
      hx: car.rotY === Math.PI / 2 ? 1.85 : 0.95,
      hy: 0.75,
      hz: car.rotY === Math.PI / 2 ? 0.95 : 1.85,
    });
  }
}

function createSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    ctx.fillStyle = fg;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
