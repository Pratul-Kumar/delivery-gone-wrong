import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { clamp } from '../../utils/math';
import { VEHICLE_COLLISION_GROUPS, WORLD_STATIC_GROUPS } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { VanMesh } from './VanMesh';

export interface VanDriveInput {
  throttle: number; // -1..+1 (W=+1, S=-1)
  steer: number; // -1..+1 (A=-1, D=+1)
  handbrake: boolean;
  horn: boolean;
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
  engineForce: 56,
  maxSpeedMs: 24,
  brakeForce: 2.4,
  sideFriction: 4.0,
  suspensionStiffness: 46,
  steerSpeedFactor: 1.0,
};

interface WheelConnection {
  x: number;
  y: number;
  z: number;
  steerable: boolean;
}

const WHEEL_RADIUS = 0.38;
const SUSPENSION_REST = 0.32;

const WHEEL_LAYOUT: WheelConnection[] = [
  { x: 0.92, y: 0.3, z: 1.45, steerable: true }, // Front-Left
  { x: -0.92, y: 0.3, z: 1.45, steerable: true }, // Front-Right
  { x: 0.92, y: 0.3, z: -1.35, steerable: false }, // Rear-Left
  { x: -0.92, y: 0.3, z: -1.35, steerable: false }, // Rear-Right
];

export class VanVehicle {
  readonly mesh: VanMesh;
  readonly chassis: RAPIER.RigidBody;
  readonly controller: RAPIER.DynamicRayCastVehicleController;

  private readonly physics: PhysicsWorld;
  private stats: VanStats;
  private currentSteer = 0;
  private hornPulseTimer = 0;

  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchUp = new THREE.Vector3();
  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchPos = new THREE.Vector3();

  private readonly prevPosition = new THREE.Vector3();
  private readonly currPosition = new THREE.Vector3();
  private readonly interpPosition = new THREE.Vector3();
  private readonly prevRotation = new THREE.Quaternion();
  private readonly currRotation = new THREE.Quaternion();
  private readonly interpRotation = new THREE.Quaternion();
  private readonly prevWheelSusp = [SUSPENSION_REST, SUSPENSION_REST, SUSPENSION_REST, SUSPENSION_REST];
  private readonly currWheelSusp = [SUSPENSION_REST, SUSPENSION_REST, SUSPENSION_REST, SUSPENSION_REST];
  private readonly prevWheelSteer = [0, 0, 0, 0];
  private readonly currWheelSteer = [0, 0, 0, 0];
  private readonly prevWheelSpin = [0, 0, 0, 0];
  private readonly currWheelSpin = [0, 0, 0, 0];

  constructor(
    physics: PhysicsWorld,
    scene: THREE.Scene,
    spawn: { x: number; y: number; z: number; rotY?: number },
    stats: VanStats = DEFAULT_VAN_STATS
  ) {
    this.physics = physics;
    this.stats = { ...stats };
    this.mesh = new VanMesh();
    scene.add(this.mesh.root);

    const R = physics.rapier;
    const rotY = spawn.rotY ?? Math.PI;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);

    const bodyDesc = R.RigidBodyDesc.dynamic()
      .setTranslation(spawn.x, spawn.y, spawn.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinearDamping(0.18)
      .setAngularDamping(0.55)
      .setCcdEnabled(true);

    this.chassis = physics.world.createRigidBody(bodyDesc);

    // Compound colliders leaving cargo interior open for packages (balanced front/rear COM)
    const addPart = (
      tx: number,
      ty: number,
      tz: number,
      hx: number,
      hy: number,
      hz: number,
      density: number
    ) => {
      const col = R.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(tx, ty, tz)
        .setDensity(density)
        .setFriction(0.75)
        .setRestitution(0.08)
        .setCollisionGroups(VEHICLE_COLLISION_GROUPS);
      physics.world.createCollider(col, this.chassis);
    };

    // Lower chassis & cargo floor (balanced slightly rear-ward to offset cab)
    addPart(0, 0.28, -0.08, 0.96, 0.19, 2.22, 1.35);
    // Front cab mass (lighter density so front suspension stays level with rear)
    addPart(0, 0.88, 1.4, 0.95, 0.52, 0.74, 0.42);
    // Cargo left & right walls
    addPart(0.94, 1.02, -0.78, 0.07, 0.56, 1.44, 0.48);
    addPart(-0.94, 1.02, -0.78, 0.07, 0.56, 1.44, 0.48);
    // Cargo front bulkhead
    addPart(0, 1.04, 0.62, 0.9, 0.58, 0.07, 0.25);
    // Rear tailgate & counter-balance axle mass
    addPart(0, 0.52, -1.75, 0.9, 0.16, 0.45, 0.62);

    this.controller = physics.world.createVehicleController(this.chassis);
    this.controller.indexUpAxis = 1;
    this.controller.setIndexForwardAxis = 2;

    for (let i = 0; i < WHEEL_LAYOUT.length; i++) {
      const w = WHEEL_LAYOUT[i]!;
      this.controller.addWheel(
        { x: w.x, y: w.y, z: w.z },
        { x: 0, y: -1, z: 0 },
        { x: -1, y: 0, z: 0 },
        SUSPENSION_REST,
        WHEEL_RADIUS
      );
      this.controller.setWheelMaxSuspensionTravel(i, 0.22);
      this.controller.setWheelMaxSuspensionForce(i, 65);
      this.controller.setWheelSuspensionCompression(i, 4.6);
      this.controller.setWheelSuspensionRelaxation(i, 5.4);
      this.controller.setWheelFrictionSlip(i, 2.6);
    }

    this.applyStats(this.stats);
    this.syncVisuals();
  }

