import { getMissionById, type MissionDef } from '../../data/missions';
import { getRaceCourseForMission, type RaceCheckpointSpec, type RaceCourseSpec } from '../../data/raceCourses';
import { CUSTOMER_DESTINATIONS, PICKUP_POINTS } from '../../data/townLayout';
import { evaluateDelivery, type DeliveryResult } from './ScoringEngine';

export type SpotPoint = (typeof PICKUP_POINTS)[number];
export type MissionStage = 'idle' | 'to_pickup' | 'to_destination';

export interface ActiveMissionHud {
  missionId: string;
  title: string;
  stage: MissionStage;
  objectiveText: string;
  targetName: string;
  targetPosition: [number, number, number];
  timeRemainingSec: number;
  elapsedSec: number;
  parTimeSec: number;
  packageHp: number;
  packageMaxHp: number;
  packageConditionPct: number;
  distanceMeters: number;
  packageLabel: string;
  redirected: boolean;
  checkpointIndex: number;
  totalCheckpoints: number;
  lastSplitDeltaText: string | null;
  finalStretch: boolean;
  bonusGatesHit: number;
  sectorSplitsSec: number[];
}

export interface MissionStepEvents {
  checkpointReached?: RaceCheckpointSpec;
  bonusGateReached?: RaceCheckpointSpec;
  redirectedTo?: SpotPoint;
  finalStretchEntered?: boolean;
  timedOut?: DeliveryResult;
}

export class MissionManager {
  private activeMission: MissionDef | null = null;
  private activeCourse: RaceCourseSpec | null = null;
  private stage: MissionStage = 'idle';
  private elapsedSec = 0;
  private timeRemainingSec = 0;
  private checkpointIndex = 0;
  private hitBonusGateIds = new Set<string>();
  private detourPending = false;
  private redirected = false;
  private majorImpacts = 0;
  private finalStretchTriggered = false;
  private lastSplitDeltaText: string | null = null;
  private splitBannerTimer = 0;
  private sectorSplitsSec: number[] = [];
  private activePackageId: string | null = null;
  private bestCombo = 1;
  onResult?: (res: DeliveryResult) => void;

  setOnResult(cb: (res: DeliveryResult) => void): void {
    this.onResult = cb;
  }

  getActiveMission(): MissionDef | null {
    return this.activeMission;
  }

  getActivePackageId(): string | null {
    return this.activePackageId;
  }

  setActivePackageId(id: string | null): void {
    this.activePackageId = id;
  }

  isDetourPending(): boolean {
    return this.detourPending;
  }

  recordMajorImpact(): void {
    this.majorImpacts += 1;
  }

  updateBestCombo(combo: number): void {
    if (combo > this.bestCombo) this.bestCombo = combo;
  }

  addBonusTime(seconds: number, label = 'Bonus Gate'): void {
    if (!this.activeMission) return;
    this.timeRemainingSec += seconds;
    this.lastSplitDeltaText = `+${seconds}s ${label}!`;
    this.splitBannerTimer = 2.4;
  }

  startMission(missionId: string): {
    mission: MissionDef;
    pickup: SpotPoint;
    destination: SpotPoint;
    course: RaceCourseSpec;
  } | null {
    const mission = getMissionById(missionId);
    if (!mission) return null;
    const pickup = PICKUP_POINTS.find((p) => p.id === mission.pickupId) ?? PICKUP_POINTS[0]!;
    const destination =
      CUSTOMER_DESTINATIONS.find((d) => d.id === mission.destinationId) ?? CUSTOMER_DESTINATIONS[0]!;
    const course = getRaceCourseForMission(mission.id);

    this.activeMission = mission;
    this.activeCourse = course;
    this.stage = 'to_destination';
    this.elapsedSec = 0;
    this.timeRemainingSec = mission.timeLimitSec;
    this.checkpointIndex = 0;
    this.hitBonusGateIds.clear();
    this.detourPending = false;
    this.redirected = false;
    this.majorImpacts = 0;
    this.finalStretchTriggered = false;
    this.lastSplitDeltaText = null;
    this.splitBannerTimer = 0;
    this.sectorSplitsSec = [];
    this.activePackageId = null;
    this.bestCombo = 1;

    return { mission, pickup, destination, course };
  }

  abandonMission(hpRemaining = 0, maxHp = 100): DeliveryResult | null {
    if (!this.activeMission) return null;
    const result = evaluateDelivery({
      mission: this.activeMission,
      completed: false,
      failureReason: 'abandoned',
      timeTakenSec: Math.round(this.elapsedSec * 10) / 10,
      hpRemaining,
      maxHp,
      majorImpacts: this.majorImpacts,
      bestCombo: this.bestCombo,
      sectorSplitsSec: [...this.sectorSplitsSec],
    });
    this.clear();
    return result;
  }

  failByDestroyed(maxHp = 100): DeliveryResult | null {
    if (!this.activeMission) return null;
    const result = evaluateDelivery({
      mission: this.activeMission,
      completed: false,
      failureReason: 'destroyed',
      timeTakenSec: Math.round(this.elapsedSec * 10) / 10,
      hpRemaining: 0,
      maxHp,
      majorImpacts: this.majorImpacts,
      bestCombo: this.bestCombo,
      sectorSplitsSec: [...this.sectorSplitsSec],
    });
    this.clear();
    return result;
  }

