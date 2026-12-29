import * as THREE from 'three';
import type { VanVehicle } from '../vehicle/VanVehicle';

export class CargoBay {
  private readonly van: VanVehicle;
  private strapStrength = 1.0;

  constructor(van: VanVehicle) {
    this.van = van;
  }

  setStrapStrength(strength: number): void {
    this.strapStrength = Math.max(0.4, strength);
  }

  getStrapStrength(): number {
    return this.strapStrength;
  }

  isNearRearTailgate(playerPos: THREE.Vector3): boolean {
    const vp = this.van.getPosition();
    const yaw = this.van.getHeadingYaw();
    const tailX = vp.x - Math.sin(yaw) * 2.75;
    const tailZ = vp.z - Math.cos(yaw) * 2.75;
    const dx = playerPos.x - tailX;
    const dz = playerPos.z - tailZ;
    return dx * dx + dz * dz <= 3.1 * 3.1;
  }

  isNearCabDoor(playerPos: THREE.Vector3): boolean {
    const vp = this.van.getPosition();
    const dx = playerPos.x - vp.x;
    const dz = playerPos.z - vp.z;
    return dx * dx + dz * dz <= 3.8 * 3.8;
  }
}
