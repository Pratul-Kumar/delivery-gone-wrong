import * as THREE from 'three';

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

const MAX_PARTICLES = 40;

export class ParticleSystem {
  private readonly mesh: THREE.InstancedMesh;
  private readonly geo: THREE.BoxGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly slots: ParticleSlot[] = [];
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

  update(dt: number): void {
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
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}
