import * as THREE from 'three';
import { CollisionGroup, packCollisionGroups } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { clamp, damp } from '../../utils/math';

const CAMERA_RAY_GROUPS = packCollisionGroups(0xffff, CollisionGroup.WORLD_STATIC);

export interface CameraTarget {
  x: number;
  y: number;
  z: number;
  speed: number;
  mode: 'walking' | 'driving';
}

export class ThirdPersonCamera {
  private yaw = 0;
  private pitch = 0.34;
  private currentDistance = 6.2;
  private shakeTime = 0;
  private shakeStrength = 0;

  private readonly smoothPivot = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly rayOrigin = { x: 0, y: 0, z: 0 };
  private readonly rayDir = { x: 0, y: 0, z: 0 };
  private initialized = false;

  addLookDelta(dx: number, dy: number): void {
    this.yaw -= dx * 0.0045;
    this.pitch = clamp(this.pitch + dy * 0.0038, 0.08, 1.15);
  }

  triggerShake(strength: number, duration = 0.25): void {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  getYaw(): number {
    return this.yaw;
  }

  update(
    camera: THREE.PerspectiveCamera,
    physics: PhysicsWorld,
    target: CameraTarget,
    dt: number
  ): void {
    const pivotHeight = target.mode === 'driving' ? 1.85 : 1.45;
    const targetPivotX = target.x;
    const targetPivotY = target.y + pivotHeight;
    const targetPivotZ = target.z;

    if (!this.initialized) {
      this.smoothPivot.set(targetPivotX, targetPivotY, targetPivotZ);
      this.initialized = true;
    } else {
      const followRate = target.mode === 'driving' ? 12 : 16;
      this.smoothPivot.x = damp(this.smoothPivot.x, targetPivotX, followRate, dt);
      this.smoothPivot.y = damp(this.smoothPivot.y, targetPivotY, followRate, dt);
      this.smoothPivot.z = damp(this.smoothPivot.z, targetPivotZ, followRate, dt);
    }

    const baseDist =
      target.mode === 'driving'
        ? 8.5 + clamp(target.speed * 0.14, 0, 3.2)
        : 5.8;

    const horizDist = Math.cos(this.pitch) * baseDist;
    const offsetX = Math.sin(this.yaw) * horizDist;
    const offsetY = Math.sin(this.pitch) * baseDist;
    const offsetZ = Math.cos(this.yaw) * horizDist;

    const totalDist = Math.hypot(offsetX, offsetY, offsetZ);
    this.rayOrigin.x = this.smoothPivot.x;
    this.rayOrigin.y = this.smoothPivot.y;
    this.rayOrigin.z = this.smoothPivot.z;
    this.rayDir.x = offsetX / totalDist;
    this.rayDir.y = offsetY / totalDist;
    this.rayDir.z = offsetZ / totalDist;

    const hitDist = physics.castWorldRay(
      this.rayOrigin,
      this.rayDir,
      totalDist,
      CAMERA_RAY_GROUPS
    );

    const safeDist = hitDist !== null ? Math.max(1.4, hitDist - 0.45) : totalDist;
    const distRate = safeDist < this.currentDistance ? 16 : 6;
    this.currentDistance = damp(this.currentDistance, safeDist, distRate, dt);

    const targetCamX = this.smoothPivot.x + this.rayDir.x * this.currentDistance;
    const targetCamY = Math.max(0.5, this.smoothPivot.y + this.rayDir.y * this.currentDistance);
    const targetCamZ = this.smoothPivot.z + this.rayDir.z * this.currentDistance;
    this.desiredCamPos.set(targetCamX, targetCamY, targetCamZ);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime > 0 ? this.shakeStrength : 0;
      this.desiredCamPos.x += (Math.random() - 0.5) * decay;
      this.desiredCamPos.y += (Math.random() - 0.5) * decay;
      if (this.shakeTime === 0) this.shakeStrength = 0;
    }

    camera.position.copy(this.desiredCamPos);
    camera.lookAt(this.smoothPivot);
  }
}
