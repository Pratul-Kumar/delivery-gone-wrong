import * as THREE from 'three';
import {
  BUILDINGS,
  HARBOR_WATER_LEVEL,
  ROAD_SPLINES,
  ROADS,
  TOWN_BOUNDS,
  TRAFFIC_SIGNALS,
  sampleTerrainHeight,
  type BuildingSpec,
  type TrafficSignalSpec,
} from '../../data/oopsvilleMap';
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

  // 1. Subdivided Heightfield Terrain across TOWN_BOUNDS (-780..780, -750..740)
  const terrainW = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
  const terrainD = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
  const terrainCenterX = (TOWN_BOUNDS.minX + TOWN_BOUNDS.maxX) * 0.5;
  const terrainCenterZ = (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5;

  const grassTex = getGrassTexture(64, 64);
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.92,
    })
  );
  const groundGeo = trackGeo(new THREE.PlaneGeometry(terrainW, terrainD, 96, 96));
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(gPos.count * 3);
  const worldVerts = new Float32Array(gPos.count * 3);

  const cGrass = new THREE.Color('#9AC86A');
  const cSlope = new THREE.Color('#6F8E54');
  const cRock = new THREE.Color('#807D77');
  const cPeak = new THREE.Color('#D4D8DF');
  const cSand = new THREE.Color('#D8C496');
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
    } else if (gy > 2.5) {
      const t = Math.min(1, (gy - 2.5) / 9.5);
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
  const groundMesh = new THREE.Mesh(groundGeo, grassMat);
  groundMesh.position.set(terrainCenterX, 0, terrainCenterZ);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Rapier trimesh collider for the full sculpted heightfield
  if (groundGeo.index) {
    const idxArr = new Uint32Array(groundGeo.index.array);
    physics.addStaticTrimesh(worldVerts, idxArr, 0.9);
  }
  // Flat safety floor underneath urban core
  physics.addStaticBox({ x: 0, y: -1.05, z: -4, hx: 230, hy: 1, hz: 215, friction: 0.9 });

  // Southeast Harbor Coastline Water Plane
  const harborWaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1D74A8',
      roughness: 0.16,
      metalness: 0.35,
      transparent: true,
      opacity: 0.82,
    })
  );
  const harborWaterGeo = trackGeo(new THREE.PlaneGeometry(580, 580));
  harborWaterGeo.rotateX(-Math.PI / 2);
  const harborWaterMesh = new THREE.Mesh(harborWaterGeo, harborWaterMat);
  harborWaterMesh.position.set(490, HARBOR_WATER_LEVEL, 450);
  harborWaterMesh.receiveShadow = true;
  root.add(harborWaterMesh);

  // Boundary invisible walls around expanded TOWN_BOUNDS so player/van never fall off
  const wallSpecs = [
    { x: terrainCenterX, z: TOWN_BOUNDS.minZ - 3, hx: terrainW / 2 + 10, hz: 2 },
    { x: terrainCenterX, z: TOWN_BOUNDS.maxZ + 3, hx: terrainW / 2 + 10, hz: 2 },
    { x: TOWN_BOUNDS.minX - 3, z: terrainCenterZ, hx: 2, hz: terrainD / 2 + 10 },
    { x: TOWN_BOUNDS.maxX + 3, z: terrainCenterZ, hx: 2, hz: terrainD / 2 + 10 },
  ];
  for (const w of wallSpecs) {
    physics.addStaticBox({ x: w.x, y: 12, z: w.z, hx: w.hx, hy: 18, hz: w.hz });
  }

  // 2. Textured PBR + POM Roads & Sidewalk Curbs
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
  sidewalkMat.onBeforeCompile = (shader) => {
    shader.uniforms.uHeightMap = { value: getPhotoscannedStoneHeightMap(16, 14) };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uHeightMap;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 vDir = normalize(vViewPosition);
          vec2 pomUv = vMapUv;
          float hSample = texture2D(uHeightMap, pomUv).r;
          pomUv -= vDir.xy * (1.0 - hSample) * 0.012;
          vec4 sampledDiffuseColor = texture2D(map, pomUv);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };
  const stripeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#F5E6B8', roughness: 0.65 })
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
      for (let offset = -span / 2 + 8; offset <= span / 2 - 8; offset += 8) {
        const wx = r.axis === 'x' ? r.x + offset : r.x;
        const wz = r.axis === 'z' ? r.z + offset : r.z;
        // Leave intersections clean using world coordinates
        if (r.axis === 'x' && (Math.abs(wx) < 9 || Math.abs(Math.abs(wx) - 124) < 9)) {
          continue;
        }
        if (
          r.axis === 'z' &&
          (Math.abs(wz) < 9 || Math.abs(wz + 108) < 9 || Math.abs(wz - 100) < 9)
        ) {
          continue;
        }
        dummy.position.set(wx, 0.065, wz);
        dummy.rotation.set(0, r.axis === 'x' ? 0 : Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stripeMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // Sweeping curved road corners + red/white racing curbs on the expanded outer loop
  const curveCenters: Array<{ x: number; z: number; startAngle: number }> = [
    { x: -146, z: -130, startAngle: Math.PI },
    { x: 146, z: -130, startAngle: Math.PI * 1.5 },
    { x: 146, z: 122, startAngle: 0 },
    { x: -146, z: 122, startAngle: Math.PI * 0.5 },
  ];
  const curveAsphaltGeo = trackGeo(new THREE.RingGeometry(12, 24, 18, 1, 0, Math.PI / 2));
  curveAsphaltGeo.rotateX(-Math.PI / 2);
  const curveCurbMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.72 }));
  const curveCurbGeo = trackGeo(new THREE.RingGeometry(24, 25.4, 18, 1, 0, Math.PI / 2));
  curveCurbGeo.rotateX(-Math.PI / 2);
  for (const c of curveCenters) {
    const arc = new THREE.Mesh(curveAsphaltGeo, roadMat);
    arc.position.set(c.x, 0.032, c.z);
    arc.rotation.y = c.startAngle;
    arc.receiveShadow = true;
    const curb = new THREE.Mesh(curveCurbGeo, curveCurbMat);
    curb.position.set(c.x, 0.045, c.z);
    curb.rotation.y = c.startAngle;
    root.add(arc, curb);
  }

  // City block sidewalk pads (raised slightly for curb feel, walkable via autostep)
  const blockPads = [
    { x: -62.5, z: -54.5, w: 108, d: 92 },
    { x: 62.5, z: -54.5, w: 108, d: 92 },
    { x: -62.5, z: 50.5, w: 108, d: 84 },
    { x: 62.5, z: 50.5, w: 108, d: 84 },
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

  // 2b. Curved Spline Roads (from ROAD_SPLINES with curbs, centerlines, guardrails & trimesh colliders)
  buildSplineRoad(root, physics, trackGeo, trackMat, roadMat, sidewalkMat, stripeMatrices);

  if (stripeMatrices.length > 0) {
    const stripeGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.02, 0.32));
    const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeMatrices.length);
    stripes.receiveShadow = true;
    stripeMatrices.forEach((m, i) => stripes.setMatrixAt(i, m));
    stripes.instanceMatrix.needsUpdate = true;
    root.add(stripes);
  }

  // 3. Hillside Switchback Road, Guardrails & Upper Plateau
  buildHillside(root, physics, trackGeo, trackMat, grassMat, roadMat);

  // 4. Buildings (batched detail matrices for low draw calls)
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

  // 5. Public Park, Construction Zone, Parking Lot, Traffic Signals & Instanced Props
  buildPark(root, physics, trackGeo, trackMat);
  buildConstructionZone(root, physics, trackGeo, trackMat);
  buildParkingLot(root, trackGeo, trackMat);
  buildInstancedTownProps(root, physics, trackGeo, trackMat);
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

