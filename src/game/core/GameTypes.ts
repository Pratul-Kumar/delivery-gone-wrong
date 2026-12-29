import type { UpgradeLevels } from '../../data/upgrades';
import type { AudioSettings } from '../audio/SoundManager';
import type { ActiveMissionHud } from '../missions/MissionManager';
import type { DeliveryResult } from '../missions/ScoringEngine';

export type ControlMode = 'walking' | 'driving';

export type QualityPreset = 'low' | 'medium' | 'high';

export type GameScreen = 'menu' | 'playing' | 'paused' | 'results';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PerfMetrics {
  fps: number;
  frameMs: number;
  physicsMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  jsHeapMB: number | null;
}

export interface CarriedPackageHud {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: ControlMode;
  district: string;
  playerPos: Vec3;
  speedKmh: number;
  isGrounded: boolean;
  isSprinting: boolean;
  vanOverturned: boolean;
  carriedPackage: CarriedPackageHud | null;
  throwCharge01: number;
  cargoCount: number;
  mission: ActiveMissionHud | null;
  missionNotice: string | null;
  npcReaction: string | null;
  comedyBanner: string | null;
  boostMeter?: number;
  isBoosting?: boolean;
  isDrifting?: boolean;
  combo?: number;
  activeMemeStopBanner?: string | null;
  lastResult: DeliveryResult | null;
  unlockedMissionIds: string[];
  completedMissionIds: string[];
  upgrades: UpgradeLevels;
  money: number;
  experience: number;
  reputation: number;
  hasSavedGame: boolean;
  tutorialSeen: boolean;
  audio: AudioSettings;
  interactionPrompt: string | null;
  quality: QualityPreset;
  perfVisible: boolean;
  showTouchControls: boolean;
  touchMode?: 'auto' | 'on' | 'off';
  tiltSteerEnabled?: boolean;
  vanPos?: [number, number];
  vanYaw?: number;
  perf: PerfMetrics;
}

export interface InputState {
  moveX: number;
  moveY: number;
  lookDeltaX: number;
  lookDeltaY: number;
  sprint: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  dropPressed: boolean;
  dropHeld: boolean;
  handbrake: boolean;
  hornHeld: boolean;
  recoverPressed: boolean;
}
