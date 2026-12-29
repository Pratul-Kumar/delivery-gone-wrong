import * as THREE from 'three';
import { getSmokePuffTexture } from './ProceduralTextures';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface SmokeSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

const MAX_PARTICLES = 64;
const MAX_SMOKE = 28;

export class ParticleSystem {
  private readonly mesh: THREE.InstancedMesh;
  private readonly geo: THREE.BoxGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly slots: ParticleSlot[] = [];

  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly smokeGeo: THREE.PlaneGeometry;
  private readonly smokeMat: THREE.MeshBasicMaterial;
  private readonly smokeSlots: SmokeSlot[] = [];

  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this.mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        color: new THREE.Color('#FFFFFF'),
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color('#FFFFFF'));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    // 8. Volumetric Smoke Billows (1 InstancedMesh draw call)
    this.smokeGeo = new THREE.PlaneGeometry(0.45, 0.45);
    this.smokeMat = new THREE.MeshBasicMaterial({
      map: getSmokePuffTexture(),
      color: '#EAD8CE',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.smokeMesh = new THREE.InstancedMesh(this.smokeGeo, this.smokeMat, MAX_SMOKE);
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;

    for (let i = 0; i < MAX_SMOKE; i++) {
      this.smokeSlots.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        baseScale: 0.5,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.smokeMesh);
  }

  emitBurst(
    pos: { x: number; y: number; z: number },
    colors: string[],
    count = 10,
    speed = 4.5
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.slots.length && spawned < count; i++) {
      const s = this.slots[i]!;
      if (s.active) continue;
      s.active = true;
      s.x = pos.x;
      s.y = pos.y + 0.25;
      s.z = pos.z;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      s.vx = Math.cos(angle) * spd;
      s.vy = 2.0 + Math.random() * speed * 0.8;
      s.vz = Math.sin(angle) * spd;
      s.life = 0;
      s.maxLife = 0.45 + Math.random() * 0.35;
      s.color.set(colors[spawned % colors.length] ?? '#F5B942');
      this.mesh.setColorAt(i, s.color);
      spawned += 1;
    }
    if (spawned > 0 && this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  emitSmoke(
    pos: { x: number; y: number; z: number },
    vx = 0,
    vy = 1.1,
    vz = 0,
    baseScale = 0.55
  ): void {
    for (let i = 0; i < this.smokeSlots.length; i++) {
      const s = this.smokeSlots[i]!;
      if (s.active) continue;
      s.active = true;
      s.x = pos.x + (Math.random() - 0.5) * 0.2;
      s.y = pos.y + 0.1;
      s.z = pos.z + (Math.random() - 0.5) * 0.2;
      s.vx = vx + (Math.random() - 0.5) * 0.5;
      s.vy = vy + Math.random() * 0.4;
      s.vz = vz + (Math.random() - 0.5) * 0.5;
      s.life = 0;
      s.maxLife = 0.85 + Math.random() * 0.45;
      s.baseScale = baseScale;
      return;
    }
  }

  update(dt: number, cameraPos?: THREE.Vector3): void {
    let dirty = false;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]!;
      if (!s.active) continue;
      dirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      s.vy -= 12 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const scale = Math.max(0.05, 1 - s.life / s.maxLife);
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.life * 6, s.life * 4, 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }

    let smokeDirty = false;
    for (let i = 0; i < this.smokeSlots.length; i++) {
      const s = this.smokeSlots[i]!;
      if (!s.active) continue;
      smokeDirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vx *= 0.96;
      s.vz *= 0.96;
      const t = s.life / s.maxLife;
      const scale = s.baseScale * (1 + t * 2.2) * (1 - t * 0.45);
      this.dummy.position.set(s.x, s.y, s.z);
      if (cameraPos) {
        this.dummy.lookAt(cameraPos);
      } else {
        this.dummy.rotation.set(0, 0, t * 1.5);
      }
      this.dummy.scale.setScalar(Math.max(0.05, scale));
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (smokeDirty) {
      this.smokeMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    scene.remove(this.smokeMesh);
    this.geo.dispose();
    this.mat.dispose();
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
  }
}
