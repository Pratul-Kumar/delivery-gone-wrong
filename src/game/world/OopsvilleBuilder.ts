import * as THREE from 'three';
import {
  getAsphaltBumpMap,
  getAsphaltRoughnessMap,
  getAsphaltTexture,
  getBuildingWallTexture,
  getFoliageTexture,
  getGrassTexture,
  getPhotoscannedBarkTexture,
  getPhotoscannedStoneHeightMap,
  getPhotoscannedStoneTexture,
  getSidewalkTexture,
  getSignTexture,
} from '../engine/ProceduralTextures';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import {
  createHighPolySedanBodyGeometry,
  createHighPolySedanGlassGeometry,
} from '../vehicle/CarGeometry';
import { SHARED_WIND_UNIFORM, SUN_DIRECTION } from './AtmosphereSystem';
import {
  BUILDINGS,
  HARBOR_CENTER,
  HARBOR_WATER_LEVEL,
  ROAD_SPLINES,
  ROADS,
  TOWN_BOUNDS,
  TRAFFIC_SIGNALS,
  getSurfaceHeightAt,
  sampleTerrainHeight,
  type BuildingSpec,
  type TrafficSignalSpec,
} from './oopsvilleMap';

export interface WorldBuildResult {
  root: THREE.Group;
  update: (elapsedSec: number) => void;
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

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Subdivided Sculpted Heightfield across TOWN_BOUNDS (-780..780, -750..740)
  const terrainW = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
  const terrainD = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
  const terrainCenterX = (TOWN_BOUNDS.minX + TOWN_BOUNDS.maxX) * 0.5;
  const terrainCenterZ = (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5;

  const grassTex = getGrassTexture(72, 72);
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.92,
    })
  );

  const groundGeo = trackGeo(new THREE.PlaneGeometry(terrainW, terrainD, 64, 64));
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(gPos.count * 3);
  const worldVerts = new Float32Array(gPos.count * 3);

  const cGrass = new THREE.Color('#97C868');
  const cSlope = new THREE.Color('#6F8E52');
  const cRock = new THREE.Color('#837F78');
  const cPeak = new THREE.Color('#DCE2E8');
  const cSand = new THREE.Color('#DBC696');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i) + terrainCenterX;
    const gz = gPos.getZ(i) + terrainCenterZ;
    const gy = sampleTerrainHeight(gx, gz);
    gPos.setY(i, gy);

    worldVerts[i * 3] = gx;
    worldVerts[i * 3 + 1] = gy;
    worldVerts[i * 3 + 2] = gz;

    if (gy < -0.2) {
      tmpColor.copy(cSand);
    } else if (gy > 26) {
      tmpColor.copy(cPeak);
    } else if (gy > 12) {
      const t = Math.min(1, (gy - 12) / 14);
      tmpColor.copy(cRock).lerp(cPeak, t * 0.55);
    } else if (gy > 2.2) {
      const t = Math.min(1, (gy - 2.2) / 9.8);
      tmpColor.copy(cSlope).lerp(cRock, t);
    } else {
      tmpColor.copy(cGrass);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const groundMesh = new THREE.Mesh(groundGeo, terrainMat);
  groundMesh.position.set(terrainCenterX, 0, terrainCenterZ);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  if (groundGeo.index) {
    physics.addStaticTrimesh(worldVerts, new Uint32Array(groundGeo.index.array), 0.9);
  }
  // Safety slab under urban core
  physics.addStaticBox({ x: 0, y: -1.05, z: -4, hx: 195, hy: 1, hz: 185, friction: 0.9 });

  // Boundary invisible perimeter walls along TOWN_BOUNDS
  const wallSpecs = [
    { x: terrainCenterX, z: TOWN_BOUNDS.minZ - 3, hx: terrainW / 2 + 12, hz: 2 },
    { x: terrainCenterX, z: TOWN_BOUNDS.maxZ + 3, hx: terrainW / 2 + 12, hz: 2 },
    { x: TOWN_BOUNDS.minX - 3, z: terrainCenterZ, hx: 2, hz: terrainD / 2 + 12 },
    { x: TOWN_BOUNDS.maxX + 3, z: terrainCenterZ, hx: 2, hz: terrainD / 2 + 12 },
  ];
  for (const w of wallSpecs) {
    physics.addStaticBox({ x: w.x, y: 15, z: w.z, hx: w.hx, hy: 22, hz: w.hz });
  }

  // 2. Materials for Roads & Sidewalks
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getAsphaltTexture(18, 2),
      bumpMap: getAsphaltBumpMap(18, 2),
      bumpScale: 0.035,
      roughnessMap: getAsphaltRoughnessMap(18, 2),
      color: '#B8C0C8',
      roughness: 0.86,
    })
  );
  roadMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoadHeight = { value: getAsphaltBumpMap(18, 2) };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uRoadHeight;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 vDirR = normalize(vViewPosition);
          vec2 pomRoadUv = vMapUv;
          float hRoad = texture2D(uRoadHeight, pomRoadUv).r;
          pomRoadUv -= vDirR.xy * (1.0 - hRoad) * 0.008;
          vec4 sampledDiffuseColor = texture2D(map, pomRoadUv);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };

  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getSidewalkTexture(16, 14),
      bumpMap: getPhotoscannedStoneHeightMap(16, 14),
      bumpScale: 0.025,
      color: '#DCE2E8',
      roughness: 0.86,
    })
  );

  const stripeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#F5E6B8', roughness: 0.65 })
  );
  const stripeMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // 2a. Backward-compatible Urban Grid Roads (ROADS)
  for (const r of ROADS) {
    const roadMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(r.width, 0.08, r.length)),
      roadMat
    );
    roadMesh.position.set(r.x, 0.03, r.z);
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    if (r.hasCenterLine) {
      const span = r.axis === 'x' ? r.width : r.length;
      for (let offset = -span / 2 + 10; offset <= span / 2 - 10; offset += 8.5) {
        const wx = r.axis === 'x' ? r.x + offset : r.x;
        const wz = r.axis === 'z' ? r.z + offset : r.z;
        // Never draw centerlines across intersections
        if (r.axis === 'x' && (Math.abs(wx) < 10 || Math.abs(Math.abs(wx) - 164) < 10)) {
          continue;
        }
        if (
          r.axis === 'z' &&
          (Math.abs(wz) < 10 || Math.abs(wz + 148) < 10 || Math.abs(wz - 140) < 10)
        ) {
          continue;
        }
        dummy.position.set(wx, 0.075, wz);
        dummy.rotation.set(0, r.axis === 'x' ? 0 : Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stripeMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // City block sidewalk pads
  const blockPads = [
    { x: -64, z: -56, w: 108, d: 92 },
    { x: 64, z: -56, w: 108, d: 92 },
    { x: -64, z: 50, w: 108, d: 80 },
    { x: 64, z: 50, w: 108, d: 80 },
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

  // 2b. Curved Banked Asphalt Road Splines (Outer Ring, Mountain Switchbacks, Central S-Curve)
  buildCurvedRoadSplines(root, physics, trackGeo, trackMat, roadMat, sidewalkMat, stripeMatrices);

  if (stripeMatrices.length > 0) {
    const stripeGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.025, 0.34));
    const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeMatrices.length);
    stripes.receiveShadow = true;
    stripeMatrices.forEach((m, i) => stripes.setMatrixAt(i, m));
    stripes.instanceMatrix.needsUpdate = true;
    root.add(stripes);
  }

  // 3. Multi-Part Buildings (Flat / Gable / Hipped, Porches, Garages, Balconies, Chimneys)
  const detailBatches: BuildingDetailBatches = {
    doorFrames: [],
    doors: [],
    winFrames: [],
    winPanes: [],
    mullions: [],
    chimneys: [],
    hvacs: [],
    brackets: [],
  };
  for (const b of BUILDINGS) {
    buildBuilding(root, physics, b, trackGeo, trackMat, detailBatches);
  }
  flushBuildingDetailBatches(root, trackGeo, trackMat, detailBatches);

  // 4. Park, Construction Zone, Parking Lot, Harbor Pier & Instanced Foliage/Props
  buildPark(root, physics, trackGeo, trackMat);
  buildConstructionZone(root, physics, trackGeo, trackMat);
  buildParkingLot(root, trackGeo, trackMat);
  buildHarborPier(root, physics, trackGeo, trackMat);
  buildInstancedTownProps(root, physics, trackGeo, trackMat);

  // 5. Cycling Traffic Signals & Intersection Crosswalks
  const updateSignals = buildTrafficSignals(root, physics, TRAFFIC_SIGNALS, trackGeo, trackMat);

  scene.add(root);

  return {
    root,
    update: (elapsedSec: number) => {
      updateSignals(elapsedSec);
    },
    dispose: () => {
      scene.remove(root);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

function buildCurvedRoadSplines(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  roadMat: THREE.Material,
  sidewalkMat: THREE.Material,
  stripeMatrices: THREE.Matrix4[]
): void {
  const railMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.48 }));
  const skirtMat = trackMat(new THREE.MeshStandardMaterial({ color: '#59636E', roughness: 0.9 }));
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  const prevTan = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  for (const spec of ROAD_SPLINES) {
    const curve = new THREE.CatmullRomCurve3(
      spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      spec.closed
    );
    const segments = spec.closed ? 64 : 44;
    const halfW = spec.width * 0.5;
    const curbW = 0.85;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const curbPos: number[] = [];
    const curbUvs: number[] = [];
    const curbIdx: number[] = [];

    const skirtPos: number[] = [];
    const skirtIdx: number[] = [];

    const guardrailMatrices: THREE.Matrix4[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      right.crossVectors(tangent, up).normalize();

      // Banked curvature roll
      let bankAngle = 0;
      if (i > 0) {
        const crossY = prevTan.z * tangent.x - prevTan.x * tangent.z;
        bankAngle = Math.max(-0.085, Math.min(0.085, crossY * spec.bankStrength * 42));
      }
      prevTan.copy(tangent);

      const bankLift = Math.sin(bankAngle) * halfW;
      const lx = pt.x - right.x * halfW;
      const lz = pt.z - right.z * halfW;
      const rx = pt.x + right.x * halfW;
      const rz = pt.z + right.z * halfW;

      const ly = pt.y - bankLift;
      const ry = pt.y + bankLift;

      positions.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, t * 24, 1, t * 24);

      if (i < segments) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }

      // Vertical embankment skirt down into terrain (-0.9m) so slopes never gap
      skirtPos.push(lx, ly, lz, lx, ly - 0.9, lz, rx, ry, rz, rx, ry - 0.9, rz);
      if (i < segments) {
        const sb = i * 4;
        skirtIdx.push(
          sb, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4,
          sb + 2, sb + 6, sb + 3, sb + 3, sb + 6, sb + 7
        );
      }

      if (spec.hasCurbs) {
        const clx = pt.x - right.x * (halfW + curbW);
        const clz = pt.z - right.z * (halfW + curbW);
        const crx = pt.x + right.x * (halfW + curbW);
        const crz = pt.z + right.z * (halfW + curbW);
        curbPos.push(
          clx, ly + 0.09, clz, lx, ly + 0.09, lz,
          rx, ry + 0.09, rz, crx, ry + 0.09, crz
        );
        curbUvs.push(0, t * 24, 0.2, t * 24, 0.8, t * 24, 1, t * 24);
        if (i < segments) {
          const cb = i * 4;
          curbIdx.push(
            cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5,
            cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7
          );
        }
      }

      if (spec.hasCenterLine && i > 1 && i < segments - 1 && i % 2 === 0) {
        dummy.position.set(pt.x, pt.y + 0.04, pt.z);
        dummy.rotation.set(0, -Math.atan2(tangent.z, tangent.x), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stripeMatrices.push(dummy.matrix.clone());
      }

      if (spec.hasGuardrails && i < segments && i % 2 === 0) {
        const yaw = Math.atan2(tangent.x, tangent.z);
        for (const side of [-1, 1]) {
          const gx = pt.x + right.x * side * (halfW + 0.55);
          const gz = pt.z + right.z * side * (halfW + 0.55);
          const gy = (side < 0 ? ly : ry) + 0.44;
          dummy.position.set(gx, gy, gz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          guardrailMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.receiveShadow = true;
    root.add(mesh);

    // Exact Rapier trimesh collider for smooth banked/curved driving
    physics.addStaticTrimesh(new Float32Array(positions), new Uint32Array(indices), 0.96);

    const skirtGeo = trackGeo(new THREE.BufferGeometry());
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    skirtGeo.setIndex(skirtIdx);
    skirtGeo.computeVertexNormals();
    root.add(new THREE.Mesh(skirtGeo, skirtMat));

    if (spec.hasCurbs && curbPos.length > 0) {
      const curbGeo = trackGeo(new THREE.BufferGeometry());
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
      curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
      curbGeo.setIndex(curbIdx);
      curbGeo.computeVertexNormals();
      const curbMesh = new THREE.Mesh(curbGeo, sidewalkMat);
      curbMesh.receiveShadow = true;
      root.add(curbMesh);
    }

    if (guardrailMatrices.length > 0) {
      const segLen = Math.max(3.0, curve.getLength() / (segments * 0.55));
      const railGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.5, segLen));
      const rails = new THREE.InstancedMesh(railGeo, railMat, guardrailMatrices.length);
      guardrailMatrices.forEach((m, idx) => rails.setMatrixAt(idx, m));
      rails.instanceMatrix.needsUpdate = true;
      root.add(rails);
    }
  }
}

interface BuildingDetailBatches {
  doorFrames: THREE.Matrix4[];
  doors: THREE.Matrix4[];
  winFrames: THREE.Matrix4[];
  winPanes: THREE.Matrix4[];
  mullions: THREE.Matrix4[];
  chimneys: THREE.Matrix4[];
  hvacs: THREE.Matrix4[];
  brackets: THREE.Matrix4[];
}

function buildBuilding(
  root: THREE.Group,
  physics: PhysicsWorld,
  b: BuildingSpec,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  batches: BuildingDetailBatches
): void {
  const groundBase = b.y ?? sampleTerrainHeight(b.x, b.z);
  const baseY = groundBase + 0.14;
  const group = new THREE.Group();
  group.position.set(b.x, baseY, b.z);

  const wallTex = getBuildingWallTexture(b.wallColor, b.roofStyle === 'flat' ? 'flat' : 'gable');
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.72 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#222B36', roughness: 0.6 }));

  const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(b.width, b.height, b.depth)), wallMat);
  body.position.y = b.height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const detailObj = new THREE.Object3D();
  const pushWorldMatrix = (
    list: THREE.Matrix4[],
    lx: number,
    ly: number,
    lz: number,
    rotY = 0
  ) => {
    detailObj.position.set(lx, ly, lz);
    detailObj.rotation.set(0, rotY, 0);
    detailObj.scale.set(1, 1, 1);
    detailObj.updateMatrix();
    list.push(detailObj.matrix.clone());
  };

  if (b.roofStyle === 'hipped') {
    const roofH = 2.8;
    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.78, roofH, 4)),
      roofMat
    );
    roof.position.y = b.height + roofH / 2 - 0.05;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(b.width / Math.max(b.width, b.depth), 1, b.depth / Math.max(b.width, b.depth));
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const eave = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 0.9, 0.22, b.depth + 0.9)),
      trimMat
    );
    eave.position.y = b.height + 0.05;
    group.add(eave);
  } else if (b.roofStyle === 'gable') {
    const roofH = 2.6;
    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.74, roofH, 4)),
      roofMat
    );
    roof.position.y = b.height + roofH / 2 - 0.05;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);
  } else {
    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 0.5, 0.55, b.depth + 0.5)),
      roofMat
    );
    parapet.position.y = b.height + 0.22;
    parapet.castShadow = true;
    group.add(parapet);

    pushWorldMatrix(
      batches.hvacs,
      b.x - b.width * 0.22,
      baseY + b.height + 0.7,
      b.z - b.depth * 0.15
    );
  }

  if (b.hasChimney) {
    pushWorldMatrix(
      batches.chimneys,
      b.x + b.width * 0.2,
      baseY + b.height + 1.25,
      b.z - b.depth * 0.18
    );
  }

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
  const frontSpan = b.doorSide === 'east' || b.doorSide === 'west' ? b.depth : b.width;

  const sinA = Math.sin(frontAngle);
  const cosA = Math.cos(frontAngle);
  const pushFrontMatrix = (list: THREE.Matrix4[], fx: number, fy: number, fz: number) => {
    const wx = b.x + fx * cosA + fz * sinA;
    const wz = b.z - fx * sinA + fz * cosA;
    pushWorldMatrix(list, wx, baseY + fy, wz, frontAngle);
  };

  pushFrontMatrix(batches.doorFrames, 0, 1.35, halfFront + 0.03);
  pushFrontMatrix(batches.doors, 0, 1.25, halfFront + 0.06);

  const addWindow = (wx: number, wy: number) => {
    pushFrontMatrix(batches.winFrames, wx, wy, halfFront + 0.03);
    pushFrontMatrix(batches.winPanes, wx, wy, halfFront + 0.07);
    pushFrontMatrix(batches.mullions, wx, wy, halfFront + 0.08);
  };
  for (const wx of [-frontSpan * 0.3, frontSpan * 0.3]) {
    if (Math.abs(wx) < 1.6) continue;
    addWindow(wx, 2.4);
    if (b.height >= 6.4) {
      addWindow(wx, 4.7);
    }
  }

  if (b.awningColor) {
    const awningMat = trackMat(
      new THREE.MeshStandardMaterial({ color: b.awningColor, roughness: 0.65 })
    );
    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(frontSpan * 0.78, 0.26, 2.0)),
      awningMat
    );
    awning.position.set(0, 3.2, halfFront + 0.92);
    awning.rotation.x = 0.2;
    awning.castShadow = true;
    frontGroup.add(awning);

    for (const bx of [-frontSpan * 0.34, frontSpan * 0.34]) {
      pushFrontMatrix(batches.brackets, bx, 2.95, halfFront + 0.8);
    }
  }

  if (b.signText || b.houseNumber) {
    const labelText = b.signText ?? `#${b.houseNumber}`;
    const tex = getSignTexture(
      labelText,
      b.signText ? '#222B36' : '#FFFFFF',
      b.signText ? '#F5B942' : '#222B36'
    );
    const signMat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
    const signMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.signText ? 6.6 : 1.7, b.signText ? 1.5 : 0.85, 0.16)),
      signMat
    );
    signMesh.position.set(0, b.signText ? b.height - 1.25 : 3.9, halfFront + 0.11);
    frontGroup.add(signMesh);
  }

  if (b.hasPorch) {
    const porchW = Math.min(frontSpan * 0.58, 6.2);
    const porchDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(porchW, 0.35, 2.2)), trimMat);
    porchDeck.position.set(0, 0.18, halfFront + 1.1);
    porchDeck.receiveShadow = true;
    const porchRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(porchW + 0.4, 0.2, 2.4)),
      roofMat
    );
    porchRoof.position.set(0, 2.95, halfFront + 1.1);
    porchRoof.castShadow = true;
    frontGroup.add(porchDeck, porchRoof);
    for (const px of [-porchW * 0.42, porchW * 0.42]) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 2.75, 0.24)), trimMat);
      col.position.set(px, 1.55, halfFront + 2.0);
      frontGroup.add(col);
    }
  }

  if (b.hasBalcony && b.height >= 5.2) {
    const balW = Math.min(frontSpan * 0.48, 5.2);
    const balDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(balW, 0.22, 1.5)), trimMat);
    balDeck.position.set(0, b.height * 0.56, halfFront + 0.75);
    const balRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(balW, 0.75, 0.12)), trimMat);
    balRail.position.set(0, b.height * 0.56 + 0.45, halfFront + 1.45);
    frontGroup.add(balDeck, balRail);
  }

  if (b.hasGarageWing) {
    const gw = 4.6;
    const gh = Math.min(b.height * 0.72, 4.0);
    const gd = b.depth * 0.76;
    const gBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw, gh, gd)), wallMat);
    gBody.position.set(b.width / 2 + gw / 2 - 0.1, gh / 2, 0);
    gBody.castShadow = true;
    gBody.receiveShadow = true;

    const gRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw + 0.4, 0.3, gd + 0.4)), roofMat);
    gRoof.position.set(b.width / 2 + gw / 2 - 0.1, gh + 0.15, 0);

    const gDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, gh * 0.68, 0.16)), trimMat);
    gDoor.position.set(b.width / 2 + gw / 2 - 0.1, gh * 0.34, gd / 2 + 0.05);
    group.add(gBody, gRoof, gDoor);

    physics.addStaticBox({
      x: b.x + b.width / 2 + gw / 2 - 0.1,
      y: baseY + gh / 2,
      z: b.z,
      hx: gw / 2,
      hy: gh / 2,
      hz: gd / 2,
    });
  }

  const plinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(b.width + 0.28, 0.42, b.depth + 0.28)),
    trimMat
  );
  plinth.position.y = 0.21;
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