  applyStats(stats: VanStats): void {
    this.stats = { ...stats };
    for (let i = 0; i < 4; i++) {
      const isFront = WHEEL_LAYOUT[i]!.steerable;
      this.controller.setWheelSuspensionStiffness(
        i,
        isFront ? stats.suspensionStiffness * 1.08 : stats.suspensionStiffness
      );
      this.controller.setWheelSideFrictionStiffness(i, stats.sideFriction);
    }
  }

  step(dt: number, input: VanDriveInput | null): void {
    const speed = this.controller.currentVehicleSpeed();
    const absSpeed = Math.abs(speed);

    let engineForce = 0;
    let brakeForce = 0;
    let brakingVisual = false;

    if (input) {
      // Steering: A (-1) -> +steerAngle (left in +Z forward), D (+1) -> -steerAngle (right)
      const speedSteerLimit = clamp(1 - absSpeed / 34, 0.35, 1) * this.stats.steerSpeedFactor;
      const targetSteer = -input.steer * 0.48 * speedSteerLimit;
      const steerRate = Math.abs(input.steer) > 0.05 ? 7.5 : 10.5;
      this.currentSteer += (targetSteer - this.currentSteer) * Math.min(1, dt * steerRate);

      if (input.throttle > 0.05) {
        if (speed < -1.5) {
          brakeForce = this.stats.brakeForce;
          brakingVisual = true;
        } else if (speed < this.stats.maxSpeedMs) {
          engineForce = input.throttle * this.stats.engineForce;
        }
      } else if (input.throttle < -0.05) {
        if (speed > 1.5) {
          brakeForce = this.stats.brakeForce;
          brakingVisual = true;
        } else if (speed > -9.5) {
          engineForce = input.throttle * (this.stats.engineForce * 0.72);
          brakingVisual = true;
        }
      } else {
        // Gentle engine coasting drag
        brakeForce = 0.06;
      }

      if (input.handbrake) {
        brakingVisual = true;
      }

      if (input.horn) {
        this.hornPulseTimer = 0.16;
      } else {
        this.hornPulseTimer = Math.max(0, this.hornPulseTimer - dt);
      }
    } else {
      // Parked van stays braked gently
      this.currentSteer *= Math.max(0, 1 - dt * 8);
      brakeForce = 0.5;
      this.hornPulseTimer = 0;
    }

    for (let i = 0; i < 4; i++) {
      const isFront = WHEEL_LAYOUT[i]!.steerable;
      this.controller.setWheelSteering(i, isFront ? this.currentSteer : 0);
      // Rear-wheel drive + front steering feels lively and arcade-responsive
      this.controller.setWheelEngineForce(i, isFront ? engineForce * 0.35 : engineForce * 0.85);
      const wheelBrake = !isFront && input?.handbrake ? this.stats.brakeForce * 1.45 : brakeForce;
      this.controller.setWheelBrake(i, wheelBrake);
    }

    this.controller.updateVehicle(dt, undefined, WORLD_STATIC_GROUPS);
    this.mesh.setLights(brakingVisual, this.hornPulseTimer > 0);
    this.syncVisuals();
  }

  capturePrevTransform(): void {
    this.prevPosition.copy(this.currPosition);
    this.prevRotation.copy(this.currRotation);
    for (let i = 0; i < 4; i++) {
      this.prevWheelSusp[i] = this.currWheelSusp[i]!;
      this.prevWheelSteer[i] = this.currWheelSteer[i]!;
      this.prevWheelSpin[i] = this.currWheelSpin[i]!;
    }
  }

  captureCurrTransform(): void {
    const t = this.chassis.translation();
    const r = this.chassis.rotation();
    this.currPosition.set(t.x, t.y, t.z);
    this.currRotation.set(r.x, r.y, r.z, r.w);
    for (let i = 0; i < 4; i++) {
      this.currWheelSusp[i] = this.controller.wheelSuspensionLength(i) ?? SUSPENSION_REST;
      this.currWheelSteer[i] = this.controller.wheelSteering(i) ?? 0;
      this.currWheelSpin[i] = this.controller.wheelRotation(i) ?? 0;
    }
  }

