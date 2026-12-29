import * as THREE from 'three';
import { getSignTexture } from '../engine/ProceduralTextures';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { buildOopsvilleFoundation } from './OopsvilleFoundationBuilder';
import {
  BUILDINGS,
  HARBOR_CENTER,
  HARBOR_WATER_LEVEL,
  ROADS,
  TOWN_BOUNDS,
  TRAFFIC_SIGNALS,
  getSurfaceHeightAt,
  sampleSplineSurface,
  sampleTerrainHeight,
  type BuildingSpec,
  type TrafficSignalSpec,
} from './oopsvilleMap';

export interface WorldBuildResult {
  root: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function buildOopsville(scene: THREE.Scene, physics: PhysicsWorld): WorldBuildResult {
  const root = new THREE.Group();
  root.name = 'OopsvilleRoot';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Sculpted terrain heightfield & curved spline road foundation
  const foundation = buildOopsvilleFoundation(160, physics);
  root.add(foundation.group);

  // Urban core safety floor slab under flat valley (y = 0)
  physics.addStaticBox({ x: 0, y: -1.0, z: 0, hx: 360, hy: 1.0, hz: 360, friction: 0.92 });

  // Boundary invisible perimeter walls along TOWN_BOUNDS
  const wallW = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
  const wallD = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
  const cx = (TOWN_BOUNDS.minX + TOWN_BOUNDS.maxX) * 0.5;
  const cz = (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5;
  for (const w of [
    { x: cx, z: TOWN_BOUNDS.minZ - 3, hx: wallW / 2 + 10, hz: 2 },
    { x: cx, z: TOWN_BOUNDS.maxZ + 3, hx: wallW / 2 + 10, hz: 2 },
    { x: TOWN_BOUNDS.minX - 3, z: cz, hx: 2, hz: wallD / 2 + 10 },
    { x: TOWN_BOUNDS.maxX + 3, z: cz, hx: 2, hz: wallD / 2 + 10 },
  ]) {
    physics.addStaticBox({ x: w.x, y: 15, z: w.z, hx: w.hx, hy: 22, hz: w.hz });
  }

  // 2. Connector Straight Roads (ROADS)
  const asphaltMat = trackMat(new THREE.MeshStandardMaterial({ color: '#272b33', roughness: 0.85 }));
  const stripeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#facc15' }));
  const dashMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (const r of ROADS) {
    const roadMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(r.width, 0.06, r.length)),
      asphaltMat
    );
    roadMesh.position.set(r.x, 0.03, r.z);
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    if (r.hasCenterLine) {
      const span = r.axis === 'x' ? r.width : r.length;
      for (let off = -span * 0.5 + 8; off <= span * 0.5 - 8; off += 9) {
        const dx = r.axis === 'x' ? r.x + off : r.x;
        const dz = r.axis === 'z' ? r.z + off : r.z;
        dummy.position.set(dx, 0.07, dz);
        dummy.rotation.set(0, r.axis === 'x' ? Math.PI / 2 : 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }
    }
  }

  if (dashMatrices.length > 0) {
    const dashGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.03, 3.2));
    const dashes = new THREE.InstancedMesh(dashGeo, stripeMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashes.setMatrixAt(i, m));
    dashes.instanceMatrix.needsUpdate = true;
    root.add(dashes);
  }

  // 3. Southeast Harbor Ocean & Dock Pier
  const waterGeo = trackGeo(new THREE.CircleGeometry(280, 48));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e4e6e',
      roughness: 0.25,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(HARBOR_CENTER.x, HARBOR_WATER_LEVEL, HARBOR_CENTER.z);
  root.add(waterMesh);

  // 4. Multi-part District Buildings
  for (const b of BUILDINGS) {
    buildBuilding(root, physics, b, trackGeo, trackMat);
  }

  // 5. Instanced Pine Trees & Valley Foliage (strictly clear of roads & buildings)
  buildInstancedTrees(root, physics, trackGeo, trackMat);

  // 6. Cycling Traffic Signals & Crosswalk Bands (anchored outside travel lanes)
  const updateSignals = buildTrafficSignals(root, physics, TRAFFIC_SIGNALS, trackGeo, trackMat);

  scene.add(root);

  return {
    root,
    update: (elapsedSec: number) => {
      updateSignals(elapsedSec);
    },
    dispose: () => {
      scene.remove(root);
      foundation.dispose();
      physics.clearWorldColliders();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

function buildBuilding(
  root: THREE.Group,
  physics: PhysicsWorld,
  b: BuildingSpec,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const groundY = b.y ?? Math.max(0, sampleTerrainHeight(b.x, b.z));
  const group = new THREE.Group();
  group.position.set(b.x, groundY, b.z);

  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.82 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.72 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.2, metalness: 0.35 }));

  const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(b.width, b.height, b.depth)), wallMat);
  body.position.y = b.height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Roof style
  if (b.roofStyle === 'hipped') {
    const roofH = 2.8;
    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.76, roofH, 4)),
      roofMat
    );
    roof.position.y = b.height + roofH * 0.5 - 0.05;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(b.width / Math.max(b.width, b.depth), 1, b.depth / Math.max(b.width, b.depth));
    roof.castShadow = true;
    group.add(roof);
  } else if (b.roofStyle === 'gable') {
    const roofH = 2.5;
    const gable = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(b.depth * 0.72, roofH, 4)), roofMat);
    gable.position.y = b.height + roofH * 0.5 - 0.05;
    gable.rotation.y = Math.PI / 4;
    gable.scale.set(b.width / b.depth, 1, 1.04);
    gable.castShadow = true;
    group.add(gable);
  } else {
    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 0.5, 0.55, b.depth + 0.5)),
      roofMat
    );
    parapet.position.y = b.height + 0.27;
    group.add(parapet);
  }

  // Porch & Door
  const doorFaceZ = b.doorSide === 'north' ? -b.depth * 0.5 - 0.08 : b.doorSide === 'south' ? b.depth * 0.5 + 0.08 : 0;
  const doorFaceX = b.doorSide === 'west' ? -b.width * 0.5 - 0.08 : b.doorSide === 'east' ? b.width * 0.5 + 0.08 : 0;
  const doorRotY = b.doorSide === 'north' || b.doorSide === 'south' ? 0 : Math.PI / 2;

  const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 3.0, 0.22)), trimMat);
  door.position.set(doorFaceX, 1.5, doorFaceZ);
  door.rotation.y = doorRotY;
  group.add(door);

  if (b.awningColor || b.hasPorch) {
    const awnMat = trackMat(
      new THREE.MeshStandardMaterial({ color: b.awningColor ?? '#cbd5e1', roughness: 0.65 })
    );
    const awn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.35, 2.2)), awnMat);
    const offSign = b.doorSide === 'north' ? -1 : 1;
    if (b.doorSide === 'north' || b.doorSide === 'south') {
      awn.position.set(0, 3.4, (b.depth * 0.5 + 1.0) * offSign);
    } else {
      const xSign = b.doorSide === 'west' ? -1 : 1;
      awn.position.set((b.width * 0.5 + 1.0) * xSign, 3.4, 0);
      awn.rotation.y = Math.PI / 2;
    }
    group.add(awn);
  }

  // Recessed front window strip
  const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(b.width * 0.6, 1.2, 0.16)), glassMat);
  win.position.set(0, b.height * 0.62, b.doorSide === 'north' ? -b.depth * 0.5 - 0.05 : b.depth * 0.5 + 0.05);
  group.add(win);

  if (b.hasChimney) {
    const ch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 2.4, 1.1)), trimMat);
    ch.position.set(b.width * 0.26, b.height + 1.3, -b.depth * 0.22);
    group.add(ch);
  }

  if (b.hasGarageWing) {
    const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 3.8, 6.2)), wallMat);
    wing.position.set(b.width * 0.5 + 2.8, 1.9, 0);
    wing.castShadow = true;
    group.add(wing);
    physics.addStaticBox({
      x: b.x + b.width * 0.5 + 2.8,
      y: groundY + 1.9,
      z: b.z,
      hx: 2.8,
      hy: 1.9,
      hz: 3.1,
    });
  }

  if (b.signText) {
    const signMat = trackMat(
      new THREE.MeshBasicMaterial({ map: getSignTexture(b.signText, b.roofColor, '#ffffff') })
    );
    const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.6, 0.25)), signMat);
    sign.position.set(0, b.height - 1.1, b.doorSide === 'north' ? -b.depth * 0.5 - 0.22 : b.depth * 0.5 + 0.22);
    group.add(sign);
  }

  root.add(group);
  physics.addStaticBox({
    x: b.x,
    y: groundY + b.height * 0.5,
    z: b.z,
    hx: b.width * 0.5,
    hy: b.height * 0.5,
    hz: b.depth * 0.5,
  });
}