function flushBuildingDetailBatches(
  root: THREE.Group,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  batches: BuildingDetailBatches
): void {
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#222B36', roughness: 0.6 }));
  const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E8EEF5', roughness: 0.55 }));
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#88D1F5', roughness: 0.18, metalness: 0.2 })
  );
  const doorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5D4037', roughness: 0.65 }));

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    castShadow = false
  ) => {
    if (matrices.length === 0) return;
    const mesh = new THREE.InstancedMesh(trackGeo(geo), mat, matrices.length);
    mesh.castShadow = castShadow;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
  };

  addInstanced(new THREE.BoxGeometry(1.75, 2.7, 0.16), frameMat, batches.doorFrames);
  addInstanced(new THREE.BoxGeometry(1.4, 2.45, 0.18), doorMat, batches.doors);
  addInstanced(new THREE.BoxGeometry(1.55, 1.35, 0.14), frameMat, batches.winFrames);
  addInstanced(new THREE.BoxGeometry(1.25, 1.05, 0.1), glassMat, batches.winPanes);
  addInstanced(new THREE.BoxGeometry(0.08, 1.08, 0.12), frameMat, batches.mullions);
  addInstanced(new THREE.BoxGeometry(0.9, 1.5, 0.9), trimMat, batches.chimneys, true);
  addInstanced(new THREE.BoxGeometry(2.2, 0.85, 1.8), frameMat, batches.hvacs, true);
  addInstanced(new THREE.BoxGeometry(0.14, 0.14, 1.7), trimMat, batches.brackets);
}

