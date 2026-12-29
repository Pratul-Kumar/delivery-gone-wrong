import type { DeliveryResult } from './ScoringEngine';

export interface ActiveMissionHud {
  missionId: string;
  title: string;
  stage: 'idle' | 'to_pickup' | 'to_destination';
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

export class MissionManager {
  getActiveMission(): null {
    return null;
  }

  getLastResult(): DeliveryResult | null {
    return null;
  }
}
