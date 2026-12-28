import * as THREE from 'three';
import { getMissionById, MISSIONS, type MissionDef } from '../../data/missions';
import { CUSTOMER_DESTINATIONS, PICKUP_POINTS, type ZoneSpot } from '../../data/townLayout';
import type { PackageEntity, PackageManager } from '../packages/PackageManager';
import type { WorldMarkers } from '../world/WorldMarkers';
import { evaluateDelivery, type DeliveryResult } from './ScoringEngine';

export type MissionStage = 'idle' | 'to_pickup' | 'to_destination';

export interface ActiveMissionHud {
  missionId: string;
  title: string;
  stage: MissionStage;
  objectiveText: string;
  targetLabel: string;
  distanceMeters: number;
  timeRemainingSec: number;
  timeLimitSec: number;
  packageConditionPct: number;
  redirected: boolean;
}

export class MissionManager {
  private readonly packages: PackageManager;
  private readonly markers: WorldMarkers;

  private activeMission: MissionDef | null = null;
  private stage: MissionStage = 'idle';
  private activePackageId: string | null = null;
  private currentDestId: string | null = null;
  private redirected = false;
  private elapsedSec = 0;
  private noticeBanner: string | null = null;
  private noticeTimer = 0;

  private onCompleteCb?: (result: DeliveryResult) => void;

  constructor(packages: PackageManager, markers: WorldMarkers) {
    this.packages = packages;
    this.markers = markers;
  }

  onResult(cb: (result: DeliveryResult) => void): void {
    this.onCompleteCb = cb;
  }

  getActiveMission(): MissionDef | null {
    return this.activeMission;
  }

  getStage(): MissionStage {
    return this.stage;
  }

  getActivePackage(): PackageEntity | undefined {
    return this.activePackageId ? this.packages.getPackage(this.activePackageId) : undefined;
  }

  getNoticeBanner(): string | null {
    return this.noticeTimer > 0 ? this.noticeBanner : null;
  }

  showNotice(text: string, duration = 4.0): void {
    this.noticeBanner = text;
    this.noticeTimer = duration;
  }

  startMission(missionId: string, scannerOwned = false): boolean {
    const def = getMissionById(missionId) ?? MISSIONS[0];
    if (!def) return false;

    this.packages.clearAll();
    this.activeMission = def;
    this.stage = 'to_pickup';
    this.elapsedSec = 0;
    this.redirected = false;

    const pickup = PICKUP_POINTS.find((p) => p.id === def.pickupId) ?? PICKUP_POINTS[0]!;
    const initialDestId =
      scannerOwned && def.redirectDestinationId
        ? def.redirectDestinationId
        : def.destinationId;

    this.currentDestId = initialDestId;
    if (scannerOwned && def.redirectDestinationId) {
      this.redirected = true;
      this.showNotice('Delivery Scanner spotted an updated address!', 4.5);
    } else {
      this.showNotice(`Mission Accepted: ${def.title}`, 3.5);
    }

    const pkg = this.packages.spawnPackage(
      def.packageType,
      { x: pickup.x, y: pickup.y, z: pickup.z },
      initialDestId,
      `mission-${def.id}`
    );
    this.activePackageId = pkg.id;

    this.markers.setTarget(pickup, '#F5B942');
    return true;
  }

  abandonMission(): void {
    if (!this.activeMission) return;
    const pkg = this.getActivePackage();
    const result = evaluateDelivery({
      mission: this.activeMission,
      completed: false,
      failureReason: 'abandoned',
      timeTakenSec: this.elapsedSec,
      hpRemaining: pkg?.hp ?? 0,
      maxHp: pkg?.maxHp ?? 100,
      majorImpacts: pkg?.majorImpacts ?? 0,
    });
    this.resetActive();
    this.onCompleteCb?.(result);
  }

  getCurrentTargetSpot(): ZoneSpot | null {
    if (!this.activeMission) return null;
    if (this.stage === 'to_pickup') {
      return PICKUP_POINTS.find((p) => p.id === this.activeMission!.pickupId) ?? null;
    }
    if (this.stage === 'to_destination' && this.currentDestId) {
      return CUSTOMER_DESTINATIONS.find((d) => d.id === this.currentDestId) ?? null;
    }
    return null;
  }

  isPlayerInDeliveryZone(playerPos: THREE.Vector3): boolean {
    if (this.stage !== 'to_destination') return false;
    const dest = this.getCurrentTargetSpot();
    if (!dest) return false;
    return Math.hypot(playerPos.x - dest.x, playerPos.z - dest.z) <= 3.6;
  }

  tryDeliverCarried(playerPos: THREE.Vector3): boolean {
    if (this.stage !== 'to_destination' || !this.activeMission) return false;
    const carried = this.packages.getCarriedPackage();
    if (!carried || carried.id !== this.activePackageId) {
      if (this.isPlayerInDeliveryZone(playerPos)) {
        this.showNotice('Bring the mission package to deliver!', 2.5);
      }
      return false;
    }
    if (!this.isPlayerInDeliveryZone(playerPos)) return false;

    return this.handleArrivalAtDestination(carried);
  }