function buildPark(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const parkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getGrassTexture(6, 8),
      color: '#93C472',
      roughness: 0.94,
    })
  );
  const parkLawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(44, 0.18, 66)), parkMat);
  parkLawn.position.set(-92, 0.09, 50);
  parkLawn.receiveShadow = true;
  root.add(parkLawn);

  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#D4D9DF', roughness: 0.8 }));
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4E9ED8', roughness: 0.12, metalness: 0.15 })
  );
  const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.4, 4.8, 0.8, 14)), stoneMat);
  basin.position.set(-92, 0.54, 50);
  basin.castShadow = true;
  basin.receiveShadow = true;
  root.add(basin);

  const water = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.9, 3.9, 0.65, 14)), waterMat);
  water.position.set(-92, 0.6, 50);
  root.add(water);

  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.9, 2.2, 10)), stoneMat);
  spire.position.set(-92, 1.35, 50);
  spire.castShadow = true;
  root.add(spire);

  physics.addStaticBox({ x: -92, y: 0.7, z: 50, hx: 4.3, hy: 0.7, hz: 4.3 });
}

function buildConstructionZone(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const dirtMat = trackMat(new THREE.MeshStandardMaterial({ color: '#B5926B', roughness: 0.96 }));
  const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 0.16, 66)), dirtMat);
  pad.position.set(86, 0.1, -54);
  pad.receiveShadow = true;
  root.add(pad);

  const beamMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E09F3E', roughness: 0.55 }));
  const framePositions = [
    [94, -72],
    [102, -72],
    [94, -56],
    [102, -56],
  ];
  for (const [fx, fz] of framePositions) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 6.5, 0.6)), beamMat);
    col.position.set(fx!, 3.35, fz!);
    col.castShadow = true;
    root.add(col);
    physics.addStaticBox({ x: fx!, y: 3.35, z: fz!, hx: 0.4, hy: 3.25, hz: 0.4 });
  }
}