  step(
    dt: number,
    vanPos: [number, number, number],
    packageHp: number,
    packageMaxHp: number
  ): MissionStepEvents {
    const events: MissionStepEvents = {};
    if (!this.activeMission || !this.activeCourse) return events;

    this.elapsedSec += dt;
    this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
    if (this.splitBannerTimer > 0) {
      this.splitBannerTimer = Math.max(0, this.splitBannerTimer - dt);
      if (this.splitBannerTimer === 0) this.lastSplitDeltaText = null;
    }

    if (this.timeRemainingSec <= 0) {
      events.timedOut = evaluateDelivery({
        mission: this.activeMission,
        completed: false,
        failureReason: 'timeout',
        timeTakenSec: Math.round(this.elapsedSec * 10) / 10,
        hpRemaining: packageHp,
        maxHp: packageMaxHp,
        majorImpacts: this.majorImpacts,
        bestCombo: this.bestCombo,
        sectorSplitsSec: [...this.sectorSplitsSec],
      });
      this.clear();
      return events;
    }

    if (
      !this.finalStretchTriggered &&
      (this.timeRemainingSec <= this.activeCourse.finalStretchRemainingSec ||
        this.checkpointIndex >= this.activeCourse.checkpoints.length)
    ) {
      this.finalStretchTriggered = true;
      events.finalStretchEntered = true;
    }

    for (const bg of this.activeCourse.bonusGates) {
      if (this.hitBonusGateIds.has(bg.id)) continue;
      const dx = vanPos[0] - bg.position[0];
      const dz = vanPos[2] - bg.position[2];
      if (dx * dx + dz * dz <= bg.radius * bg.radius) {
        this.hitBonusGateIds.add(bg.id);
        const bonus = bg.bonusTimeSec ?? 4;
        this.addBonusTime(bonus, bg.label);
        events.bonusGateReached = bg;
      }
    }

    const activeCp = this.getCurrentCheckpointSpec();
    if (activeCp) {
      const dx = vanPos[0] - activeCp.position[0];
      const dz = vanPos[2] - activeCp.position[2];
      if (dx * dx + dz * dz <= activeCp.radius * activeCp.radius) {
        events.checkpointReached = activeCp;
        if (activeCp.isSectorSplit) {
          this.sectorSplitsSec.push(Math.round(this.elapsedSec * 10) / 10);
          this.lastSplitDeltaText = `SECTOR ${this.sectorSplitsSec.length}: ${this.elapsedSec.toFixed(1)}s`;
          this.splitBannerTimer = 2.6;
        } else {
          this.lastSplitDeltaText = `CP CLEAR: ${activeCp.label}`;
          this.splitBannerTimer = 2.0;
        }

        if (this.detourPending) {
          this.detourPending = false;
          if (activeCp.bonusTimeSec) this.timeRemainingSec += activeCp.bonusTimeSec;
        } else {
          const prevIdx = this.checkpointIndex;
          this.checkpointIndex++;
          if (
            !this.redirected &&
            this.activeCourse.detourAtCheckpointIndex === prevIdx &&
            (this.activeCourse.detourCheckpoint || this.activeMission.redirectDestinationId)
          ) {
            this.redirected = true;
            if (this.activeCourse.detourCheckpoint) this.detourPending = true;
            const redir = this.activeMission.redirectDestinationId
              ? CUSTOMER_DESTINATIONS.find((d) => d.id === this.activeMission?.redirectDestinationId)
              : undefined;
            if (redir) events.redirectedTo = redir;
            this.lastSplitDeltaText = 'WRONG ADDRESS! REROUTING!';
            this.splitBannerTimer = 3.2;
          }
        }
      }
    }

    return events;
  }

  getCurrentCheckpointSpec(): RaceCheckpointSpec | null {
    if (!this.activeCourse) return null;
    if (this.detourPending && this.activeCourse.detourCheckpoint) {
      return this.activeCourse.detourCheckpoint;
    }
    return this.activeCourse.checkpoints[this.checkpointIndex] ?? null;
  }

  getNextBonusGate(): RaceCheckpointSpec | null {
    if (!this.activeCourse) return null;
    return this.activeCourse.bonusGates.find((bg) => !this.hitBonusGateIds.has(bg.id)) ?? null;
  }

  getCurrentDestination(): SpotPoint | null {
    if (!this.activeMission) return null;
    const destId =
      this.redirected && this.activeMission.redirectDestinationId
        ? this.activeMission.redirectDestinationId
        : this.activeMission.destinationId;
    return CUSTOMER_DESTINATIONS.find((d) => d.id === destId) ?? null;
  }

  isReadyForFinishGate(): boolean {
    if (!this.activeCourse) return false;
    return !this.detourPending && this.checkpointIndex >= this.activeCourse.checkpoints.length;
  }