function buildInstancedTrees(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const spots: Array<[number, number, number]> = [];
  for (let i = 0; i < 110; i++) {
    const a = i * 2.39996;
    const r = 135 + ((i * 37) % 520);
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    const y = sampleTerrainHeight(tx, tz);
    if (y < 0.0 || y > 28) continue;
    const roadSample = sampleSplineSurface(tx, tz);
    if (roadSample.distFromCenter < roadSample.halfWidth + 5.5) continue;
    const nearBuilding = BUILDINGS.some(
      (b) => Math.abs(tx - b.x) < b.width * 0.5 + 6 && Math.abs(tz - b.z) < b.depth * 0.5 + 6
    );
    if (nearBuilding) continue;
    spots.push([tx, tz, 0.9 + ((i % 5) * 0.14)]);
  }
  if (spots.length === 0) return;

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 2.8, 7));
  const crownGeo = trackGeo(new THREE.ConeGeometry(2.3, 4.8, 8));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6D4C3D', roughness: 0.9 }));
  const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3F7D3A', roughness: 0.84 }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, spots.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  spots.forEach(([tx, tz, sc], i) => {
    const ty = sampleTerrainHeight(tx, tz);
    dummy.position.set(tx, ty + 1.4 * sc, tz);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 4.0 * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    physics.addStaticBox({
      x: tx,
      y: ty + 1.5 * sc,
      z: tz,
      hx: 0.55 * sc,
      hy: 1.5 * sc,
      hz: 0.55 * sc,
    });
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  root.add(trunks, crowns);
}

