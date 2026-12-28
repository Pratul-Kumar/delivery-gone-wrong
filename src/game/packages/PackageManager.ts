import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PACKAGE_SPECS, type PackageSpec, type PackageTypeId } from '../../data/packages';
import type { CargoBay } from '../cargo/CargoBay';
import { PACKAGE_COLLISION_GROUPS } from '../physics/CollisionGroups';
import { computeImpactDamage, computeTiltDamage } from '../physics/ImpactDamageSystem';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { PlayerController } from '../player/PlayerController';
import type { VanVehicle } from '../vehicle/VanVehicle';
import { createPackageMesh, type PackageMeshBundle } from './PackageFactory';

export type PackageState = 'world' | 'carried' | 'loaded' | 'delivered';

export interface PackageEntity {
  id: string;
  spec: PackageSpec;
  destinationId: string;
  hp: number;
  maxHp: number;
  state: PackageState;
  rigidBody: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  meshBundle: PackageMeshBundle;
  spawnedAtMs: number;
  lastHitAtMs: number;
  majorImpacts: number;
  wobbleTimer: number;
}

export interface PackageEvents {
  onDamage?: (pkg: PackageEntity, damage: number) => void;
  onPickup?: (pkg: PackageEntity) => void;
  onDrop?: (pkg: PackageEntity) => void;
  onThrow?: (pkg: PackageEntity) => void;
  onLoad?: (pkg: PackageEntity) => void;
}

export class PackageManager {
  private readonly physics: PhysicsWorld;
  private readonly scene: THREE.Scene;
  private readonly packages = new Map<string, PackageEntity>();
  private readonly colliderToPkg = new Map<number, PackageEntity>();
  private carriedId: string | null = null;
  private nextId = 1;
  private strapsEnabled = false;
  private impactDamping = 1.0;
  private events: PackageEvents;

  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchVec = new THREE.Vector3();
  private readonly scratchUp = new THREE.Vector3();

  constructor(physics: PhysicsWorld, scene: THREE.Scene, events: PackageEvents = {}) {
    this.physics = physics;
    this.scene = scene;
    this.events = events;
  }

  setStrapsEnabled(enabled: boolean): void {
    this.strapsEnabled = enabled;
  }

  setImpactDamping(factor: number): void {
    this.impactDamping = factor;
  }

  areStrapsEnabled(): boolean {
    return this.strapsEnabled;
  }

  spawnPackage(
    type: PackageTypeId,
    pos: { x: number; y: number; z: number },
    destinationId: string,
    customId?: string
  ): PackageEntity {
    const spec = PACKAGE_SPECS[type];
    const id = customId ?? `pkg-${this.nextId++}`;
    const R = this.physics.rapier;

    const bodyDesc = R.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y + spec.height / 2, pos.z)
      .setLinearDamping(0.25)
      .setAngularDamping(0.45)
      .setCcdEnabled(true);

