import * as THREE from 'three';
import type { VanVehicle } from '../vehicle/VanVehicle';

const CARGO_SLOTS_LOCAL: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0.68, -0.85],
  [-0.42, 0.68, -1.35],
  [0.42, 0.68, -1.35],
  [0, 1.15, -0.95],
];

export class CargoBay {
  private readonly van: VanVehicle;
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchPos = new THREE.Vector3();

  constructor(van: VanVehicle) {
    this.van = van;
  }

  getRearTailgateWorldPos(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.van.chassis.translation();
    const r = this.van.chassis.rotation();
    this.scratchQuat.set(r.x, r.y, r.z, r.w);
    this.scratchPos.set(0, 0.65, -2.55).applyQuaternion(this.scratchQuat);
    return out.set(t.x + this.scratchPos.x, t.y + this.scratchPos.y, t.z + this.scratchPos.z);
  }

  getCabDoorWorldPos(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.van.chassis.translation();
    const r = this.van.chassis.rotation();
    this.scratchQuat.set(r.x, r.y, r.z, r.w);
    this.scratchPos.set(0, 0.7, 1.3).applyQuaternion(this.scratchQuat);
    return out.set(t.x + this.scratchPos.x, t.y + this.scratchPos.y, t.z + this.scratchPos.z);
  }

  getSlotWorldPose(slotIndex: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const t = this.van.chassis.translation();
    const r = this.van.chassis.rotation();
    const quat = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const local = CARGO_SLOTS_LOCAL[slotIndex % CARGO_SLOTS_LOCAL.length]!;
    const offset = new THREE.Vector3(local[0], local[1], local[2]).applyQuaternion(quat);
    return {
      pos: new THREE.Vector3(t.x + offset.x, t.y + offset.y, t.z + offset.z),
      quat,
    };
  }

  isInsideCargoVolume(worldPos: THREE.Vector3, extraRadius = 0): boolean {
    const t = this.van.chassis.translation();
    const r = this.van.chassis.rotation();
    const invQuat = new THREE.Quaternion(r.x, r.y, r.z, r.w).invert();
    const local = new THREE.Vector3(
      worldPos.x - t.x,
      worldPos.y - t.y,
      worldPos.z - t.z
    ).applyQuaternion(invQuat);

    return (
      Math.abs(local.x) <= 0.95 + extraRadius &&
      local.y >= 0.35 &&
      local.y <= 1.85 + extraRadius &&
      local.z >= -2.25 - extraRadius &&
      local.z <= 0.65 + extraRadius
    );
  }
}