  applyInterpolatedPose(alpha: number): void {
    this.interpPosition.lerpVectors(this.prevPosition, this.currPosition, alpha);
    this.interpRotation.slerpQuaternions(this.prevRotation, this.currRotation, alpha);
    this.mesh.root.position.copy(this.interpPosition);
    this.mesh.root.quaternion.copy(this.interpRotation);

    for (let i = 0; i < 4; i++) {
      const layout = WHEEL_LAYOUT[i]!;
      const visual = this.mesh.wheels[i]!;
      const suspLen =
        this.prevWheelSusp[i]! + (this.currWheelSusp[i]! - this.prevWheelSusp[i]!) * alpha;
      const steer =
        this.prevWheelSteer[i]! + (this.currWheelSteer[i]! - this.prevWheelSteer[i]!) * alpha;
      const rot =
        this.prevWheelSpin[i]! + (this.currWheelSpin[i]! - this.prevWheelSpin[i]!) * alpha;

      visual.steerPivot.position.set(layout.x, layout.y - suspLen, layout.z);
      visual.steerPivot.rotation.y = steer;
      visual.spinGroup.rotation.x = rot;
    }
  }

  getInterpolatedPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.interpPosition);
  }

  syncVisuals(): void {
    this.captureCurrTransform();
    this.capturePrevTransform();
    this.applyInterpolatedPose(1);
  }

  isOverturned(): boolean {
    const r = this.chassis.rotation();
    this.scratchQuat.set(r.x, r.y, r.z, r.w);
    this.scratchUp.set(0, 1, 0).applyQuaternion(this.scratchQuat);
    return this.scratchUp.y < 0.45;
  }

  recoverUpright(): void {
    const t = this.chassis.translation();
    const r = this.chassis.rotation();
    this.scratchQuat.set(r.x, r.y, r.z, r.w);
    this.scratchForward.set(0, 0, 1).applyQuaternion(this.scratchQuat);
    const yaw = Math.atan2(this.scratchForward.x, this.scratchForward.z);
    const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

    this.chassis.setTranslation({ x: t.x, y: t.y + 1.15, z: t.z }, true);
    this.chassis.setRotation({ x: upright.x, y: upright.y, z: upright.z, w: upright.w }, true);
    this.chassis.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassis.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.syncVisuals();
  }

  resetTo(x: number, y: number, z: number, rotY = Math.PI): void {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    this.chassis.setTranslation({ x, y, z }, true);
    this.chassis.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.chassis.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassis.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.syncVisuals();
  }

  getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.chassis.translation();
    return out.set(t.x, t.y, t.z);
  }

  getSpeedMs(): number {
    return this.controller.currentVehicleSpeed();
  }

  getExitPosition(): THREE.Vector3 {
    const t = this.chassis.translation();
    const r = this.chassis.rotation();
    this.scratchQuat.set(r.x, r.y, r.z, r.w);

    // Driver side (+X in +Z forward local space), fallback to -X or roof
    const candidates = [
      new THREE.Vector3(2.15, 0.25, 1.1),
      new THREE.Vector3(-2.15, 0.25, 1.1),
      new THREE.Vector3(0, 2.35, 1.1),
    ];

    for (const localOffset of candidates) {
      const worldOffset = localOffset.clone().applyQuaternion(this.scratchQuat);
      const wx = t.x + worldOffset.x;
      const wy = Math.max(0.2, t.y + worldOffset.y - 0.5);
      const wz = t.z + worldOffset.z;

      const dirLen = worldOffset.length();
      const hit = this.physics.castWorldRay(
        { x: t.x, y: t.y + 0.6, z: t.z },
        {
          x: worldOffset.x / dirLen,
          y: worldOffset.y / dirLen,
          z: worldOffset.z / dirLen,
        },
        dirLen,
        WORLD_STATIC_GROUPS
      );
      if (hit === null) {
        return this.scratchPos.set(wx, wy, wz);
      }
    }

    return this.scratchPos.set(t.x, t.y + 2.2, t.z);
  }

  getCargoWorldTransform(): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const t = this.chassis.translation();
    const r = this.chassis.rotation();
    const quat = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const localCargoCenter = new THREE.Vector3(0, 0.72, -0.78).applyQuaternion(quat);
    return {
      pos: new THREE.Vector3(t.x + localCargoCenter.x, t.y + localCargoCenter.y, t.z + localCargoCenter.z),
      quat,
    };
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh.root);
    this.mesh.dispose();
    this.physics.world.removeVehicleController(this.controller);
  }
}
