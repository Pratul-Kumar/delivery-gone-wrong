import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import {
  ROAD_SPLINES,
  TOWN_BOUNDS,
  sampleSplineSurface,
  sampleTerrainHeight,
  type RoadSplineSpec,
} from './oopsvilleMap';

export interface FoundationBuildResult {
  group: THREE.Group;
  roadCurves: Map<string, THREE.CatmullRomCurve3>;
  sampleRoadSurfaceY: (x: number, z: number) => number;
  dispose: () => void;
}

export function buildOopsvilleFoundation(
  segments = 160,
  physics?: PhysicsWorld
): FoundationBuildResult {
  const group = new THREE.Group();
  group.name = 'oopsville-foundation';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const roadCurves = new Map<string, THREE.CatmullRomCurve3>();

  // 1. Sculpted heightfield terrain with slope/height vertex colors
  const spanX = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
  const spanZ = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
  const centerX = (TOWN_BOUNDS.minX + TOWN_BOUNDS.maxX) * 0.5;
  const centerZ = (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5;

  const terrainGeo = new THREE.PlaneGeometry(spanX, spanZ, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const worldVerts = new Float32Array(pos.count * 3);
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    let wy = sampleTerrainHeight(wx, wz);

    // Depress terrain cleanly beneath elevated/hillside spline corridors so grass never buries curved roads
    const s = sampleSplineSurface(wx, wz);
    if (s.distFromCenter < s.halfWidth + 10) {
      const targetBed = s.roadY - 0.34;
      if (wy > targetBed) {
        const blend = Math.max(0, Math.min(1, (s.distFromCenter - (s.halfWidth + 2)) / 8));
        wy = targetBed * (1 - blend) + wy * blend;
      }
    }

    pos.setX(i, wx);
    pos.setY(i, wy);
    pos.setZ(i, wz);

    worldVerts[i * 3] = wx;
    worldVerts[i * 3 + 1] = wy;
    worldVerts[i * 3 + 2] = wz;

    if (wy < -0.1) color.set('#3b5266');
    else if (wy < 3.5) color.set('#4d7c4a');
    else if (wy < 12) color.set('#6b7f46');
    else if (wy <= 36) color.set('#64748b');
    else color.set('#cbd5e1');

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  geometries.push(terrainGeo);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  materials.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  if (physics && terrainGeo.index) {
    physics.addStaticTrimesh(worldVerts, new Uint32Array(terrainGeo.index.array), 0.9);
  }

  // 2. Curved spline roads, curbs, dashed centerlines & steel guardrails
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: '#272b33',
    roughness: 0.85,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const railMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.5,
    roughness: 0.4,
  });
  const skirtMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
  materials.push(asphaltMat, curbMat, lineMat, railMat, skirtMat);

  const dashMatrices: THREE.Matrix4[] = [];
  const sampledRibbons: { x: number; z: number; halfWidth: number; y: number }[] = [];

  for (const spec of ROAD_SPLINES) {
    const built = buildSplineRibbon(
      spec,
      asphaltMat,
      curbMat,
      railMat,
      skirtMat,
      geometries,
      dashMatrices,
      physics
    );
    roadCurves.set(spec.id, built.curve);
    sampledRibbons.push(...built.segments);
    group.add(built.meshGroup);
  }

  if (dashMatrices.length > 0) {
    const dashGeo = new THREE.BoxGeometry(0.32, 0.04, 3.2);
    geometries.push(dashGeo);
    const dashInst = new THREE.InstancedMesh(dashGeo, lineMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
    dashInst.instanceMatrix.needsUpdate = true;
    group.add(dashInst);
  }

  const sampleRoadSurfaceY = (x: number, z: number): number => {
    let bestY = sampleTerrainHeight(x, z);
    let bestDistSq = Infinity;
    for (const seg of sampledRibbons) {
      const dx = x - seg.x;
      const dz = z - seg.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq && dSq <= (seg.halfWidth + 4) ** 2) {
        bestDistSq = dSq;
        bestY = seg.y;
      }
    }
    return bestY;
  };

  return {
    group,
    roadCurves,
    sampleRoadSurfaceY,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

function buildSplineRibbon(
  spec: RoadSplineSpec,
  asphaltMat: THREE.Material,
  curbMat: THREE.Material,
  railMat: THREE.Material,
  skirtMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  dashMatrices: THREE.Matrix4[],
  physics?: PhysicsWorld
) {
  const meshGroup = new THREE.Group();
  const controlPts = spec.points.map((p) => new THREE.Vector3(p.x, p.y + 0.08, p.z));
  const curve = new THREE.CatmullRomCurve3(controlPts, spec.closed, 'catmullrom', 0.45);
  const samples = spec.closed ? 140 : 96;
  const pts = curve.getPoints(samples);
  const segments: { x: number; z: number; halfWidth: number; y: number }[] = [];

  const positions: number[] = [];
  const indices: number[] = [];
  const curbPos: number[] = [];
  const curbIdx: number[] = [];
  const skirtPos: number[] = [];
  const skirtIdx: number[] = [];
  const railMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i]!;
    const t = i / (pts.length - 1);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const srcIdx = Math.min(spec.points.length - 1, Math.floor(t * spec.points.length));
    const srcPt = spec.points[srcIdx]!;
    const halfW = (srcPt.width ?? 16) * 0.5;
    const bank = (srcPt.bankAngle ?? 0) * halfW;

    const left = pt.clone().addScaledVector(right, -halfW);
    const rght = pt.clone().addScaledVector(right, halfW);
    left.y += bank;
    rght.y -= bank;

    positions.push(left.x, left.y, left.z, rght.x, rght.y, rght.z);
    segments.push({ x: pt.x, z: pt.z, halfWidth: halfW, y: pt.y });

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }

    // Continuous raised curbs along both sides of spline
    const curbW = 0.75;
    const curbL = pt.clone().addScaledVector(right, -(halfW + curbW));
    const curbR = pt.clone().addScaledVector(right, halfW + curbW);
    curbL.y = left.y + spec.curbHeight;
    curbR.y = rght.y + spec.curbHeight;
    curbPos.push(
      curbL.x, curbL.y, curbL.z, left.x, left.y + spec.curbHeight * 0.6, left.z,
      rght.x, rght.y + spec.curbHeight * 0.6, rght.z, curbR.x, curbR.y, curbR.z
    );
    if (i < pts.length - 1) {
      const cb = i * 4;
      curbIdx.push(
        cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4,
        cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6
      );
    }

    // Vertical embankment skirts so hillside roads join cleanly to terrain
    skirtPos.push(
      left.x, left.y, left.z, left.x, left.y - 1.2, left.z,
      rght.x, rght.y, rght.z, rght.x, rght.y - 1.2, rght.z
    );
    if (i < pts.length - 1) {
      const sb = i * 4;
      skirtIdx.push(
        sb, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4,
        sb + 2, sb + 6, sb + 3, sb + 3, sb + 6, sb + 7
      );
    }

    if (spec.hasCenterLine && i % 2 === 0 && i < pts.length - 1) {
      dummy.position.set(pt.x, pt.y + 0.045, pt.z);
      dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }

    if (srcPt.hasGuardrail && i < pts.length - 1 && i % 2 === 0) {
      const yaw = Math.atan2(tangent.x, tangent.z);
      for (const [edge, edgeY] of [[curbL, curbL.y], [curbR, curbR.y]] as const) {
        dummy.position.set(edge.x, edgeY + 0.45, edge.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        railMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();
  geometries.push(roadGeo);

  const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
  roadMesh.receiveShadow = true;
  meshGroup.add(roadMesh);

  if (physics) {
    physics.addStaticTrimesh(new Float32Array(positions), new Uint32Array(indices), 0.96);
  }

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeo.setIndex(curbIdx);
  curbGeo.computeVertexNormals();
  geometries.push(curbGeo);
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.receiveShadow = true;
  meshGroup.add(curbMesh);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.setIndex(skirtIdx);
  skirtGeo.computeVertexNormals();
  geometries.push(skirtGeo);
  meshGroup.add(new THREE.Mesh(skirtGeo, skirtMat));

  if (railMatrices.length > 0) {
    const segLen = Math.max(3.2, curve.getLength() / (samples * 0.45));
    const railGeo = new THREE.BoxGeometry(0.26, 0.5, segLen);
    geometries.push(railGeo);
    const rails = new THREE.InstancedMesh(railGeo, railMat, railMatrices.length);
    railMatrices.forEach((m, idx) => rails.setMatrixAt(idx, m));
    rails.instanceMatrix.needsUpdate = true;
    meshGroup.add(rails);
  }

  return { curve, meshGroup, segments };
}