  step(dt: number, playerPos: THREE.Vector3): void {
    if (this.noticeTimer > 0) {
      this.noticeTimer = Math.max(0, this.noticeTimer - dt);
    }

    if (!this.activeMission) return;
    this.elapsedSec += dt;

    const pkg = this.getActivePackage();
    if (!pkg) return;

    // Check failure: package destroyed
    if (pkg.hp <= 0) {
      const result = evaluateDelivery({
        mission: this.activeMission,
        completed: false,
        failureReason: 'destroyed',
        timeTakenSec: this.elapsedSec,
        hpRemaining: 0,
        maxHp: pkg.maxHp,
        majorImpacts: pkg.majorImpacts,
      });
      this.resetActive();
      this.onCompleteCb?.(result);
      return;
    }

    // Check failure: timeout
    if (this.elapsedSec >= this.activeMission.timeLimitSec) {
      const result = evaluateDelivery({
        mission: this.activeMission,
        completed: false,
        failureReason: 'timeout',
        timeTakenSec: this.activeMission.timeLimitSec,
        hpRemaining: pkg.hp,
        maxHp: pkg.maxHp,
        majorImpacts: pkg.majorImpacts,
      });
      this.resetActive();
      this.onCompleteCb?.(result);
      return;
    }

    // Transition from pickup to destination once package is picked up or loaded
    if (this.stage === 'to_pickup') {
      if (pkg.state === 'carried' || pkg.state === 'loaded') {
        this.stage = 'to_destination';
        const dest = this.getCurrentTargetSpot();
        if (dest) {
          this.markers.setTarget(dest, '#50C878');
          this.showNotice(`Head to ${dest.label}!`, 3.5);
        }
      }
    } else if (this.stage === 'to_destination') {
      // Allow delivering by tossing/dropping package directly into destination mat!
      const dest = this.getCurrentTargetSpot();
      if (dest && pkg.state === 'world') {
        const t = pkg.rigidBody.translation();
        const dist = Math.hypot(t.x - dest.x, t.z - dest.z);
        const speed = Math.hypot(pkg.rigidBody.linvel().x, pkg.rigidBody.linvel().z);
        if (dist <= 2.6 && Math.abs(t.y - dest.y) <= 2.0 && speed < 3.0) {
          this.handleArrivalAtDestination(pkg);
          return;
        }
      }
      // Also trigger Wrong Address redirect when player walks onto decoy porch with the box
      if (
        this.activeMission.redirectDestinationId &&
        !this.redirected &&
        this.isPlayerInDeliveryZone(playerPos) &&
        this.packages.getCarriedPackage()?.id === pkg.id
      ) {
        this.handleArrivalAtDestination(pkg);
      }
    }
  }

  private handleArrivalAtDestination(pkg: PackageEntity): boolean {
    if (!this.activeMission) return false;

    // Handle Wrong Address redirect!
    if (this.activeMission.redirectDestinationId && !this.redirected) {
      this.redirected = true;
      this.currentDestId = this.activeMission.redirectDestinationId;
      pkg.destinationId = this.currentDestId;
      const newDest = this.getCurrentTargetSpot();
      if (newDest) {
        this.markers.setTarget(newDest, '#50C878');
        this.showNotice(
          `Wrong Address! Note says: "Moved to ${newDest.label}!"`,
          5.0
        );
      }
      return false;
    }

    const result = evaluateDelivery({
      mission: this.activeMission,
      completed: true,
      timeTakenSec: this.elapsedSec,
      hpRemaining: pkg.hp,
      maxHp: pkg.maxHp,
      majorImpacts: pkg.majorImpacts,
    });
    this.packages.markDelivered(pkg.id);
    this.resetActive();
    this.onCompleteCb?.(result);
    return true;
  }

  private resetActive(): void {
    this.activeMission = null;
    this.stage = 'idle';
    this.activePackageId = null;
    this.currentDestId = null;
    this.markers.setTarget(null);
  }

  getHudState(focusPos: THREE.Vector3): ActiveMissionHud | null {
    if (!this.activeMission) return null;
    const target = this.getCurrentTargetSpot();
    const pkg = this.getActivePackage();
    const dist = target
      ? Math.round(Math.hypot(focusPos.x - target.x, focusPos.z - target.z))
      : 0;

    let objectiveText = '';
    if (this.stage === 'to_pickup') {
      objectiveText = `Collect ${pkg?.spec.name ?? 'package'} at ${target?.label ?? 'pickup'}`;
    } else if (pkg?.state === 'carried') {
      objectiveText = `Deliver to ${target?.label ?? 'customer'} (or load in van)`;
    } else if (pkg?.state === 'loaded') {
      objectiveText = `Drive to ${target?.label ?? 'customer'}, unload & deliver`;
    } else {
      objectiveText = `Grab your dropped package and bring it to ${target?.label ?? 'customer'}`;
    }

    return {
      missionId: this.activeMission.id,
      title: `M${this.activeMission.number}: ${this.activeMission.title}`,
      stage: this.stage,
      objectiveText,
      targetLabel: target?.label ?? '',
      distanceMeters: dist,
      timeRemainingSec: Math.max(0, Math.ceil(this.activeMission.timeLimitSec - this.elapsedSec)),
      timeLimitSec: this.activeMission.timeLimitSec,
      packageConditionPct: pkg ? Math.round((pkg.hp / pkg.maxHp) * 100) : 100,
      redirected: this.redirected,
    };
  }
}
