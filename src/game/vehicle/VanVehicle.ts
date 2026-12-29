import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { CollisionGroup, packCollisionGroups, VEHICLE_COLLISION_GROUPS } from '../physics/CollisionGroups';
import { getSurfaceHeightAt, sampleSplineSurface, TOWN_BOUNDS } from '../world/oopsvilleMap';
import { VanMesh } from './VanMesh';

export interface VanDriveInput {
  throttle: number;
  steer: number;
  brake?: boolean;
  handbrake?: boolean;
  boost?: boolean;
  drift?: boolean;
  horn?: boolean;
}

export interface VanStats {
  engineForce: number;
  maxSpeedMs: number;
  brakeForce: number;
  sideFriction: number;
  suspensionStiffness: number;
  steerSpeedFactor: number;
}

export const DEFAULT_VAN_STATS: VanStats = {
  engineForce: 1850,
  maxSpeedMs: 27,
  brakeForce: 52,
  sideFriction: 5.0,
  suspensionStiffness: 28,
  steerSpeedFactor: 1.0,
};

export interface VanStepOptions {
  speedMultiplier?: number;
  steeringWobble?: number;
  onWallHit?: (impactSpeed: number) => void;
  onHardLanding?: (impactSpeed: number) => void;
}

const WORLD_RAY_FILTER = packCollisionGroups(0xffff, CollisionGroup.WORLD_STATIC);
const WHEEL_OFFSETS: ReadonlyArray<{ x: number; z: number; isFront: boolean }> = [
  { x: -0.92, z: 1.46, isFront: true },
  { x: 0.92, z: 1.46, isFront: true },
  { x: -0.92, z: -1.36, isFront: false },
  { x: 0.92, z: -1.36, isFront: false },
];
const WHEEL_RADIUS = 0.38;

export class VanVehicle {
  readonly mesh = new VanMesh();
  readonly chassis: RAPIER.RigidBody;
  stats: VanStats;

  private readonly physics: PhysicsWorld;
  private readonly pos = new THREE.Vector3();
  private readonly prevPos = new THREE.Vector3();
  private readonly currPos = new THREE.Vector3();
  private readonly prevQuat = new THREE.Quaternion();
  private readonly currQuat = new THREE.Quaternion();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private forwardSpeed = 0; // m/s
  private lateralSpeed = 0; // m/s
  private verticalVel = 0; // m/s
  private grounded = true;
  private steerAngle = 0;
  private prevSteerAngle = 0;
  private wheelSpin = 0;
  private prevWheelSpin = 0;
  private wheelRestY: [number, number, number, number] = [
    WHEEL_RADIUS,
    WHEEL_RADIUS,
    WHEEL_RADIUS,
    WHEEL_RADIUS,
  ];
  private prevWheelRestY: [number, number, number, number] = [
    WHEEL_RADIUS,
    WHEEL_RADIUS,
    WHEEL_RADIUS,
    WHEEL_RADIUS,
  ];

  private boostMeter = 55;
  private boosting = false;
  private drifting = false;
  private driftChargeSec = 0;
  private elapsedSec = 0;

  constructor(physics: PhysicsWorld, spawnPos: [number, number, number], stats = DEFAULT_VAN_STATS) {
    this.physics = physics;
    this.stats = { ...stats };

    const bodyDesc = physics.rapier.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(spawnPos[0], spawnPos[1], spawnPos[2]);
    this.chassis = physics.world.createRigidBody(bodyDesc);

    const colliderDesc = physics.rapier.ColliderDesc.cuboid(1.02, 0.72, 2.28)
      .setTranslation(0, 0.92, 0)
      .setFriction(0.3)
      .setRestitution(0.1)
      .setCollisionGroups(VEHICLE_COLLISION_GROUPS);
    physics.world.createCollider(colliderDesc, this.chassis);

    this.pos.set(spawnPos[0], spawnPos[1], spawnPos[2]);
    this.prevPos.copy(this.pos);
    this.currPos.copy(this.pos);
    this.prevQuat.identity();
    this.currQuat.identity();
    this.mesh.root.position.copy(this.pos);
  }

  applyStats(stats: VanStats): void {
    this.stats = { ...stats };
  }

