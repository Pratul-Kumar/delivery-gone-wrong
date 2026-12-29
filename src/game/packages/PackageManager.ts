import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PACKAGE_SPECS, type PackageTypeId } from '../../data/packages';
import { PACKAGE_COLLISION_GROUPS } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { createPackageMesh } from './PackageFactory';

export interface ActivePackage {
  id: string;
  type: PackageTypeId;
  name: string;
  hp: number;
  maxHp: number;
  fragility: number;
  impactThreshold: number;
  carrySpeedFactor: number;
  throwPowerFactor: number;
  tiltSensitive: boolean;
  wobbles: boolean;
  mesh: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  state: 'world' | 'carried' | 'cargo';
  cooldownSec: number;
}

export class PackageManager {
  private readonly scene: THREE.Scene;
  private readonly physics: PhysicsWorld;
  private readonly packages: ActivePackage[] = [];
  private idSeq = 1;
  private carryDurabilityScale = 1.0;

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;
  }

  setGloveDurabilityScale(scale: number): void {
    this.carryDurabilityScale = scale;
  }

  spawnPackage(type: PackageTypeId, pos: [number, number, number]): ActivePackage {
    const spec = PACKAGE_SPECS[type];
    const id = `pkg-${this.idSeq++}`;
    const mesh = createPackageMesh(type);
    mesh.position.set(pos[0], pos[1], pos[2]);
    this.scene.add(mesh);

    const bodyDesc = this.physics.rapier.RigidBodyDesc.dynamic()
      .setTranslation(pos[0], pos[1], pos[2])
      .setLinearDamping(1.2)
      .setAngularDamping(2.0);
    const body = this.physics.world.createRigidBody(bodyDesc);
    const colDesc = this.physics.rapier.ColliderDesc.cuboid(
      spec.width * 0.5,
      spec.height * 0.5,
      spec.depth * 0.5
    )
      .setDensity(Math.max(0.5, spec.massKg / 10))
      .setFriction(0.85)
      .setRestitution(0.15)
      .setCollisionGroups(PACKAGE_COLLISION_GROUPS);
    const collider = this.physics.world.createCollider(colDesc, body);

    const pkg: ActivePackage = {
      id,
      type,
      name: spec.name,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      fragility: spec.fragility,
      impactThreshold: spec.impactThreshold,
      carrySpeedFactor: spec.carrySpeedFactor,
      throwPowerFactor: spec.throwPowerFactor,
      tiltSensitive: spec.tiltSensitive,
      wobbles: spec.wobbles,
      mesh,
      body,
      collider,
      state: 'world',
      cooldownSec: 0,
    };
    this.packages.push(pkg);
    return pkg;
  }

  getAll(): ActivePackage[] {
    return this.packages;
  }

  getCarried(): ActivePackage | null {
    return this.packages.find((p) => p.state === 'carried') ?? null;
  }

  getCargoPackages(): ActivePackage[] {
    return this.packages.filter((p) => p.state === 'cargo');
  }

  pickup(pkg: ActivePackage): void {
    pkg.state = 'carried';
    pkg.body.setBodyType(this.physics.rapier.RigidBodyType.KinematicPositionBased, true);
    pkg.collider.setSensor(true);
  }

  stowInCargo(pkg: ActivePackage): void {
    pkg.state = 'cargo';
    pkg.body.setBodyType(this.physics.rapier.RigidBodyType.KinematicPositionBased, true);
    pkg.collider.setSensor(true);
  }

  drop(pkg: ActivePackage, throwVel: THREE.Vector3): void {
    pkg.state = 'world';
    pkg.body.setBodyType(this.physics.rapier.RigidBodyType.Dynamic, true);
    pkg.collider.setSensor(false);
    pkg.body.setLinvel({ x: throwVel.x, y: throwVel.y, z: throwVel.z }, true);
    pkg.cooldownSec = 0.25;
  }

  damagePackage(pkg: ActivePackage, amount: number): number {
    if (amount <= 0) return 0;
    const effective = amount * this.carryDurabilityScale;
    pkg.hp = Math.max(0, Math.round((pkg.hp - effective) * 10) / 10);
    return effective;
  }

  damageAllCargo(amount: number): number {
    let total = 0;
    for (const p of this.packages) {
      if (p.state === 'cargo' || p.state === 'carried') {
        total += this.damagePackage(p, amount);
      }
    }
    return total;
  }

  syncToVisuals(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    vanPos: THREE.Vector3,
    vanQuat: THREE.Quaternion
  ): void {
    for (const pkg of this.packages) {
      if (pkg.cooldownSec > 0) pkg.cooldownSec = Math.max(0, pkg.cooldownSec - dt);
      if (pkg.state === 'carried') {
        const x = playerPos.x + Math.sin(playerYaw) * 0.72;
        const y = playerPos.y + 0.15;
        const z = playerPos.z + Math.cos(playerYaw) * 0.72;
        pkg.mesh.position.set(x, y, z);
        pkg.mesh.rotation.set(0, playerYaw, 0);
        pkg.body.setNextKinematicTranslation({ x, y, z });
      } else if (pkg.state === 'cargo') {
        const offset = new THREE.Vector3(0, 1.24, -0.92).applyQuaternion(vanQuat).add(vanPos);
        pkg.mesh.position.copy(offset);
        pkg.mesh.quaternion.copy(vanQuat);
        pkg.body.setNextKinematicTranslation({ x: offset.x, y: offset.y, z: offset.z });
      } else {
        const t = pkg.body.translation();
        const r = pkg.body.rotation();
        pkg.mesh.position.set(t.x, t.y, t.z);
        pkg.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      }
    }
  }

  clearAll(): void {
    for (const pkg of this.packages) {
      this.scene.remove(pkg.mesh);
      if (this.physics.world.bodies.contains(pkg.body.handle)) {
        this.physics.world.removeRigidBody(pkg.body);
      }
    }
    this.packages.length = 0;
  }
}
