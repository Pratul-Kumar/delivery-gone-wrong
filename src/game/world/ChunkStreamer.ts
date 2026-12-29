import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS, poissonDiscScatter } from '../../utils/noise';
import { getFoliageTexture, getPhotoscannedBarkTexture } from '../engine/ProceduralTextures';
import { SUN_DIRECTION } from './AtmosphereSystem';
import { sampleTerrainHeight, TOWN_BOUNDS } from './oopsvilleMap';

const CHUNK_SIZE = 120;
const CHUNK_SEGMENTS = 16;

interface LoadedChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
}

export class ChunkStreamer {
  private readonly scene: THREE.Scene;
  private readonly chunks = new Map<string, LoadedChunk>();
  private readonly terrainMat: THREE.MeshStandardMaterial;
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly trunkGeo: THREE.CylinderGeometry;
  private readonly canopyGeo: THREE.ConeGeometry;
  private readonly dummy = new THREE.Object3D();
  private lastCenterKey = '';
  private radius = 1;

  constructor(scene: THREE.Scene, chunkRadius = 1) {
    this.scene = scene;
    this.radius = chunkRadius;

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });

    this.trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.6, 6);
    this.canopyGeo = new THREE.ConeGeometry(2.1, 4.4, 7);
    this.trunkMat = new THREE.MeshStandardMaterial({
      map: getPhotoscannedBarkTexture(),
      roughness: 0.92,
    });
    this.foliageMat = new THREE.MeshStandardMaterial({
      map: getFoliageTexture('#4D8A4A'),
      roughness: 0.78,
    });
    this.foliageMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = { value: SUN_DIRECTION };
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
          gl_FragColor.rgb += vec3(0.32, 0.42, 0.12) * backLit * 0.55;
          #include <dithering_fragment>`
        );
    };
  }

  setRadius(radius: number): void {
    if (this.radius !== radius) {
      this.radius = radius;
      this.lastCenterKey = '';
    }
  }

  update(focusX: number, focusZ: number): void {
    const cx = Math.round(focusX / CHUNK_SIZE);
    const cz = Math.round(focusZ / CHUNK_SIZE);
    const centerKey = `${cx},${cz},${this.radius}`;
    if (centerKey === this.lastCenterKey) return;
    this.lastCenterKey = centerKey;

    const needed = new Set<string>();
    for (let dz = -this.radius; dz <= this.radius; dz++) {
      for (let dx = -this.radius; dx <= this.radius; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        const key = `${tx},${tz}`;
        needed.add(key);
        if (!this.chunks.has(key)) {
          this.loadChunk(tx, tz, key);
        }
      }
    }

    // Unload distant chunks (keep 1-chunk hysteresis margin)
    for (const [key, chunk] of this.chunks.entries()) {
      if (
        Math.abs(chunk.cx - cx) > this.radius + 1 ||
        Math.abs(chunk.cz - cz) > this.radius + 1
      ) {
        this.unloadChunk(key, chunk);
      }
    }
  }

  private loadChunk(cx: number, cz: number, key: string): void {
    const worldCenterX = cx * CHUNK_SIZE;
    const worldCenterZ = cz * CHUNK_SIZE;

    // Skip inside TOWN_BOUNDS where OopsvilleBuilder already owns the 96x96 heightfield
    const inBuilderBounds =
      worldCenterX >= TOWN_BOUNDS.minX &&
      worldCenterX <= TOWN_BOUNDS.maxX &&
      worldCenterZ >= TOWN_BOUNDS.minZ &&
      worldCenterZ <= TOWN_BOUNDS.maxZ;
    if (inBuilderBounds) return;

    const group = new THREE.Group();
    group.name = `TerrainChunk_${key}`;
    const geometries: THREE.BufferGeometry[] = [];

    // 1. Perlin Noise Terrain + Splat Mapping (Grass / Rock / Snow)
    const geo = new THREE.PlaneGeometry(
      CHUNK_SIZE,
      CHUNK_SIZE,
      CHUNK_SEGMENTS,
      CHUNK_SEGMENTS
    );
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const cGrass = new THREE.Color('#86B865');
    const cRock = new THREE.Color('#6F7680');
    const cSnow = new THREE.Color('#F2F6FA');
    const cSand = new THREE.Color('#C8B88A');
    const tmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const lz = posAttr.getZ(i);
      const wx = worldCenterX + lx;
      const wz = worldCenterZ + lz;
      const h = sampleTerrainHeight(wx, wz);

      // Sink slightly below y=0 inside flat town core so city roads never z-fight
      const inCity = Math.abs(wx) < 186 && Math.abs(wz) < 176;
      const lakeDist = Math.hypot(wx - LAKE_CENTER.x, wz - LAKE_CENTER.z);
      const finalY = inCity && lakeDist > LAKE_RADIUS + 12 ? -0.18 : h;
      posAttr.setY(i, finalY);

      // Estimate slope for splat mapping
      const hx = sampleTerrainHeight(wx + 2.5, wz);
      const hz = sampleTerrainHeight(wx, wz + 2.5);
      const slope = Math.hypot(hx - h, hz - h) / 2.5;

      if (lakeDist < LAKE_RADIUS + 6 && h < 0.6) {
        tmp.copy(cSand);
      } else if (h > 22 && slope < 0.65) {
        const snowT = Math.min(1, (h - 22) / 10);
        tmp.copy(cRock).lerp(cSnow, snowT);
      } else if (slope > 0.36 || h > 9) {
        const rockT = Math.min(1, Math.max((slope - 0.25) / 0.35, (h - 9) / 10));
        tmp.copy(cGrass).lerp(cRock, rockT);
      } else {
        tmp.copy(cGrass);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geometries.push(geo);

    const terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    terrainMesh.position.set(worldCenterX, 0, worldCenterZ);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // 2. Poisson-disc scattered trees (पेड़) on grassy slopes
    const minX = worldCenterX - CHUNK_SIZE / 2 + 4;
    const maxX = worldCenterX + CHUNK_SIZE / 2 - 4;
    const minZ = worldCenterZ - CHUNK_SIZE / 2 + 4;
    const maxZ = worldCenterZ + CHUNK_SIZE / 2 - 4;

    const treeSpots = poissonDiscScatter({
      minX,
      maxX,
      minZ,
      maxZ,
      minDist: 16,
      maxPoints: 18,
      seed: Math.abs(cx * 73856093 ^ cz * 19349663) || 17,
      filter: (wx, wz) => {
        if (Math.abs(wx) < 194 && Math.abs(wz) < 184) return false;
        if (Math.hypot(wx - LAKE_CENTER.x, wz - LAKE_CENTER.z) < LAKE_RADIUS + 8) return false;
        const h = sampleTerrainHeight(wx, wz);
        if (h < 0.3 || h > 18) return false;
        const slope =
          Math.hypot(
            sampleTerrainHeight(wx + 2, wz) - h,
            sampleTerrainHeight(wx, wz + 2) - h
          ) / 2;
        return slope < 0.38;
      },
    });

    if (treeSpots.length > 0) {
      const trunks = new THREE.InstancedMesh(
        this.trunkGeo,
        this.trunkMat,
        treeSpots.length
      );
      const canopies = new THREE.InstancedMesh(
        this.canopyGeo,
        this.foliageMat,
        treeSpots.length
      );
      trunks.castShadow = true;
      canopies.castShadow = true;
      canopies.receiveShadow = true;

      treeSpots.forEach((pt, idx) => {
        const y = sampleTerrainHeight(pt.x, pt.z);
        this.dummy.position.set(pt.x, y + 1.2 * pt.scale, pt.z);
        this.dummy.rotation.set(0, idx * 1.1, 0);
        this.dummy.scale.setScalar(pt.scale);
        this.dummy.updateMatrix();
        trunks.setMatrixAt(idx, this.dummy.matrix);

        this.dummy.position.set(pt.x, y + 3.6 * pt.scale, pt.z);
        this.dummy.updateMatrix();
        canopies.setMatrixAt(idx, this.dummy.matrix);
      });
      trunks.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      group.add(trunks, canopies);
    }

    this.scene.add(group);
    this.chunks.set(key, { key, cx, cz, group, geometries });
  }

  private unloadChunk(key: string, chunk: LoadedChunk): void {
    this.scene.remove(chunk.group);
    chunk.geometries.forEach((g) => g.dispose());
    this.chunks.delete(key);
  }

  dispose(): void {
    for (const [key, chunk] of this.chunks.entries()) {
      this.unloadChunk(key, chunk);
    }
    this.terrainMat.dispose();
    this.trunkGeo.dispose();
    this.canopyGeo.dispose();
    this.trunkMat.dispose();
    this.foliageMat.dispose();
  }
}