function buildParkingLot(
  root: THREE.Group,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const asphalt = trackMat(
    new THREE.MeshStandardMaterial({
      map: getAsphaltTexture(4, 4),
      color: '#AAB3BC',
      roughness: 0.9,
    })
  );
  const lineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 }));

  const lot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(38, 0.16, 28)), asphalt);
  lot.position.set(32, 0.08, 72);
  lot.receiveShadow = true;
  root.add(lot);

  for (let i = 0; i < 6; i++) {
    const line = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.02, 5.8)), lineMat);
    line.position.set(19 + i * 5.2, 0.17, 77);
    root.add(line);
  }
}

function buildHarborPier(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const harborMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1A6E9E',
      roughness: 0.16,
      metalness: 0.35,
      transparent: true,
      opacity: 0.85,
    })
  );
  const oceanPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(580, 580)), harborMat);
  oceanPlane.rotation.x = -Math.PI / 2;
  oceanPlane.position.set(HARBOR_CENTER.x, HARBOR_WATER_LEVEL, HARBOR_CENTER.z);
  oceanPlane.receiveShadow = true;
  root.add(oceanPlane);

  // Wooden harbor pier deck extending out from coastline near (365, 290)
  const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8C6239', roughness: 0.86 }));
  const pierY = getSurfaceHeightAt(370, 228) + 0.2;
  const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.6, 54)), deckMat);
  pier.position.set(378, pierY, 272);
  pier.rotation.y = 0.32;
  pier.castShadow = true;
  pier.receiveShadow = true;
  root.add(pier);
  physics.addStaticBox({ x: 378, y: pierY, z: 272, hx: 8, hy: 0.3, hz: 27, rotY: 0.32 });
}

