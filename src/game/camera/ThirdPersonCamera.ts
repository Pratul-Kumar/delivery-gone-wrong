import * as THREE from 'three';
import { CollisionGroup, packCollisionGroups } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

const CAMERA_RAY_GROUPS = packCollisionGroups(0xffff, CollisionGroup.WORLD_STATIC);

function dampFactor(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * Math.max(0, dt));
}

export class ThirdPersonCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly currentPos = new THREE.Vector3(0, 6, 12);
  private readonly currentLook = new THREE.Vector3(0, 1.2, 0);
  private orbitYawOffset = 0;
  private orbitPitch = 0.24;
  private smoothDistance = 8.4;
  private shakeIntensity = 0;
  private currentFov = 62;
  private lastTargetYaw = 0;

  constructor(aspect = 16 / 9) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, 900);
    this.camera.position.copy(this.currentPos);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  getYaw(): number {
    return this.lastTargetYaw + this.orbitYawOffset;
  }

  addLookDelta(dx: number, dy: number): void {
    this.orbitYawOffset -= dx * 0.0045;
    this.orbitPitch = Math.max(0.06, Math.min(0.68, this.orbitPitch + dy * 0.0035));
  }

  triggerShake(intensity: number): void {
    this.shakeIntensity = Math.min(0.55, Math.max(this.shakeIntensity, intensity));
  }

  snapTo(
    camera: THREE.PerspectiveCamera,
    targetPos: THREE.Vector3,
    targetYaw: number,
    mode: 'on_foot' | 'driving'
  ): void {
    this.lastTargetYaw = targetYaw;
    this.orbitYawOffset = 0;
    this.orbitPitch = mode === 'driving' ? 0.22 : 0.24;
    const baseDist = mode === 'driving' ? 8.0 : 5.2;
    this.smoothDistance = baseDist;
    const heightOffset = mode === 'driving' ? 2.65 : 1.95;
    const totalYaw = targetYaw + Math.PI;
    const horizDist = Math.cos(this.orbitPitch) * baseDist;
    const vertDist = Math.sin(this.orbitPitch) * baseDist + heightOffset;

    const pivot = new THREE.Vector3(targetPos.x, targetPos.y + (mode === 'driving' ? 1.4 : 1.25), targetPos.z);
    this.currentPos.set(
      pivot.x + Math.sin(totalYaw) * horizDist,
      pivot.y + vertDist,
      pivot.z + Math.cos(totalYaw) * horizDist
    );
    this.currentLook.set(targetPos.x, targetPos.y + (mode === 'driving' ? 1.35 : 1.25), targetPos.z);
    this.currentFov = mode === 'driving' ? 62 : 60;
    camera.fov = this.currentFov;
    camera.updateProjectionMatrix();
    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
  }

  update(
    camera: THREE.PerspectiveCamera,
    dt: number,
    targetPos: THREE.Vector3,
    targetYaw: number,
    mode: 'on_foot' | 'driving',
    speedKmh = 0,
    physics?: PhysicsWorld,
    boosting = false
  ): void {
    this.lastTargetYaw = targetYaw;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const clampedSpeed = Math.max(0, Math.min(130, speedKmh));
    const desiredBaseDist = mode === 'driving' ? 8.0 + Math.min(2.0, clampedSpeed / 65) : 5.2;
    const heightOffset = mode === 'driving' ? 2.65 : 1.95;

    if (mode === 'driving') {
      this.orbitYawOffset *= Math.exp(-3.2 * safeDt);
    }

    const totalYaw = targetYaw + Math.PI + this.orbitYawOffset;
    const horizDist = Math.cos(this.orbitPitch) * desiredBaseDist;
    const vertDist = Math.sin(this.orbitPitch) * desiredBaseDist + heightOffset;

    const pivot = new THREE.Vector3(targetPos.x, targetPos.y + (mode === 'driving' ? 1.85 : 1.25), targetPos.z);
    const desiredCamPos = new THREE.Vector3(
      pivot.x + Math.sin(totalYaw) * horizDist,
      pivot.y + vertDist,
      pivot.z + Math.cos(totalYaw) * horizDist
    );

    const dir = desiredCamPos.clone().sub(pivot);
    const fullDist = dir.length();
    const minDist = mode === 'driving' ? 4.25 : 2.6;
    let clampedDist = fullDist;
    if (fullDist > 0.5 && physics) {
      dir.normalize();
      const hit = physics.castWorldRay(
        { x: pivot.x, y: pivot.y, z: pivot.z },
        { x: dir.x, y: dir.y, z: dir.z },
        fullDist,
        CAMERA_RAY_GROUPS
      );
      if (hit !== null && hit < fullDist - 0.35) {
        clampedDist = Math.max(minDist, hit - 0.55);
      }
    } else if (fullDist > 0.001) {
      dir.normalize();
    }

    const pullInSpeed = clampedDist < this.smoothDistance ? 32 : 8.5;
    this.smoothDistance += (clampedDist - this.smoothDistance) * dampFactor(pullInSpeed, safeDt);
    const extraLift = mode === 'driving' ? Math.max(0, (4.8 - this.smoothDistance) * 1.15) : 0;
    const finalDesiredPos = pivot.clone().addScaledVector(dir, this.smoothDistance);
    finalDesiredPos.y += extraLift;

    const posDamp = dampFactor(mode === 'driving' ? 18 : 13, safeDt);
    const lookDamp = dampFactor(mode === 'driving' ? 24 : 16, safeDt);

    this.currentPos.lerp(finalDesiredPos, posDamp);
    const lookAhead = mode === 'driving' ? Math.min(3.6, clampedSpeed * 0.032) : 0.4;
    const desiredLook = new THREE.Vector3(
      targetPos.x + Math.sin(targetYaw) * lookAhead,
      targetPos.y + (mode === 'driving' ? 1.35 : 1.25),
      targetPos.z + Math.cos(targetYaw) * lookAhead
    );
    this.currentLook.lerp(desiredLook, lookDamp);

    const targetFov =
      mode === 'driving'
        ? Math.min(72, 62 + (clampedSpeed / 115) * 6.5 + (boosting ? 3.5 : 0))
        : 60;
    if (Math.abs(targetFov - this.currentFov) > 0.04) {
      this.currentFov += (targetFov - this.currentFov) * dampFactor(8.0, safeDt);
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }

    camera.position.copy(this.currentPos);
    if (this.shakeIntensity > 0.004) {
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.8;
      this.shakeIntensity *= Math.exp(-10 * safeDt);
    } else {
      this.shakeIntensity = 0;
    }

    camera.lookAt(this.currentLook);
  }
}