  handleArrivalAtDestination(
    _isPackageAtDestination: boolean,
    hpRemaining: number,
    maxHp: number
  ): { result?: DeliveryResult; redirectedTo?: SpotPoint } {
    if (!this.activeMission) return {};
    if (this.activeMission.redirectDestinationId && !this.redirected) {
      this.redirected = true;
      const redir = CUSTOMER_DESTINATIONS.find(
        (d) => d.id === this.activeMission?.redirectDestinationId
      );
      if (redir) return { redirectedTo: redir };
    }

    const result = evaluateDelivery({
      mission: this.activeMission,
      completed: true,
      timeTakenSec: Math.round(this.elapsedSec * 10) / 10,
      hpRemaining,
      maxHp,
      majorImpacts: this.majorImpacts,
      bestCombo: this.bestCombo,
      sectorSplitsSec: [...this.sectorSplitsSec],
    });
    this.clear();
    return { result };
  }

  getHud(
    packageHp = 100,
    packageMaxHp = 100,
    packageLabel = 'Cargo',
    vanPos?: [number, number, number]
  ): ActiveMissionHud | null {
    if (!this.activeMission || !this.activeCourse) return null;
    const cp = this.getCurrentCheckpointSpec();
    const dest = this.getCurrentDestination();
    const targetName = cp ? cp.label : dest?.label ?? 'Finish Gate';
    const targetPosition: [number, number, number] = cp
      ? cp.position
      : dest
        ? [dest.x, dest.y, dest.z]
        : [0, 0, 0];

    const totalCheckpoints = this.activeCourse.checkpoints.length;
    const objectiveText = cp
      ? `Gate ${Math.min(this.checkpointIndex + 1, totalCheckpoints)}/${totalCheckpoints}: ${cp.label}`
      : `FINISH LINE: ${dest?.label ?? 'Drop-off'}`;

    const packageConditionPct =
      packageMaxHp > 0 ? Math.max(0, Math.min(100, Math.round((packageHp / packageMaxHp) * 100))) : 0;
    const distanceMeters = vanPos
      ? Math.round(Math.hypot(vanPos[0] - targetPosition[0], vanPos[2] - targetPosition[2]))
      : 0;

    return {
      missionId: this.activeMission.id,
      title: this.activeMission.title,
      stage: this.stage,
      objectiveText,
      targetName,
      targetPosition,
      timeRemainingSec: this.timeRemainingSec,
      elapsedSec: this.elapsedSec,
      parTimeSec: Math.round(this.activeMission.timeLimitSec * 0.72),
      packageHp,
      packageMaxHp,
      packageConditionPct,
      distanceMeters,
      packageLabel,
      redirected: this.redirected,
      checkpointIndex: this.checkpointIndex,
      totalCheckpoints,
      lastSplitDeltaText: this.lastSplitDeltaText,
      finalStretch: this.finalStretchTriggered,
      bonusGatesHit: this.hitBonusGateIds.size,
      sectorSplitsSec: [...this.sectorSplitsSec],
    };
  }

  getHudState(
    packageHp = 100,
    packageMaxHp = 100,
    packageLabel = 'Cargo',
    vanPos?: [number, number, number]
  ): ActiveMissionHud | null {
    return this.getHud(packageHp, packageMaxHp, packageLabel, vanPos);
  }

  getNoticeBanner(): string | null {
    return this.lastSplitDeltaText;
  }

  getCurrentTargetSpot(): { pos: [number, number, number]; label: string } | null {
    const cp = this.getCurrentCheckpointSpec();
    if (cp) return { pos: cp.position, label: cp.label };
    const dest = this.getCurrentDestination();
    if (dest) return { pos: [dest.x, dest.y, dest.z], label: dest.label };
    return null;
  }

  isPlayerInDeliveryZone(pos: { x: number; y: number; z: number }): boolean {
    const dest = this.getCurrentDestination();
    if (!dest) return false;
    const dx = pos.x - dest.x;
    const dz = pos.z - dest.z;
    return dx * dx + dz * dz <= 14 * 14;
  }

  tryDeliverCarried(
    pkg?: { hp: number; maxHp: number } | { x: number; y: number; z: number } | null
  ): boolean {
    if (!this.activeMission) return false;
    const hp = pkg && 'hp' in pkg ? pkg.hp : 100;
    const maxHp = pkg && 'maxHp' in pkg ? pkg.maxHp : 100;
    const res = this.handleArrivalAtDestination(true, hp, maxHp);
    if (res.result) {
      this.onResult?.(res.result);
      return true;
    }
    return false;
  }

  clear(): void {
    this.activeMission = null;
    this.activeCourse = null;
    this.stage = 'idle';
    this.elapsedSec = 0;
    this.timeRemainingSec = 0;
    this.checkpointIndex = 0;
    this.hitBonusGateIds.clear();
    this.detourPending = false;
    this.redirected = false;
    this.majorImpacts = 0;
    this.finalStretchTriggered = false;
    this.lastSplitDeltaText = null;
    this.splitBannerTimer = 0;
    this.sectorSplitsSec = [];
    this.activePackageId = null;
    this.bestCombo = 1;
  }
}