function buildInstancedTownProps(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const dummy = new THREE.Object3D();

  // Urban + Mountain Rim trees queried on exact sampleTerrainHeight(x, z)
  const treeCoords: Array<[number, number, number]> = [
    [-108, 22, 1.15],
    [-108, 78, 1.05],
    [-76, 22, 1.0],
    [-76, 78, 1.2],
    [-108, -24, 1.1],
    [-68, -24, 0.95],
    [-20, -68, 1.1],
    [48, -64, 1.05],
    [144, -60, 1.25],
    [144, 24, 1.2],
    [-144, 72, 1.25],
    [42, 118, 1.2],
    [-54, 118, 1.15],
    // Outer Mountain Rim & Foothill Pines
    [-295, -145, 1.4],
    [-345, -210, 1.5],
    [-425, -295, 1.6],
    [-475, -180, 1.5],
    [-210, -340, 1.45],
    [140, -360, 1.5],
    [320, -290, 1.45],
    [420, -180, 1.4],
    [-320, 290, 1.4],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.44, 2.5, 7));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ map: getPhotoscannedBarkTexture(), roughness: 0.9 })
  );
  const leavesLowerGeo = trackGeo(new THREE.ConeGeometry(2.0, 3.2, 7));
  const leavesUpperGeo = trackGeo(new THREE.ConeGeometry(1.45, 2.6, 7));
  const leavesMat = trackMat(
    new THREE.MeshStandardMaterial({ map: getFoliageTexture('#589A55'), roughness: 0.78 })
  );
  leavesMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: SUN_DIRECTION };
    shader.uniforms.uWindTime = SHARED_WIND_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float canopyH = max(0.0, position.y + 1.4);
        vec4 wBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        transformed.x += sin(uWindTime * 1.85 + wBase.x * 0.14 + wBase.z * 0.11) * canopyH * 0.055;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDirW = normalize(vViewPosition);
        float backLit = pow(max(dot(viewDirW, normalize(-uSunDir)), 0.0), 3.0);
        gl_FragColor.rgb += vec3(0.34, 0.44, 0.14) * backLit * 0.58;
        #include <dithering_fragment>`
      );
  };

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const leavesLower = new THREE.InstancedMesh(leavesLowerGeo, leavesMat, treeCoords.length);
  const leavesUpper = new THREE.InstancedMesh(leavesUpperGeo, leavesMat, treeCoords.length);
  trunks.castShadow = true;
  leavesLower.castShadow = true;
  leavesLower.receiveShadow = true;
  leavesUpper.castShadow = true;
  leavesUpper.receiveShadow = true;

  treeCoords.forEach(([tx, tz, scale], idx) => {
    const baseY = Math.max(0, sampleTerrainHeight(tx, tz));
    dummy.position.set(tx, baseY + 1.25 * scale, tz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, baseY + 3.2 * scale, tz);
    dummy.updateMatrix();
    leavesLower.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, baseY + 4.7 * scale, tz);
    dummy.rotation.set(0, idx * 0.7 + 0.45, 0);
    dummy.updateMatrix();
    leavesUpper.setMatrixAt(idx, dummy.matrix);

    physics.addStaticBox({
      x: tx,
      y: baseY + 1.5 * scale,
      z: tz,
      hx: 0.46 * scale,
      hy: 1.5 * scale,
      hz: 0.46 * scale,
    });
  });
  trunks.instanceMatrix.needsUpdate = true;
  leavesLower.instanceMatrix.needsUpdate = true;
  leavesUpper.instanceMatrix.needsUpdate = true;
  root.add(trunks, leavesLower, leavesUpper);

  // Rocky Mountain & Coastline Boulders
  const boulderGeo = trackGeo(new THREE.IcosahedronGeometry(1.3, 1));
  const bPos = boulderGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const n = 0.82 + 0.34 * Math.abs(Math.sin(vx * 3.1 + vy * 2.3 + vz * 1.9));
    bPos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
  }
  boulderGeo.computeVertexNormals();
  const boulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getPhotoscannedStoneTexture(2, 2),
      bumpMap: getPhotoscannedStoneHeightMap(2, 2),
      bumpScale: 0.06,
      roughness: 0.88,
    })
  );
  const boulderCoords: Array<[number, number, number]> = [
    [-255, -110, 1.5],
    [-310, -235, 1.8],
    [-395, -350, 2.2],
    [-120, -390, 2.4],
    [160, -380, 2.1],
    [340, -250, 1.9],
    [320, 255, 1.4],
    [405, 315, 1.6],
    [-108, 48, 1.1],
  ];
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCoords.length);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  boulderCoords.forEach(([bx, bz, sc], idx) => {
    const by = sampleTerrainHeight(bx, bz);
    dummy.position.set(bx, by + 0.55 * sc, bz);
    dummy.rotation.set(idx * 0.4, idx * 1.2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    boulders.setMatrixAt(idx, dummy.matrix);
  });
  boulders.instanceMatrix.needsUpdate = true;
  root.add(boulders);

  // Streetlights along main avenues
  const lampCoords: Array<[number, number]> = [
    [-82, -9.5],
    [-32, -9.5],
    [32, -9.5],
    [82, -9.5],
    [-82, 9.5],
    [32, 9.5],
    [9.5, -62],
    [-9.5, 62],
  ];
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 5.2, 6));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.5 }));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.28, 0.6));
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF9D6',
      emissive: '#FFD166',
      emissiveIntensity: 2.4,
      toneMapped: false,
    })
  );
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);
  poles.castShadow = true;
  lampCoords.forEach(([lx, lz], i) => {
    const ly = getSurfaceHeightAt(lx, lz);
    dummy.position.set(lx, ly + 2.7, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, ly + 5.35, lz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    physics.addStaticBox({ x: lx, y: ly + 2.6, z: lz, hx: 0.22, hy: 2.6, hz: 0.22 });
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  root.add(poles, bulbs);

  // Parked static sedans
  const parkedSpecs: Array<{ x: number; z: number; rotY: number; color: string }> = [
    { x: 21.6, z: 77, rotY: 0, color: '#D95D39' },
    { x: 32.0, z: 77, rotY: Math.PI, color: '#5D8AA8' },
    { x: -64, z: -13, rotY: Math.PI / 2, color: '#7FB069' },
  ];
  const carWheelGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 18));
  carWheelGeo.rotateZ(Math.PI / 2);
  const carRimGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12));
  carRimGeo.rotateZ(Math.PI / 2);
  const carWheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E2329', roughness: 0.88 }));
  const carRimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.3, metalness: 0.6 }));
  const parkedBodyGeo = trackGeo(createHighPolySedanBodyGeometry());
  const parkedGlassGeo = trackGeo(createHighPolySedanGlassGeometry());
  const parkedGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.14, metalness: 0.4 }));
  const parkedBumperGeo = trackGeo(new THREE.BoxGeometry(1.92, 0.18, 0.18));

  for (const car of parkedSpecs) {
    const carGroup = new THREE.Group();
    const cy = getSurfaceHeightAt(car.x, car.z);
    carGroup.position.set(car.x, cy + 0.08, car.z);
    carGroup.rotation.y = car.rotY;

    const body = new THREE.Mesh(
      parkedBodyGeo,
      trackMat(new THREE.MeshPhysicalMaterial({ color: car.color, roughness: 0.34, metalness: 0.22, clearcoat: 0.9 }))
    );
    body.castShadow = true;
    body.receiveShadow = true;
    const glass = new THREE.Mesh(parkedGlassGeo, parkedGlassMat);
    const fb = new THREE.Mesh(parkedBumperGeo, carWheelMat);
    fb.position.set(0, 0.34, 2.06);
    const rb = new THREE.Mesh(parkedBumperGeo, carWheelMat);
    rb.position.set(0, 0.34, -2.06);
    carGroup.add(body, glass, fb, rb);

    for (const [wx, wz] of [[-0.88, 1.3], [0.88, 1.3], [-0.88, -1.3], [0.88, -1.3]]) {
      const wheel = new THREE.Mesh(carWheelGeo, carWheelMat);
      wheel.position.set(wx!, 0.35, wz!);
      wheel.add(new THREE.Mesh(carRimGeo, carRimMat));
      carGroup.add(wheel);
    }

    root.add(carGroup);
    physics.addStaticBox({
      x: car.x,
      y: cy + 0.85,
      z: car.z,
      hx: car.rotY === Math.PI / 2 ? 1.85 : 0.95,
      hy: 0.75,
      hz: car.rotY === Math.PI / 2 ? 0.95 : 1.85,
    });
  }
}