interface SignalLamp {
  spec: TrafficSignalSpec;
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

function buildTrafficSignals(
  root: THREE.Group,
  physics: PhysicsWorld,
  signals: TrafficSignalSpec[],
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): (elapsedSec: number) => void {
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.4 }));
  const housingMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.6 }));
  const zebraMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F8FAFC' }));

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 5.4, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.16, 0.16));
  const boxGeo = trackGeo(new THREE.BoxGeometry(0.56, 1.55, 0.44));
  const lensGeo = trackGeo(new THREE.SphereGeometry(0.16, 8, 8));
  const zebraGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.025, 2.6));

  const lamps: SignalLamp[] = [];

  for (const sig of signals) {
    const [sx, , sz] = sig.position;
    const sy = getSurfaceHeightAt(sx, sz);
    const g = new THREE.Group();
    g.position.set(sx, sy, sz);
    g.rotation.y = sig.yaw;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 2.7;
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-1.5, 5.2, 0);
    const box = new THREE.Mesh(boxGeo, housingMat);
    box.position.set(-2.6, 4.7, 0);

    const redMat = trackMat(new THREE.MeshStandardMaterial({ color: '#7F1D1D', emissive: '#EF4444', emissiveIntensity: 0.1 }));
    const amberMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350F', emissive: '#F59E0B', emissiveIntensity: 0.1 }));
    const greenMat = trackMat(new THREE.MeshStandardMaterial({ color: '#14532D', emissive: '#22C55E', emissiveIntensity: 0.1 }));

    const red = new THREE.Mesh(lensGeo, redMat);
    red.position.set(-2.6, 5.15, 0.22);
    const amber = new THREE.Mesh(lensGeo, amberMat);
    amber.position.set(-2.6, 4.7, 0.22);
    const green = new THREE.Mesh(lensGeo, greenMat);
    green.position.set(-2.6, 4.25, 0.22);

    g.add(pole, arm, box, red, amber, green);

    const count = 4;
    for (let i = 0; i < count; i++) {
      const zOff = -sig.crosswalkWidth * 0.4 + (i / (count - 1)) * (sig.crosswalkWidth * 0.8);
      const stripe = new THREE.Mesh(zebraGeo, zebraMat);
      stripe.position.set(-4.5, 0.08, zOff);
      g.add(stripe);
    }

    root.add(g);
    physics.addStaticBox({ x: sx, y: sy + 2.5, z: sz, hx: 0.35, hy: 2.5, hz: 0.35 });
    lamps.push({ spec: sig, redMat, amberMat, greenMat });
  }

  return (elapsedSec: number) => {
    for (const lg of lamps) {
      const t = ((elapsedSec + lg.spec.phaseOffsetSec) % lg.spec.cycleSec) / lg.spec.cycleSec;
      lg.greenMat.emissiveIntensity = t < 0.45 ? 2.4 : 0.08;
      lg.amberMat.emissiveIntensity = t >= 0.45 && t < 0.58 ? 2.4 : 0.08;
      lg.redMat.emissiveIntensity = t >= 0.58 ? 2.4 : 0.08;
    }
  };
}