    const rigidBody = this.physics.world.createRigidBody(bodyDesc);
    const colDesc = R.ColliderDesc.cuboid(spec.width / 2, spec.height / 2, spec.depth / 2)
      .setMass(spec.massKg)
      .setFriction(0.85)
      .setRestitution(0.08)
      .setCollisionGroups(PACKAGE_COLLISION_GROUPS)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS | R.ActiveEvents.CONTACT_FORCE_EVENTS)
      .setContactForceEventThreshold(spec.impactThreshold * spec.massKg * 12);

    const collider = this.physics.world.createCollider(colDesc, rigidBody);
    const meshBundle = createPackageMesh(spec);
    meshBundle.group.position.set(pos.x, pos.y + spec.height / 2, pos.z);
    this.scene.add(meshBundle.group);

    const entity: PackageEntity = {
      id,
      spec,
      destinationId,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      state: 'world',
      rigidBody,
      collider,
      meshBundle,
      spawnedAtMs: performance.now(),
      lastHitAtMs: 0,
      majorImpacts: 0,
      wobbleTimer: 2.5,
    };

    this.packages.set(id, entity);
    this.colliderToPkg.set(collider.handle, entity);
    return entity;
  }

  getCarriedPackage(): PackageEntity | null {
    return this.carriedId ? this.packages.get(this.carriedId) ?? null : null;
  }

  getPackage(id: string): PackageEntity | undefined {
    return this.packages.get(id);
  }

  getAllPackages(): PackageEntity[] {
    return Array.from(this.packages.values());
  }

  findNearestPickupable(pos: THREE.Vector3, maxDist = 2.8): PackageEntity | null {
    let best: PackageEntity | null = null;
    let bestD = maxDist;
    for (const pkg of this.packages.values()) {
      if (pkg.state !== 'world') continue;
      const t = pkg.rigidBody.translation();
      const d = Math.hypot(t.x - pos.x, t.y - pos.y, t.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = pkg;
      }
    }
    return best;
  }

  findLoadedPackageInCargo(cargoBay: CargoBay): PackageEntity | null {
    for (const pkg of this.packages.values()) {
      if (pkg.state === 'loaded') return pkg;
      if (pkg.state === 'world') {
        const t = pkg.rigidBody.translation();
        if (cargoBay.isInsideCargoVolume(this.scratchVec.set(t.x, t.y, t.z), 0.25)) {
          return pkg;
        }
      }
    }
    return null;
  }

  pickupPackage(pkg: PackageEntity): boolean {
    if (this.carriedId || pkg.state === 'delivered') return false;
    pkg.state = 'carried';
    pkg.collider.setEnabled(false);
    pkg.rigidBody.setBodyType(this.physics.rapier.RigidBodyType.KinematicPositionBased, true);
    this.carriedId = pkg.id;
    this.events.onPickup?.(pkg);
    return true;
  }

  dropCarried(player: PlayerController, throwPower01 = 0): PackageEntity | null {
    const pkg = this.getCarriedPackage();
    if (!pkg) return null;

    const pPos = player.getPosition(this.scratchVec);
    const yaw = player.getFacingYaw();
    // Player faces (-sin(yaw), -cos(yaw))
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    const dropX = pPos.x + fwdX * 0.95;
    const dropY = pPos.y + 1.15;
    const dropZ = pPos.z + fwdZ * 0.95;

    pkg.state = 'world';
    pkg.rigidBody.setBodyType(this.physics.rapier.RigidBodyType.Dynamic, true);
    pkg.rigidBody.setTranslation({ x: dropX, y: dropY, z: dropZ }, true);
    pkg.rigidBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    pkg.rigidBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    pkg.collider.setEnabled(true);

    if (throwPower01 > 0.05) {
      const speed = (4.5 + throwPower01 * 9.0) * pkg.spec.throwPowerFactor;
      pkg.rigidBody.setLinvel(
        {
          x: fwdX * speed,
          y: 2.2 + throwPower01 * 4.2 * pkg.spec.throwPowerFactor,
          z: fwdZ * speed,
        },
        true
      );
      this.events.onThrow?.(pkg);
    } else {
      pkg.rigidBody.setLinvel({ x: fwdX * 1.4, y: -0.4, z: fwdZ * 1.4 }, true);
      this.events.onDrop?.(pkg);
    }

    this.carriedId = null;
    return pkg;
  }

  loadCarriedIntoCargo(cargoBay: CargoBay): boolean {
    const pkg = this.getCarriedPackage();
    if (!pkg) return false;

    const loadedCount = Array.from(this.packages.values()).filter(
      (p) => p.state === 'loaded'
    ).length;
    const slot = cargoBay.getSlotWorldPose(loadedCount);

    pkg.state = 'loaded';
    pkg.rigidBody.setBodyType(this.physics.rapier.RigidBodyType.Dynamic, true);
    pkg.rigidBody.setTranslation({ x: slot.pos.x, y: slot.pos.y, z: slot.pos.z }, true);
    pkg.rigidBody.setRotation(
      { x: slot.quat.x, y: slot.quat.y, z: slot.quat.z, w: slot.quat.w },
      true
    );
    pkg.rigidBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    pkg.rigidBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    pkg.collider.setEnabled(true);

    this.carriedId = null;
    this.events.onLoad?.(pkg);
    return true;
  }

  markDelivered(id: string): PackageEntity | null {
    const pkg = this.packages.get(id);
    if (!pkg) return null;
    if (this.carriedId === id) this.carriedId = null;
    pkg.state = 'delivered';
    pkg.collider.setEnabled(false);
    pkg.meshBundle.group.visible = false;
    return pkg;
  }

  step(dt: number, nowMs: number, player: PlayerController, van: VanVehicle, cargoBay: CargoBay): void {
    // 1. Drain Rapier contact force events for impact damage
    this.physics.eventQueue.drainContactForceEvents((ev) => {
      const h1 = ev.collider1();
      const h2 = ev.collider2();
      const force = ev.totalForceMagnitude();
      this.applyContactForce(h1, force, nowMs);
      this.applyContactForce(h2, force, nowMs);
    });

    const vanVel = van.chassis.linvel();

    for (const pkg of this.packages.values()) {
      if (pkg.state === 'delivered') continue;

      if (pkg.state === 'carried') {
        const pPos = player.getPosition(this.scratchVec);
        const yaw = player.getFacingYaw();
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const holdX = pPos.x + fwdX * 0.56;
        const holdY = pPos.y + 1.08;
        const holdZ = pPos.z + fwdZ * 0.56;
        this.scratchQuat.setFromAxisAngle(this.scratchUp.set(0, 1, 0), yaw);
        pkg.rigidBody.setNextKinematicTranslation({ x: holdX, y: holdY, z: holdZ });
        pkg.rigidBody.setNextKinematicRotation({
          x: this.scratchQuat.x,
          y: this.scratchQuat.y,
          z: this.scratchQuat.z,
          w: this.scratchQuat.w,
        });
        pkg.meshBundle.group.position.set(holdX, holdY, holdZ);
        pkg.meshBundle.group.quaternion.copy(this.scratchQuat);
        continue;
      }

      // Dynamic world / loaded packages
      const t = pkg.rigidBody.translation();
      const r = pkg.rigidBody.rotation();

      // Package straps gently stabilize packages inside cargo bed unless shaken violently
      if (pkg.state === 'loaded') {
        const inside = cargoBay.isInsideCargoVolume(this.scratchVec.set(t.x, t.y, t.z), 0.35);
        if (!inside) {
          // Bounced out of the cargo bay!
          pkg.state = 'world';
        } else if (this.strapsEnabled) {
          const pv = pkg.rigidBody.linvel();
          pkg.rigidBody.setLinvel(
            {
              x: pv.x * 0.7 + vanVel.x * 0.3,
              y: Math.min(pv.y, vanVel.y + 0.4),
              z: pv.z * 0.7 + vanVel.z * 0.3,
            },
            true
          );
          const av = pkg.rigidBody.angvel();
          pkg.rigidBody.setAngvel({ x: av.x * 0.6, y: av.y * 0.6, z: av.z * 0.6 }, true);
        }
      }

      // Cake tilt damage
      if (pkg.spec.tiltSensitive && pkg.hp > 0) {
        this.scratchQuat.set(r.x, r.y, r.z, r.w);
        this.scratchUp.set(0, 1, 0).applyQuaternion(this.scratchQuat);
        const tiltDmg = computeTiltDamage(this.scratchUp.y, dt, pkg.spec);
        if (tiltDmg > 0) {
          pkg.hp = Math.max(0, pkg.hp - tiltDmg);
          this.updateDamageVisual(pkg);
        }
      }

      // Mystery crate comedic wobble
      if (pkg.spec.wobbles) {
        pkg.wobbleTimer -= dt;
        if (pkg.wobbleTimer <= 0) {
          pkg.wobbleTimer = 2.2 + Math.random() * 2.5;
          pkg.rigidBody.applyImpulse(
            {
              x: (Math.random() - 0.5) * 4.5,
              y: 3.5,
              z: (Math.random() - 0.5) * 4.5,
            },
            true
          );
        }
      }

      pkg.meshBundle.group.position.set(t.x, t.y, t.z);
      pkg.meshBundle.group.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  private applyContactForce(handle: number, forceMagnitude: number, nowMs: number): void {
    const pkg = this.colliderToPkg.get(handle);
    if (!pkg || pkg.state === 'carried' || pkg.state === 'delivered') return;
    if (nowMs - pkg.spawnedAtMs < 600) return;

    const normalizedG = (forceMagnitude / (Math.max(1, pkg.spec.massKg) * 18)) * this.impactDamping;
    const result = computeImpactDamage(normalizedG, pkg.spec, pkg.lastHitAtMs, nowMs);
    if (!result.accepted) return;

    pkg.lastHitAtMs = nowMs;
    pkg.hp = Math.max(0, pkg.hp - result.damage);
    if (result.damage >= 10) {
      pkg.majorImpacts += 1;
    }
    this.updateDamageVisual(pkg);
    this.events.onDamage?.(pkg, result.damage);
  }

  private updateDamageVisual(pkg: PackageEntity): void {
    const ratio = pkg.hp / pkg.maxHp;
    if (ratio < 0.35) {
      pkg.meshBundle.bodyMat.color.set('#E07A6B');
    } else if (ratio < 0.7) {
      pkg.meshBundle.bodyMat.color.set('#F2C18D');
    } else {
      pkg.meshBundle.bodyMat.color.set('#FFFFFF');
    }
  }

  removePackage(id: string): void {
    const pkg = this.packages.get(id);
    if (!pkg) return;
    if (this.carriedId === id) this.carriedId = null;
    this.colliderToPkg.delete(pkg.collider.handle);
    this.physics.world.removeRigidBody(pkg.rigidBody);
    this.scene.remove(pkg.meshBundle.group);
    pkg.meshBundle.dispose();
    this.packages.delete(id);
  }

  clearAll(): void {
    for (const id of Array.from(this.packages.keys())) {
      this.removePackage(id);
    }
    this.carriedId = null;
  }

  dispose(): void {
    this.clearAll();
  }
}
