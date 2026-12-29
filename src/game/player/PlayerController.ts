import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { InputState } from '../core/GameTypes';
import { PLAYER_COLLISION_GROUPS } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerMesh } from './PlayerMesh';

export interface PlayerStats {
  walkSpeed: number;
  sprintMultiplier: number;
  jumpSpeed: number;
}

export const DEFAULT_PLAYER_STATS: PlayerStats = {
  walkSpeed: 6.4,
  sprintMultiplier: 1.5,
  jumpSpeed: 8.4,
};

export class PlayerController {
  readonly mesh = new PlayerMesh();
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly physics: PhysicsWorld;
  stats: PlayerStats;

  private readonly pos = new THREE.Vector3();
  private readonly prevPos = new THREE.Vector3();
  private readonly currPos = new THREE.Vector3();
  private yaw = 0;
  private prevYaw = 0;
  private vy = 0;
  private grounded = true;
  private sprinting = false;
  private walkPhase = 0;
  private visible = true;

  constructor(
    physics: PhysicsWorld,
    scene: THREE.Scene,
    spawn: { x: number; y: number; z: number },
    stats = DEFAULT_PLAYER_STATS
  ) {
    this.physics = physics;
    this.stats = { ...stats };

    const desc = physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawn.x,
      spawn.y,
      spawn.z
    );
    this.body = physics.world.createRigidBody(desc);
    const colDesc = physics.rapier.ColliderDesc.capsule(0.5, 0.32).setCollisionGroups(
      PLAYER_COLLISION_GROUPS
    );
    this.collider = physics.world.createCollider(colDesc, this.body);
    this.controller = physics.world.createCharacterController(0.03);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.enableSnapToGround(0.3);
    this.controller.enableAutostep(0.45, 0.25, true);

    this.pos.set(spawn.x, spawn.y, spawn.z);
    this.prevPos.copy(this.pos);
    this.currPos.copy(this.pos);
    this.mesh.root.position.copy(this.pos);
    scene.add(this.mesh.root);
  }

  applyStats(stats: PlayerStats): void {
    this.stats = { ...stats };
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.mesh.root.visible = visible;
  }

  isGrounded(): boolean {
    return this.grounded;
  }

  isSprinting(): boolean {
    return this.sprinting;
  }

  getYaw(): number {
    return this.yaw;
  }

  getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.pos);
  }

  getInterpolatedPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.mesh.root.position);
  }

  capturePrevTransform(): void {
    this.prevPos.copy(this.currPos);
    this.prevYaw = this.yaw;
  }

  captureCurrTransform(): void {
    this.currPos.copy(this.pos);
  }

  applyInterpolatedPose(alpha: number): void {
    const t = Math.max(0, Math.min(1, alpha));
    this.mesh.root.position.lerpVectors(this.prevPos, this.currPos, t);
    this.mesh.root.rotation.y = this.prevYaw + (this.yaw - this.prevYaw) * t;
  }

  teleport(x: number, y: number, z: number): void {
    this.pos.set(x, y, z);
    this.vy = 0;
    this.grounded = true;
    this.body.setNextKinematicTranslation({ x, y, z });
    this.capturePrevTransform();
    this.captureCurrTransform();
    this.applyInterpolatedPose(1);
  }

  step(dt: number, input: InputState, camYaw: number, carrySpeedFactor = 1.0): void {
    if (!this.visible) return;

    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    let mx = rightX * input.moveX + fwdX * input.moveY;
    let mz = rightZ * input.moveX + fwdZ * input.moveY;
    const len = Math.hypot(mx, mz);
    const moving = len > 0.08;
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    this.sprinting = moving && input.sprint;
    const speed =
      this.stats.walkSpeed *
      carrySpeedFactor *
      (this.sprinting ? this.stats.sprintMultiplier : 1.0);

    if (moving) {
      this.yaw = Math.atan2(mx, mz);
      this.walkPhase += dt * (this.sprinting ? 14 : 9.5);
    }

    if (this.grounded && input.jumpPressed) {
      this.vy = this.stats.jumpSpeed;
      this.grounded = false;
    } else {
      this.vy -= 22 * dt;
    }

    const desired = { x: mx * speed * dt, y: this.vy * dt, z: mz * speed * dt };
    this.controller.computeColliderMovement(this.collider, desired, undefined, PLAYER_COLLISION_GROUPS);
    const corrected = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.vy < 0) this.vy = -0.2;

    this.pos.x += corrected.x;
    this.pos.y += corrected.y;
    this.pos.z += corrected.z;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    this.mesh.updateAnimation(this.walkPhase, moving, carrySpeedFactor < 0.99);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh.root);
    this.physics.world.removeCharacterController(this.controller);
    this.mesh.dispose();
  }
}