  getBoostMeter(): number {
    return this.boostMeter;
  }

  addBoost(amount: number): void {
    this.boostMeter = Math.max(0, Math.min(100, this.boostMeter + amount));
  }

  isBoosting(): boolean {
    return this.boosting;
  }

  isDrifting(): boolean {
    return this.drifting;
  }

  isAirborne(): boolean {
    return !this.grounded;
  }

  isOverturned(): boolean {
    return Math.abs(this.roll) > 1.05 || Math.abs(this.pitch) > 1.05;
  }

  getSpeedMs(): number {
    return Math.hypot(this.forwardSpeed, this.lateralSpeed);
  }

  getSpeedKmh(): number {
    return this.getSpeedMs() * 3.6;
  }

  getForwardSpeedMs(): number {
    return this.forwardSpeed;
  }

  getDriftChargeSec(): number {
    return this.driftChargeSec;
  }

  getHeadingYaw(): number {
    return this.yaw;
  }

  capturePrevTransform(): void {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    this.prevSteerAngle = this.steerAngle;
    this.prevWheelSpin = this.wheelSpin;
    this.prevWheelRestY[0] = this.wheelRestY[0];
    this.prevWheelRestY[1] = this.wheelRestY[1];
    this.prevWheelRestY[2] = this.wheelRestY[2];
    this.prevWheelRestY[3] = this.wheelRestY[3];
  }

  captureCurrTransform(): void {
    this.currPos.copy(this.pos);
    this.tmpEuler.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.currQuat.setFromEuler(this.tmpEuler);
  }

  applyInterpolatedPose(alpha: number): void {
    const t = Math.max(0, Math.min(1, alpha));
    this.mesh.root.position.lerpVectors(this.prevPos, this.currPos, t);
    this.tmpQuat.slerpQuaternions(this.prevQuat, this.currQuat, t);
    this.mesh.root.quaternion.copy(this.tmpQuat);

    const interpSteer = this.prevSteerAngle + (this.steerAngle - this.prevSteerAngle) * t;
    const interpSpin = this.prevWheelSpin + (this.wheelSpin - this.prevWheelSpin) * t;

    for (let i = 0; i < 4; i++) {
      const wheel = this.mesh.wheels[i];
      const off = WHEEL_OFFSETS[i];
      if (!wheel || !off) continue;
      const prevY = this.prevWheelRestY[i] ?? WHEEL_RADIUS;
      const currY = this.wheelRestY[i] ?? WHEEL_RADIUS;
      const wy = prevY + (currY - prevY) * t;
      wheel.steerPivot.position.set(off.x, wy, off.z);
      wheel.steerPivot.rotation.set(0, off.isFront ? interpSteer : 0, 0);
      wheel.spinGroup.rotation.set(interpSpin, 0, 0);
    }
  }

  getInterpolatedPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.mesh.root.position);
  }

  getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.pos);
  }

  pushOut(dx: number, dz: number): void {
    this.pos.x += dx;
    this.pos.z += dz;
    this.forwardSpeed *= 0.5;
    this.chassis.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
  }

  step(dt: number, input: VanDriveInput | null, options: VanStepOptions = {}): void {
    this.elapsedSec += dt;
    const speedMultiplier = options.speedMultiplier ?? 1.0;
    const steeringWobble = options.steeringWobble ?? 0;

    const throttle = input ? input.throttle : 0;
    const steerInput = input ? input.steer : 0;
    const braking = input ? input.brake || input.handbrake : false;
    const wantsBoostInput = input ? Boolean(input.boost) : false;
    const wantsDriftInput = input ? Boolean(input.drift || input.handbrake) : false;
    const honking = input ? Boolean(input.horn) : false;

    const accelFactor = this.stats.engineForce / DEFAULT_VAN_STATS.engineForce;
    const handlingFactor = this.stats.steerSpeedFactor;
    const gripFactor = this.stats.sideFriction / DEFAULT_VAN_STATS.sideFriction;
    const brakeFactor = this.stats.brakeForce / DEFAULT_VAN_STATS.brakeForce;

    const maxForwardMs = this.stats.maxSpeedMs * speedMultiplier;
    const maxReverseMs = maxForwardMs * 0.42;
    const accelRate = 17.5 * accelFactor * speedMultiplier;
    const reverseRate = 13.5 * accelFactor;

    const wantsBoost = wantsBoostInput && this.boostMeter > 2 && throttle > 0.1;
    this.boosting = wantsBoost;
    if (this.boosting) {
      this.boostMeter = Math.max(0, this.boostMeter - 26 * dt);
    } else {
      this.boostMeter = Math.min(100, this.boostMeter + 2.2 * dt);
    }

    const boostScale = this.boosting ? 1.32 : 1.0;
    const effectiveMaxSpeed = maxForwardMs * boostScale;

    if (throttle > 0.05) {
      if (this.forwardSpeed < 0) {
        this.forwardSpeed = Math.min(0, this.forwardSpeed + 32 * brakeFactor * dt);
      } else {
        this.forwardSpeed = Math.min(
          effectiveMaxSpeed,
          this.forwardSpeed + accelRate * throttle * boostScale * dt
        );
      }
    } else if (throttle < -0.05) {
      if (this.forwardSpeed > 1.0) {
        this.forwardSpeed = Math.max(0, this.forwardSpeed - 30 * brakeFactor * dt);
      } else {
        this.forwardSpeed = Math.max(-maxReverseMs, this.forwardSpeed + reverseRate * throttle * dt);
      }
    } else {
      const drag = this.grounded ? 7.2 : 1.6;
      if (Math.abs(this.forwardSpeed) <= drag * dt) {
        this.forwardSpeed = 0;
      } else {
        this.forwardSpeed -= Math.sign(this.forwardSpeed) * drag * dt;
      }
    }

    if (braking && Math.abs(this.forwardSpeed) > 0.2) {
      const brakeDecel = 26 * brakeFactor * dt;
      if (Math.abs(this.forwardSpeed) <= brakeDecel) {
        this.forwardSpeed = 0;
      } else {
        this.forwardSpeed -= Math.sign(this.forwardSpeed) * brakeDecel;
      }
    }

    const turnInput = -steerInput;
    const wobble = steeringWobble > 0 ? Math.sin(this.elapsedSec * 14) * steeringWobble : 0;
    const targetSteer = (turnInput * 0.44 + wobble) * (0.7 + 0.3 * handlingFactor);
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, 12 * dt);

    const absSpeed = Math.abs(this.forwardSpeed);
    this.drifting = this.grounded && wantsDriftInput && absSpeed > 7.5 && Math.abs(steerInput) > 0.1;

    if (this.drifting) {
      this.driftChargeSec += dt;
      this.boostMeter = Math.min(100, this.boostMeter + 14 * dt);
    } else {
      this.driftChargeSec = 0;
    }

    const surface = sampleSplineSurface(this.pos.x, this.pos.z);
    const surfaceGripScale = surface.onRoad ? 1.12 : 0.78;
    const speedFactor = Math.min(1, absSpeed / 5.2);
    const steerSign = this.forwardSpeed >= -0.2 ? 1 : -1;
    const turnRate =
      (this.drifting ? 2.85 : 2.35) * handlingFactor * speedFactor * steerSign;
    this.yaw += (turnInput + wobble * 1.4) * turnRate * dt;

    const targetLateral = this.drifting ? -turnInput * absSpeed * 0.2 : 0;
    const exitRecoveryBoost = !this.drifting && Math.abs(this.lateralSpeed) > 0.35 ? 1.45 : 1.0;
    const lateralGrip = (this.drifting ? 5.8 : 17.5) * gripFactor * surfaceGripScale * exitRecoveryBoost;
    this.lateralSpeed += (targetLateral - this.lateralSpeed) * Math.min(1, lateralGrip * dt);
    if (!surface.onRoad && this.grounded && absSpeed > 14) {
      this.forwardSpeed -= Math.sign(this.forwardSpeed) * 2.4 * dt;
    }

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const vx = sinY * this.forwardSpeed + cosY * this.lateralSpeed;
    const vz = cosY * this.forwardSpeed - sinY * this.lateralSpeed;

    let nextX = this.pos.x + vx * dt;
    let nextZ = this.pos.z + vz * dt;

    const moveLen = Math.hypot(vx, vz);
    if (moveLen > 0.05) {
      const dirX = vx / moveLen;
      const dirZ = vz / moveLen;
      const stepDist = moveLen * dt;
      const shape = new this.physics.rapier.Cuboid(0.96, 0.46, 2.15);
      const shapePos = { x: this.pos.x, y: this.pos.y + 0.76, z: this.pos.z };
      const shapeRot = {
        x: 0,
        y: Math.sin(this.yaw * 0.5),
        z: 0,
        w: Math.cos(this.yaw * 0.5),
      };
      const hit = this.physics.world.castShape(
        shapePos,
        shapeRot,
        { x: dirX, y: 0, z: dirZ },
        shape,
        0,
        stepDist + 0.08,
        true,
        undefined,
        WORLD_RAY_FILTER
      );
      if (hit && hit.time_of_impact <= stepDist + 0.06) {
        const nx = hit.normal1.x;
        const nz = hit.normal1.z;
        const horizN = Math.hypot(nx, nz);
        // Only block/slide against vertical walls/barriers (ignore road ramps & banked terrain)
        if (horizN > 0.52) {
          const nrmX = nx / horizN;
          const nrmZ = nz / horizN;
          const impactSpeed = Math.abs(this.forwardSpeed);
          const vn = vx * nrmX + vz * nrmZ;
          const slideVx = vn < 0 ? vx - vn * nrmX : vx;
          const slideVz = vn < 0 ? vz - vn * nrmZ : vz;
          nextX = this.pos.x + slideVx * dt * 0.65 + nrmX * 0.08;
          nextZ = this.pos.z + slideVz * dt * 0.65 + nrmZ * 0.08;
          this.forwardSpeed *= 0.45;
          this.lateralSpeed *= 0.35;
          if (impactSpeed > 6.5) {
            options.onWallHit?.(impactSpeed);
          }
        }
      }
    }

    nextX = Math.max(TOWN_BOUNDS.minX + 8, Math.min(TOWN_BOUNDS.maxX - 8, nextX));
    nextZ = Math.max(TOWN_BOUNDS.minZ + 8, Math.min(TOWN_BOUNDS.maxZ - 8, nextZ));

    const frontProbe = getSurfaceHeightAt(nextX + sinY * 1.45, nextZ + cosY * 1.45);
    const rearProbe = getSurfaceHeightAt(nextX - sinY * 1.45, nextZ - cosY * 1.45);
    const centerRay = this.sampleGroundY(nextX, this.pos.y + 2.8, nextZ);
    const centerAnalytic = getSurfaceHeightAt(nextX, nextZ);
    const centerProbe = Math.max(centerRay, centerAnalytic);
    const groundY = Math.max(centerProbe, (frontProbe + rearProbe) * 0.5);

    if (this.grounded) {
      if (this.pos.y > groundY + 0.45 && Math.abs(this.forwardSpeed) > 10) {
        this.grounded = false;
        this.verticalVel = Math.max(0, (frontProbe - rearProbe) * 1.6);
      } else {
        this.pos.y = groundY;
        this.verticalVel = 0;
      }
    } else {
      this.verticalVel -= 26.0 * dt;
      this.pos.y += this.verticalVel * dt;
      if (this.pos.y <= groundY) {
        const landingSpeed = Math.abs(this.verticalVel);
        this.pos.y = groundY;
        this.verticalVel = 0;
        this.grounded = true;
        if (landingSpeed > 10.5) {
          options.onHardLanding?.(landingSpeed);
        }
      }
    }

    this.pos.x = nextX;
    this.pos.z = nextZ;

    const roadSlopePitch = this.grounded
      ? Math.atan2(rearProbe - frontProbe, 2.9)
      : Math.max(-0.28, Math.min(0.28, -this.verticalVel * 0.025));
    const accelSquat = throttle > 0.1 ? -0.025 : throttle < -0.1 ? 0.03 : 0;
    const targetPitch = roadSlopePitch + accelSquat;
    const targetRoll = -steerInput * Math.min(0.085, (absSpeed / 26) * 0.065) * (this.drifting ? 1.35 : 1.0);

    this.pitch += (targetPitch - this.pitch) * Math.min(1, 10 * dt);
    this.roll += (targetRoll - this.roll) * Math.min(1, 11 * dt);

    this.wheelSpin += (this.forwardSpeed / WHEEL_RADIUS) * dt;
    const wy = this.grounded ? WHEEL_RADIUS : WHEEL_RADIUS - 0.05;
    this.wheelRestY[0] = wy;
    this.wheelRestY[1] = wy;
    this.wheelRestY[2] = wy;
    this.wheelRestY[3] = wy;

    this.tmpEuler.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.chassis.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    this.chassis.setNextKinematicRotation({
      x: this.tmpQuat.x,
      y: this.tmpQuat.y,
      z: this.tmpQuat.z,
      w: this.tmpQuat.w,
    });

    this.mesh.setLights(braking || throttle < -0.1, honking);
  }

  private sampleGroundY(x: number, fromY: number, z: number): number {
    const hit = this.physics.castWorldRay(
      { x, y: fromY, z },
      { x: 0, y: -1, z: 0 },
      12.0,
      WORLD_RAY_FILTER
    );
    if (hit !== null) {
      return fromY - hit;
    }
    return getSurfaceHeightAt(x, z);
  }

  recoverUpright(): void {
    const spline = sampleSplineSurface(this.pos.x, this.pos.z);
    if (!spline.onRoad) {
      const toRoadX = spline.closestX - this.pos.x;
      const toRoadZ = spline.closestZ - this.pos.z;
      const dist = Math.hypot(toRoadX, toRoadZ);
      if (dist > 0.1) {
        const step = Math.min(dist, 4.0);
        this.pos.x += (toRoadX / dist) * step;
        this.pos.z += (toRoadZ / dist) * step;
      }
    }
    const groundY = this.sampleGroundY(this.pos.x, this.pos.y + 4.0, this.pos.z);
    this.pos.y = groundY + 0.65;
    // Align yaw to nearest spline tangent (preserving general heading direction)
    const dot = Math.sin(this.yaw) * spline.tangentX + Math.cos(this.yaw) * spline.tangentZ;
    const tx = dot >= 0 ? spline.tangentX : -spline.tangentX;
    const tz = dot >= 0 ? spline.tangentZ : -spline.tangentZ;
    this.yaw = Math.atan2(tx, tz);
    this.pitch = 0;
    this.roll = 0;
    this.forwardSpeed *= 0.35;
    this.lateralSpeed = 0;
    this.verticalVel = 2.5;
    this.grounded = false;
    this.capturePrevTransform();
    this.captureCurrTransform();
    this.applyInterpolatedPose(1);
    this.chassis.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
  }

  resetTo(pos: [number, number, number], yaw = 0): void {
    this.pos.set(pos[0], pos[1], pos[2]);
    this.yaw = yaw;
    this.pitch = 0;
    this.roll = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.verticalVel = 0;
    this.grounded = true;
    this.steerAngle = 0;
    this.prevSteerAngle = 0;
    this.boostMeter = 55;
    this.drifting = false;
    this.boosting = false;
    this.capturePrevTransform();
    this.captureCurrTransform();
    this.applyInterpolatedPose(1);
    this.chassis.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    this.chassis.setNextKinematicRotation({
      x: this.currQuat.x,
      y: this.currQuat.y,
      z: this.currQuat.z,
      w: this.currQuat.w,
    });
  }

  getExitPosition(side: 'left' | 'right' = 'left'): THREE.Vector3 {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const sideOffset = side === 'left' ? -1.75 : 1.75;
    const forwardOffset = 1.05;
    const x = this.pos.x + cosY * sideOffset + sinY * forwardOffset;
    const z = this.pos.z - sinY * sideOffset + cosY * forwardOffset;
    const groundY = this.sampleGroundY(x, this.pos.y + 3.0, z);
    return new THREE.Vector3(x, groundY + 0.98, z);
  }

  getCargoWorldTransform(): { position: THREE.Vector3; quaternion: THREE.Quaternion } {
    return {
      position: this.mesh.root.position.clone(),
      quaternion: this.mesh.root.quaternion.clone(),
    };
  }

  dispose(): void {
    this.mesh.dispose();
  }
}