function buildHillside(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  grassMat: THREE.Material,
  roadMat: THREE.Material
): void {
  const railMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.55 }));
  const postMat = trackMat(new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.6 }));

  const addGuardrail = (x: number, y: number, z: number, lenX: number, lenZ: number, rotX = 0) => {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lenX, 0.55, lenZ)),
      railMat
    );
    rail.position.set(x, y, z);
    rail.rotation.x = rotX;
    rail.castShadow = true;
    root.add(rail);
    physics.addStaticBox({
      x,
      y,
      z,
      hx: lenX / 2,
      hy: 0.45,
      hz: lenZ / 2,
      rotX,
    });
  };

  // Connector road from West St (x=-124) to Ramp 1 base (x=-150, z=-20)
  const conn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 0.06, 12)), roadMat);
  conn.position.set(-139, 0.03, -20);
  conn.receiveShadow = true;
  root.add(conn);

  // Switchback Ramp 1: rises from z=-26 (y=0) to z=-68 (y=4.5) at x=-150, width=12
  const ramp1Run = 42;
  const ramp1Rise = 4.5;
  const ramp1Len = Math.hypot(ramp1Run, ramp1Rise);
  const angle1 = Math.atan2(ramp1Rise, ramp1Run);
  const ramp1Group = new THREE.Group();
  ramp1Group.position.set(-150, ramp1Rise / 2 - 0.15, -47);
  ramp1Group.rotation.x = angle1;

  const ramp1Mesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12, 0.5, ramp1Len)),
    roadMat
  );
  ramp1Mesh.receiveShadow = true;
  ramp1Mesh.castShadow = true;
  ramp1Group.add(ramp1Mesh);

  for (const side of [-5.8, 5.8]) {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.65, ramp1Len)),
      railMat
    );
    rail.position.set(side, 0.55, 0);
    ramp1Group.add(rail);

    const post = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 0.7, 0.36)),
      postMat
    );
    post.position.set(side, 0.5, 0);
    ramp1Group.add(post);
  }
  root.add(ramp1Group);

  physics.addStaticBox({
    x: -150,
    y: ramp1Rise / 2 - 0.15,
    z: -47,
    hx: 6,
    hy: 0.25,
    hz: ramp1Len / 2,
    rotX: angle1,
    friction: 0.95,
  });
  for (const side of [-5.8, 5.8]) {
    physics.addStaticBox({
      x: -150 + side,
      y: ramp1Rise / 2 + 0.4,
      z: -47,
      hx: 0.18,
      hy: 0.4,
      hz: ramp1Len / 2,
      rotX: angle1,
    });
  }

  // Mid-Hill Switchback Landing: x = -180..-144 (w=36), z = -88..-68 (d=20), top y = 4.5
  const midMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36, 4.5, 20)),
    grassMat
  );
  midMesh.position.set(-162, 2.25, -78);
  midMesh.receiveShadow = true;
  midMesh.castShadow = true;
  root.add(midMesh);
  physics.addStaticBox({
    x: -162,
    y: 2.25,
    z: -78,
    hx: 18,
    hy: 2.25,
    hz: 10,
  });

  const midAsphalt = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(34, 0.08, 18)),
    roadMat
  );
  midAsphalt.position.set(-162, 4.54, -78);
  midAsphalt.receiveShadow = true;
  root.add(midAsphalt);

  // Mid-landing outer guardrails (leaving Ramp 1 south entry and Ramp 2 north exit clear)
  addGuardrail(-179.7, 4.85, -78, 0.35, 20);
  addGuardrail(-144.3, 4.85, -78, 0.35, 20);
  addGuardrail(-168, 4.85, -68.3, 24, 0.35);
  addGuardrail(-155, 4.85, -87.7, 22, 0.35);

  // Switchback Ramp 2: rises from z=-88 (y=4.5) to z=-126 (y=9.0) at x=-172, width=12
  const ramp2Run = 38;
  const ramp2Rise = 4.5;
  const ramp2Len = Math.hypot(ramp2Run, ramp2Rise);
  const angle2 = Math.atan2(ramp2Rise, ramp2Run);
  const ramp2Group = new THREE.Group();
  ramp2Group.position.set(-172, 4.5 + ramp2Rise / 2 - 0.15, -107);
  ramp2Group.rotation.x = angle2;

  const ramp2Mesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12, 0.5, ramp2Len)),
    roadMat
  );
  ramp2Mesh.receiveShadow = true;
  ramp2Mesh.castShadow = true;
  ramp2Group.add(ramp2Mesh);

  for (const side of [-5.8, 5.8]) {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.65, ramp2Len)),
      railMat
    );
    rail.position.set(side, 0.55, 0);
    ramp2Group.add(rail);
  }
  root.add(ramp2Group);

  physics.addStaticBox({
    x: -172,
    y: 4.5 + ramp2Rise / 2 - 0.15,
    z: -107,
    hx: 6,
    hy: 0.25,
    hz: ramp2Len / 2,
    rotX: angle2,
    friction: 0.95,
  });
  for (const side of [-5.8, 5.8]) {
    physics.addStaticBox({
      x: -172 + side,
      y: 4.5 + ramp2Rise / 2 + 0.4,
      z: -107,
      hx: 0.18,
      hy: 0.4,
      hz: ramp2Len / 2,
      rotX: angle2,
    });
  }

  // Upper Plateau: x = -194..-134 (w=60), z = -176..-126 (d=50), top at y = 9.0
  const plateauW = 60;
  const plateauD = 50;
  const plateauH = 9.0;
  const plateauMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(plateauW, plateauH, plateauD)),
    grassMat
  );
  plateauMesh.position.set(-164, plateauH / 2, -151);
  plateauMesh.receiveShadow = true;
  plateauMesh.castShadow = true;
  root.add(plateauMesh);
  physics.addStaticBox({
    x: -164,
    y: plateauH / 2,
    z: -151,
    hx: plateauW / 2,
    hy: plateauH / 2,
    hz: plateauD / 2,
  });

  // Hillside asphalt top turnaround pad in front of Villa #16
  const padMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24, 0.08, 38)),
    roadMat
  );
  padMesh.position.set(-152, 9.04, -145);
  padMesh.receiveShadow = true;
  root.add(padMesh);

  // Upper plateau perimeter guardrails (leaving Ramp 2 entrance x=-178..-166 open)
  addGuardrail(-193.7, 9.35, -151, 0.35, 50);
  addGuardrail(-134.3, 9.35, -151, 0.35, 50);
  addGuardrail(-164, 9.35, -175.7, 60, 0.35);
  addGuardrail(-186, 9.35, -126.3, 16, 0.35);
  addGuardrail(-150, 9.35, -126.3, 32, 0.35);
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
  const baseY = (b.y ?? 0) + 0.14;
  const group = new THREE.Group();
  group.position.set(b.x, baseY, b.z);

  const wallTex = getBuildingWallTexture(b.wallColor, b.roofStyle === 'flat' ? 'flat' : 'gable');
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8 })
  );
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.72 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#222B36', roughness: 0.6 }));

  // Main body
  const body = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(b.width, b.height, b.depth)),
    wallMat
  );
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

  // Roof + rooftop detail (flat, gable, hipped)
  const wallTexStyle = b.roofStyle === 'flat' ? 'flat' : 'gable';
  void wallTexStyle;
  if (b.roofStyle === 'hipped') {
    const roofH = 2.8;
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.78, roofH, 4));
    const roof = new THREE.Mesh(roofGeo, roofMat);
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
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.74, roofH, 4));
    const roof = new THREE.Mesh(roofGeo, roofMat);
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

  // Door & Recessed Window Grids on front side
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

  // Porch (raised deck + columns + canopy)
  if (b.hasPorch) {
    const porchW = Math.min(frontSpan * 0.58, 6.2);
    const porchDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(porchW, 0.35, 2.2)),
      trimMat
    );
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
      const col = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 2.75, 0.24)),
        trimMat
      );
      col.position.set(px, 1.55, halfFront + 2.0);
      frontGroup.add(col);
    }
  }

  // Balcony (upper deck + safety rail)
  if (b.hasBalcony && b.height >= 5.2) {
    const balW = Math.min(frontSpan * 0.48, 5.2);
    const balDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(balW, 0.22, 1.5)),
      trimMat
    );
    balDeck.position.set(0, b.height * 0.56, halfFront + 0.75);
    const balRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(balW, 0.75, 0.12)),
      trimMat
    );
    balRail.position.set(0, b.height * 0.56 + 0.45, halfFront + 1.45);
    frontGroup.add(balDeck, balRail);
  }

  // Attached Garage Wing
  if (b.hasGarageWing) {
    const gw = 4.8;
    const gh = Math.min(b.height * 0.72, 4.0);
    const gd = b.depth * 0.78;
    const garageBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(gw, gh, gd)),
      wallMat
    );
    garageBody.position.set(b.width / 2 + gw / 2 - 0.1, gh / 2, 0);
    garageBody.castShadow = true;
    garageBody.receiveShadow = true;

    const garageRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(gw + 0.4, 0.3, gd + 0.4)),
      roofMat
    );
    garageRoof.position.set(b.width / 2 + gw / 2 - 0.1, gh + 0.15, 0);

    const garageDoor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.4, gh * 0.68, 0.16)),
      trimMat
    );
    garageDoor.position.set(b.width / 2 + gw / 2 - 0.1, gh * 0.34, gd / 2 + 0.05);
    group.add(garageBody, garageRoof, garageDoor);
  }

  // Plinth base trim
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
    new THREE.MeshStandardMaterial({
      color: '#88D1F5',
      roughness: 0.18,
      metalness: 0.2,
    })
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

  // Fountain in park center (-92, 50)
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

  // Unfinished steel frame + stunt ramp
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

  const rampMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.65 }));
  const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.4, 9.0)), rampMat);
  ramp.position.set(74, 1.0, -68);
  ramp.rotation.x = -0.22;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  root.add(ramp);
  physics.addStaticBox({ x: 74, y: 1.0, z: -68, hx: 2.8, hy: 0.2, hz: 4.5, rotX: -0.22 });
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