interface SignalLampGroup {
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
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.4 }));
  const housingMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.6 }));
  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 }));

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 5.4, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.16, 0.16));
  const boxGeo = trackGeo(new THREE.BoxGeometry(0.56, 1.55, 0.44));
  const lensGeo = trackGeo(new THREE.SphereGeometry(0.16, 10, 10));
  const zebraGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.025, 2.6));

  const lampGroups: SignalLampGroup[] = [];

  for (const sig of signals) {
    const [sx, sy, sz] = sig.position;
    const g = new THREE.Group();
    g.position.set(sx, sy, sz);
    g.rotation.y = sig.yaw;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 2.7;
    pole.castShadow = true;

    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-1.5, 5.2, 0);

    const box = new THREE.Mesh(boxGeo, housingMat);
    box.position.set(-2.6, 4.7, 0);

    const redMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#7F1D1D', emissive: '#EF4444', emissiveIntensity: 0.1 })
    );
    const amberMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#78350F', emissive: '#F59E0B', emissiveIntensity: 0.1 })
    );
    const greenMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#14532D', emissive: '#22C55E', emissiveIntensity: 0.1 })
    );

    const redLens = new THREE.Mesh(lensGeo, redMat);
    redLens.position.set(-2.6, 5.15, 0.22);
    const amberLens = new THREE.Mesh(lensGeo, amberMat);
    amberLens.position.set(-2.6, 4.7, 0.22);
    const greenLens = new THREE.Mesh(lensGeo, greenMat);
    greenLens.position.set(-2.6, 4.25, 0.22);

    g.add(pole, arm, box, redLens, amberLens, greenLens);

    const count = Math.max(4, Math.floor(sig.crosswalkWidth / 1.8));
    for (let i = 0; i < count; i++) {
      const zOff = -sig.crosswalkWidth * 0.45 + (i / Math.max(1, count - 1)) * (sig.crosswalkWidth * 0.9);
      const stripe = new THREE.Mesh(zebraGeo, stripeMat);
      stripe.position.set(-4.5, 0.06, zOff);
      g.add(stripe);
    }

    root.add(g);
    physics.addStaticBox({ x: sx, y: sy + 2.5, z: sz, hx: 0.35, hy: 2.5, hz: 0.35 });
    lampGroups.push({ spec: sig, redMat, amberMat, greenMat });
  }

  return (elapsedSec: number) => {
    for (const lg of lampGroups) {
      const t = ((elapsedSec + lg.spec.phaseOffsetSec) % lg.spec.cycleSec) / lg.spec.cycleSec;
      const isGreen = t < 0.45;
      const isAmber = t >= 0.45 && t < 0.58;
      const isRed = t >= 0.58;
      lg.greenMat.emissiveIntensity = isGreen ? 2.4 : 0.08;
      lg.amberMat.emissiveIntensity = isAmber ? 2.4 : 0.08;
      lg.redMat.emissiveIntensity = isRed ? 2.4 : 0.08;
    }
  };
}
