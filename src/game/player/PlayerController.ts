import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER_COLLISION_GROUPS } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { damp, dampAngle } from '../../utils/math';
import { PlayerMesh } from './PlayerMesh';

export interface PlayerMoveInput {
  moveX: number;
  moveY: number;
  cameraYaw: number;
  sprint: boolean;
  jumpPressed: boolean;
  carrying?: boolean;
  carryWeightFactor?: number;
  speedBonusMultiplier?: number;
}

export class PlayerController {
  readonly mesh: PlayerMesh;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly controller: RAPIER.KinematicCharacterController;

  private readonly physics: PhysicsWorld;
  private verticalVelocity = 0;
  private grounded = false;
  private facingYaw = 0; // Faces -Z (into Oopsville) at spawn
  private currentSpeed = 0;
  private sprinting = false;
  private visible = true;

  // Scratch vectors & fixed-timestep interpolation state
  private readonly desiredDelta = { x: 0, y: 0, z: 0 };
  private readonly computedPos = { x: 0, y: 0, z: 0 };
  private readonly prevPosition = new THREE.Vector3();
  private readonly currPosition = new THREE.Vector3();
  private readonly interpPosition = new THREE.Vector3();
  private readonly prevRotation = new THREE.Quaternion();
  private readonly currRotation = new THREE.Quaternion();
  private readonly interpRotation = new THREE.Quaternion();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);

  private readonly walkSpeed = 6.2;
  private readonly sprintSpeed = 10.2;
  private readonly jumpSpeed = 7.8;
  private readonly gravity = 20.0;
  private readonly capsuleHalfHeight = 0.52;
  private readonly capsuleRadius = 0.36;

  constructor(physics: PhysicsWorld, scene: THREE.Scene, spawn: { x: number; y: number; z: number }) {
    this.physics = physics;
    this.mesh = new PlayerMesh();
    this.mesh.root.position.set(spawn.x, spawn.y, spawn.z);
    scene.add(this.mesh.root);

    const R = physics.rapier;
    const bodyDesc = R.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawn.x,
      spawn.y + this.capsuleHalfHeight + this.capsuleRadius,
      spawn.z
    );
    this.body = physics.world.createRigidBody(bodyDesc);

    const colDesc = R.ColliderDesc.capsule(this.capsuleHalfHeight, this.capsuleRadius)
      .setCollisionGroups(PLAYER_COLLISION_GROUPS)
      .setFriction(0.2);
    this.collider = physics.world.createCollider(colDesc, this.body);

    this.controller = physics.world.createCharacterController(0.03);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.enableAutostep(0.45, 0.25, false);
    this.controller.enableSnapToGround(0.4);
    this.controller.setMaxSlopeClimbAngle((48 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((52 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.setCharacterMass(70);

    this.syncSnapshotsImmediate(spawn.x, spawn.y, spawn.z, this.facingYaw);
  }

  private syncSnapshotsImmediate(x: number, y: number, z: number, yaw: number): void {
    this.prevPosition.set(x, y, z);
    this.currPosition.set(x, y, z);
    this.interpPosition.set(x, y, z);
    this.prevRotation.setFromAxisAngle(this.upAxis, yaw);
    this.currRotation.copy(this.prevRotation);
    this.interpRotation.copy(this.prevRotation);
    this.mesh.root.position.copy(this.interpPosition);
    this.mesh.root.quaternion.copy(this.interpRotation);
  }

  capturePrevTransform(): void {
    this.prevPosition.copy(this.currPosition);
    this.prevRotation.copy(this.currRotation);
  }

  captureCurrTransform(): void {
    const p = this.body.translation();
    const footY = p.y - (this.capsuleHalfHeight + this.capsuleRadius) - 0.055;
    this.currPosition.set(p.x, footY, p.z);
    this.currRotation.setFromAxisAngle(this.upAxis, this.facingYaw);
  }

  applyInterpolatedPose(alpha: number): void {
    this.interpPosition.lerpVectors(this.prevPosition, this.currPosition, alpha);
    this.interpRotation.slerpQuaternions(this.prevRotation, this.currRotation, alpha);
    this.mesh.root.position.copy(this.interpPosition);
    this.mesh.root.quaternion.copy(this.interpRotation);
  }

  getInterpolatedPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.interpPosition);
  }

  step(dt: number, input: PlayerMoveInput): void {
    if (!this.visible) return;

    const inputLen = Math.hypot(input.moveX, input.moveY);
    const clampedLen = Math.min(1, inputLen);
    const normX = inputLen > 0.01 ? input.moveX / inputLen : 0;
    const normY = inputLen > 0.01 ? input.moveY / inputLen : 0;

    // Camera-relative horizontal movement
    const sinY = Math.sin(input.cameraYaw);
    const cosY = Math.cos(input.cameraYaw);
    // Forward (moveY=+1) is (-sinY, -cosY), Right (moveX=+1) is (cosY, -sinY)
    const worldDirX = normX * cosY - normY * sinY;
    const worldDirZ = -normX * sinY - normY * cosY;

    const weightFactor = input.carryWeightFactor ?? 1;
    const upgradeFactor = input.speedBonusMultiplier ?? 1;
    this.sprinting = input.sprint && clampedLen > 0.15 && !input.carrying;

    const targetMaxSpeed = (this.sprinting ? this.sprintSpeed : this.walkSpeed) * weightFactor * upgradeFactor;
    const targetSpeed = clampedLen * targetMaxSpeed;
    this.currentSpeed = damp(this.currentSpeed, targetSpeed, 14, dt);

    if (this.grounded && input.jumpPressed) {
      this.verticalVelocity = this.jumpSpeed;
      this.grounded = false;
    } else if (this.grounded && this.verticalVelocity < 0) {
      this.verticalVelocity = -1.2;
    } else {
      this.verticalVelocity = Math.max(-28, this.verticalVelocity - this.gravity * dt);
    }

    this.desiredDelta.x = worldDirX * this.currentSpeed * dt;
    this.desiredDelta.y = this.verticalVelocity * dt;
    this.desiredDelta.z = worldDirZ * this.currentSpeed * dt;

    this.controller.computeColliderMovement(
      this.collider,
      this.desiredDelta,
      undefined,
      PLAYER_COLLISION_GROUPS
    );

    const mv = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.verticalVelocity < 0) {
      this.verticalVelocity = -0.5;
    }

    const pos = this.body.translation();
    this.computedPos.x = pos.x + mv.x;
    this.computedPos.y = pos.y + mv.y;
    this.computedPos.z = pos.z + mv.z;

    this.body.setNextKinematicTranslation(this.computedPos);

    if (clampedLen > 0.08) {
      const targetYaw = Math.atan2(-worldDirX, -worldDirZ);
      this.facingYaw = dampAngle(this.facingYaw, targetYaw, 14, dt);
    }

    this.mesh.updateAnimation({
      speed: this.currentSpeed,
      maxRunSpeed: this.sprintSpeed,
      grounded: this.grounded,
      sprinting: this.sprinting,
      carrying: Boolean(input.carrying),
      dt,
    });
  }

  teleport(x: number, y: number, z: number): void {
    const centerY = y + this.capsuleHalfHeight + this.capsuleRadius;
    this.body.setTranslation({ x, y: centerY, z }, true);
    this.body.setNextKinematicTranslation({ x, y: centerY, z });
    this.verticalVelocity = 0;
    this.currentSpeed = 0;
    this.facingYaw = 0;
    this.syncSnapshotsImmediate(x, y, z, this.facingYaw);
  }

  setActive(active: boolean): void {
    this.visible = active;
    this.mesh.root.visible = active;
    this.collider.setEnabled(active);
  }

  getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const p = this.body.translation();
    return out.set(p.x, p.y - (this.capsuleHalfHeight + this.capsuleRadius) - 0.055, p.z);
  }

  getFacingYaw(): number {
    return this.facingYaw;
  }

  getSpeed(): number {
    return this.currentSpeed;
  }

  isGrounded(): boolean {
    return this.grounded;
  }

  isSprinting(): boolean {
    return this.sprinting;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh.root);
    this.mesh.dispose();
    this.physics.world.removeCharacterController(this.controller);
  }
}