function buildInstancedTownProps(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): void {
  const dummy = new THREE.Object3D();

  // Trees with generous roadside clearance
  const treeCoords: Array<[number, number, number]> = [
    [-108, 22, 1.15],
    [-108, 78, 1.05],
    [-76, 22, 1.0],
    [-76, 78, 1.2],
    [-108, -24, 1.1],
    [-68, -24, 0.95],
    [-20, -68, 1.1],
    [48, -64, 1.05],
    [-180, -165, 1.3],
    [-186, -138, 1.2],
    [144, -60, 1.25],
    [144, 24, 1.2],
    [-144, 72, 1.25],
    [42, 118, 1.2],
    [-54, 118, 1.15],
    [144, 86, 1.2],
    [-144, -96, 1.15],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.44, 2.5, 7));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getPhotoscannedBarkTexture(),
      roughness: 0.9,
    })
  );
  const leavesLowerGeo = trackGeo(new THREE.ConeGeometry(2.0, 3.2, 7));
  const leavesUpperGeo = trackGeo(new THREE.ConeGeometry(1.45, 2.6, 7));
  const leavesMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getFoliageTexture('#589A55'),
      roughness: 0.78,
    })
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

  // Photoscanned Displaced Boulders around Lake Shore, Park, & Hillside (1 InstancedMesh draw call)
  const boulderGeo = trackGeo(new THREE.IcosahedronGeometry(1.15, 1));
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
  const boulderCoords: Array<[number, number, number, number]> = [
    [134, 126, 0, 1.3],
    [142, 168, 0, 1.5],
    [186, 162, 0, 1.7],
    [192, 128, 0, 1.2],
    [-108, 48, 0, 1.1],
    [-184, -148, 9.0, 1.4],
    [-142, -166, 9.0, 1.25],
  ];
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCoords.length);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  boulderCoords.forEach(([bx, bz, by, sc], idx) => {
    dummy.position.set(bx, by + 0.55 * sc, bz);
    dummy.rotation.set(idx * 0.4, idx * 1.2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    boulders.setMatrixAt(idx, dummy.matrix);
  });
  boulders.instanceMatrix.needsUpdate = true;
  root.add(boulders);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const leavesLower = new THREE.InstancedMesh(leavesLowerGeo, leavesMat, treeCoords.length);
  const leavesUpper = new THREE.InstancedMesh(leavesUpperGeo, leavesMat, treeCoords.length);
  trunks.castShadow = true;
  leavesLower.castShadow = true;
  leavesLower.receiveShadow = true;
  leavesUpper.castShadow = true;
  leavesUpper.receiveShadow = true;

  treeCoords.forEach(([tx, tz, scale], idx) => {
    const baseY = tx < -132 && tz < -124 ? 9.0 : 0.0;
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

  // Streetlights set back from wider 14m roads (at +-9.5m)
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
    dummy.position.set(lx, 2.7, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 5.35, lz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);

    physics.addStaticBox({ x: lx, y: 2.6, z: lz, hx: 0.22, hy: 2.6, hz: 0.22 });
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  root.add(poles, bulbs);

  // Instanced Park Benches around fountain (-92, 50)
  const benchSeats = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(2.2, 0.28, 0.72)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.85 })),
    4
  );
  const benchCoords: Array<[number, number, number]> = [
    [-82, 42, 0],
    [-82, 58, 0],
    [-102, 42, Math.PI],
    [-102, 58, Math.PI],
  ];
  benchCoords.forEach(([bx, bz, ry], idx) => {
    dummy.position.set(bx, 0.44, bz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchSeats.setMatrixAt(idx, dummy.matrix);
    physics.addStaticBox({ x: bx, y: 0.44, z: bz, hx: 1.1, hy: 0.32, hz: 0.38 });
  });
  benchSeats.instanceMatrix.needsUpdate = true;
  root.add(benchSeats);

  // Residential Fences (instanced white picket rails)
  const fenceSpecs: Array<[number, number, number]> = [
    [-90, -52, 0],
    [-40, -52, 0],
    [30, -52, 0],
    [-66, -64, 0],
    [30, -64, 0],
    [-102, -38, Math.PI / 2],
    [42, -38, Math.PI / 2],
  ];
  const fences = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(5.5, 0.9, 0.18)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#F3F4F6', roughness: 0.8 })),
    fenceSpecs.length
  );
  fenceSpecs.forEach(([fx, fz, ry], idx) => {
    dummy.position.set(fx, 0.58, fz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fences.setMatrixAt(idx, dummy.matrix);
    physics.addStaticBox({
      x: fx,
      y: 0.58,
      z: fz,
      hx: ry === 0 ? 2.75 : 0.14,
      hy: 0.45,
      hz: ry === 0 ? 0.14 : 2.75,
    });
  });
  fences.instanceMatrix.needsUpdate = true;
  root.add(fences);

  // Instanced Traffic Signs at main intersections (with wide curb clearance)
  const signCoords: Array<[number, number]> = [
    [-9.2, -9.2],
    [9.2, 9.2],
    [-115, -9.2],
    [115, 9.2],
  ];
  const signPoles = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6)),
    poleMat,
    signCoords.length
  );
  const signHeadGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 8));
  signHeadGeo.rotateX(Math.PI / 2);
  const signHeads = new THREE.InstancedMesh(
    signHeadGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: '#F16B59', roughness: 0.5 })),
    signCoords.length
  );
  signCoords.forEach(([sx, sz], idx) => {
    dummy.position.set(sx, 1.45, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    signPoles.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(sx, 2.85, sz);
    dummy.updateMatrix();
    signHeads.setMatrixAt(idx, dummy.matrix);
  });
  signPoles.instanceMatrix.needsUpdate = true;
  signHeads.instanceMatrix.needsUpdate = true;
  root.add(signPoles, signHeads);

  // Parked static vehicles in roomier parking lot & residential curb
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
    carGroup.position.set(car.x, 0.14, car.z);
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

    for (const [wx, wz] of [
      [-0.88, 1.3],
      [0.88, 1.3],
      [-0.88, -1.3],
      [0.88, -1.3],
    ]) {
      const wheel = new THREE.Mesh(carWheelGeo, carWheelMat);
      wheel.position.set(wx!, 0.35, wz!);
      const rim = new THREE.Mesh(carRimGeo, carRimMat);
      wheel.add(rim);
      carGroup.add(wheel);
    }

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

function buildSplineRoad(
  root: THREE.Group,
  physics: PhysicsWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  roadMat: THREE.Material,
  sidewalkMat: THREE.Material,
  stripeMatrices: THREE.Matrix4[]
): void {
  const railMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.5 }));
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  for (const spec of ROAD_SPLINES) {
    const vecPoints = spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(vecPoints, Boolean(spec.closed));
    const segments = spec.closed ? 96 : 64;
    const halfWidth = spec.width / 2;
    const curbWidth = 0.75;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const curbPositions: number[] = [];
    const curbUvs: number[] = [];
    const curbIndices: number[] = [];

    const guardrailMatrices: THREE.Matrix4[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      right.crossVectors(tangent, up).normalize();

      const lx = pt.x - right.x * halfWidth;
      const lz = pt.z - right.z * halfWidth;
      const rx = pt.x + right.x * halfWidth;
      const rz = pt.z + right.z * halfWidth;

      const roadY =
        Math.max(
          pt.y,
          sampleTerrainHeight(pt.x, pt.z),
          sampleTerrainHeight(lx, lz),
          sampleTerrainHeight(rx, rz)
        ) + 0.35;

      positions.push(lx, roadY, lz, rx, roadY, rz);
      uvs.push(0, t * 18, 1, t * 18);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }

      if (spec.hasCurbs) {
        const clx = pt.x - right.x * (halfWidth + curbWidth);
        const clz = pt.z - right.z * (halfWidth + curbWidth);
        const crx = pt.x + right.x * (halfWidth + curbWidth);
        const crz = pt.z + right.z * (halfWidth + curbWidth);
        const cy = roadY + 0.08;
        curbPositions.push(clx, cy, clz, lx, cy, lz, rx, cy, rz, crx, cy, crz);
        curbUvs.push(0, t * 18, 0.2, t * 18, 0.8, t * 18, 1, t * 18);
        if (i < segments) {
          const cb = i * 4;
          curbIndices.push(
            cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5,
            cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7
          );
        }
      }

      if (spec.hasCenterLine && i > 1 && i < segments - 1 && i % 2 === 0) {
        dummy.position.set(pt.x, roadY + 0.04, pt.z);
        dummy.rotation.set(0, -Math.atan2(tangent.z, tangent.x), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stripeMatrices.push(dummy.matrix.clone());
      }

      if (spec.hasGuardrails && i < segments && i % 2 === 0) {
        const yaw = Math.atan2(tangent.x, tangent.z);
        for (const side of [-1, 1]) {
          const gx = pt.x + right.x * side * (halfWidth + 0.55);
          const gz = pt.z + right.z * side * (halfWidth + 0.55);
          dummy.position.set(gx, roadY + 0.45, gz);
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

    const splineMesh = new THREE.Mesh(geo, roadMat);
    splineMesh.receiveShadow = true;
    root.add(splineMesh);

    // Rapier trimesh collider for smooth continuous drive surface (including hillside switchbacks)
    physics.addStaticTrimesh(new Float32Array(positions), new Uint32Array(indices), 0.95);

    if (spec.hasCurbs && curbPositions.length > 0) {
      const curbGeo = trackGeo(new THREE.BufferGeometry());
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
      curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
      curbGeo.setIndex(curbIndices);
      curbGeo.computeVertexNormals();
      const curbMesh = new THREE.Mesh(curbGeo, sidewalkMat);
      curbMesh.receiveShadow = true;
      root.add(curbMesh);
    }

    if (guardrailMatrices.length > 0) {
      const segLen = Math.max(2.5, curve.getLength() / (segments * 0.55));
      const railGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.52, segLen));
      const railInst = new THREE.InstancedMesh(railGeo, railMat, guardrailMatrices.length);
      guardrailMatrices.forEach((m, idx) => railInst.setMatrixAt(idx, m));
      railInst.instanceMatrix.needsUpdate = true;
      root.add(railInst);
    }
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

    // Crosswalk zebra stripes near the intersection
    const cwWidth = sig.crosswalkWidth ?? 12;
    const count = Math.max(4, Math.floor(cwWidth / 1.8));
    for (let i = 0; i < count; i++) {
      const zOff = -cwWidth * 0.45 + (i / Math.max(1, count - 1)) * (cwWidth * 0.9);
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
      lg.greenMat.emissiveIntensity = isGreen ? 2.2 : 0.08;
      lg.amberMat.emissiveIntensity = isAmber ? 2.2 : 0.08;
      lg.redMat.emissiveIntensity = isRed ? 2.2 : 0.08;
    }
  };
}
