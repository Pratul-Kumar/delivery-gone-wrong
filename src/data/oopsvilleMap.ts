// ============================================================================
// Oopsville Unified Map File (3x+ Sculpted Terrain, Curved Road Splines,
// Districts, Detailed Buildings, Traffic Signals, Obstacles, Race Courses m1-m12,
// Meme Stops & Subpath-Safe Audio Slot Manifests)
// ============================================================================

export type DistrictId =
  | 'hq'
  | 'residential'
  | 'shopping'
  | 'park'
  | 'garage'
  | 'construction'
  | 'hillside'
  | 'parking'
  | 'docks'
  | 'mountains'
  | 'streets';

export interface RoadSegment {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  hasCenterLine: boolean;
  axis: 'x' | 'z';
}

export interface RoadSplinePoint {
  x: number;
  y: number;
  z: number;
  width: number;
  bankAngle?: number;
  hasGuardrail?: boolean;
}

export interface RoadSplineSpec {
  id: string;
  label: string;
  closed: boolean;
  hasCenterLine: boolean;
  curbHeight: number;
  points: RoadSplinePoint[];
}

export interface BuildingSpec {
  id: string;
  label: string;
  district: DistrictId;
  x: number;
  y?: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  wallColor: string;
  roofColor: string;
  roofStyle: 'flat' | 'gable' | 'hipped';
  doorSide: 'north' | 'south' | 'east' | 'west';
  awningColor?: string;
  houseNumber?: string;
  signText?: string;
  hasPorch?: boolean;
  hasGarageWing?: boolean;
  hasBalcony?: boolean;
  hasChimney?: boolean;
}

export interface ZoneSpot {
  id: string;
  label: string;
  district: DistrictId;
  x: number;
  y: number;
  z: number;
}

export interface DistrictBounds {
  id: DistrictId;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TrafficSignalSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  cycleSec: number;
  phaseOffsetSec: number;
  hasCrosswalk: boolean;
}

export type ObstacleKind =
  | 'cone_chicane'
  | 'jersey_barrier'
  | 'speed_bump'
  | 'jump_ramp'
  | 'puddle_slick'
  | 'parked_blocker'
  | 'moving_traffic';

export interface ObstacleLayoutSpec {
  id: string;
  kind: ObstacleKind;
  position: [number, number, number];
  rotationY: number;
  width: number;
  length: number;
  height: number;
  damageOnHit: number;
  speedPenalty: number;
  nearMissRadius: number;
  boostReward: number;
  patrolDistance?: number;
  patrolSpeed?: number;
}

// 3x+ expanded Oopsville envelope (town core + valley + coastal docks + mountain rim)
export const TOWN_BOUNDS = {
  minX: -780,
  maxX: 780,
  minZ: -750,
  maxZ: 740,
} as const;

// Spawned directly on the main circuit straight facing Gate 1
export const PLAYER_SPAWN = { x: -66, y: 0.4, z: 60 };
export const VAN_SPAWN = { x: -56, y: 0.4, z: 60 };

export const DISTRICTS: DistrictBounds[] = [
  { id: 'mountains', name: 'Oopsville Mountain Ridge', minX: -760, maxX: -480, minZ: -720, maxZ: -60 },
  { id: 'hillside', name: 'Hillside Road & Villas', minX: -520, maxX: -280, minZ: -620, maxZ: -40 },
  { id: 'hq', name: 'Oops Express HQ', minX: -190, maxX: -24, minZ: 24, maxZ: 250 },
  { id: 'park', name: 'Oopsville Central Park', minX: -340, maxX: -195, minZ: 24, maxZ: 250 },
  { id: 'residential', name: 'Residential Neighbourhood', minX: -330, maxX: 165, minZ: -290, maxZ: -24 },
  { id: 'construction', name: 'Construction & Quarry Zone', minX: 170, maxX: 360, minZ: -290, maxZ: -24 },
  { id: 'shopping', name: 'Shopping Boulevard', minX: 24, maxX: 340, minZ: 24, maxZ: 145 },
  { id: 'parking', name: 'Central Plaza Parking', minX: 24, maxX: 165, minZ: 150, maxZ: 260 },
  { id: 'garage', name: 'Wrench & Duct Tape Garage', minX: 170, maxX: 340, minZ: 150, maxZ: 260 },
  { id: 'docks', name: 'Oopsville Harbor & Docks', minX: 260, maxX: 680, minZ: 280, maxZ: 660 },
];

// Deterministic sculpted heightfield shared by terrain mesh, roads, buildings & physics
export function sampleTerrainHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x * 0.85, z * 0.85);
  if (distFromCenter < 260) {
    return 0;
  }

  // Southeast harbor shoreline drop-off
  if (x > 250 && z > 270) {
    const seaBlend = Math.min(1, Math.max(0, (x - 460) / 260 + (z - 460) / 260));
    return -seaBlend * 3.5;
  }

  // Northwest hillside terraces & mountain ridge
  let elevation = 0;
  if (x < -250 && z < -40) {
    const westFactor = Math.min(1, Math.max(0, (-x - 250) / 480));
    const northFactor = Math.min(1, Math.max(0, (-z - 40) / 620));
    const ridge = Math.pow(westFactor * 0.7 + northFactor * 0.5, 1.35) * 44;
    const undulation = Math.sin(x * 0.018) * Math.cos(z * 0.018) * 3.2;
    elevation += ridge + undulation;
  }

  // Outer mountain rim framing the horizon on all sides
  const edgeX = Math.max(0, Math.abs(x) - 520) / 260;
  const edgeZ = Math.max(0, Math.abs(z) - 500) / 250;
  const rim = Math.max(edgeX, edgeZ);
  if (rim > 0) {
    const peakNoise =
      Math.sin(x * 0.025 + 1.1) * 6.5 +
      Math.cos(z * 0.022 - 0.7) * 6.5 +
      Math.sin((x + z) * 0.015) * 5.0;
    elevation += Math.pow(rim, 1.45) * 58 + Math.max(0, peakNoise) * rim;
  }

  return Number(elevation.toFixed(3));
}

// Primary spline-based curved road network
export const ROAD_SPLINES: RoadSplineSpec[] = [
  {
    id: 'grand-oops-circuit',
    label: 'Grand Oopsville Outer Ring',
    closed: true,
    hasCenterLine: true,
    curbHeight: 0.18,
    points: [
      { x: -60, y: 0, z: 60, width: 18 },
      { x: 90, y: 0, z: 54, width: 18 },
      { x: 240, y: 0, z: 68, width: 18, bankAngle: 0.03 },
      { x: 380, y: 0, z: 190, width: 18, bankAngle: 0.05 },
      { x: 470, y: 0, z: 390, width: 18, hasGuardrail: true },
      { x: 340, y: 0, z: 530, width: 18, bankAngle: 0.05, hasGuardrail: true },
      { x: 110, y: 0, z: 480, width: 18 },
      { x: -120, y: 0, z: 410, width: 18 },
      { x: -290, y: 0, z: 260, width: 18, bankAngle: 0.04 },
      { x: -320, y: 0, z: 40, width: 18 },
      { x: -260, y: 0, z: -160, width: 18 },
      { x: -110, y: 0, z: -260, width: 18, bankAngle: 0.04 },
      { x: 120, y: 0, z: -270, width: 18 },
      { x: 330, y: 0, z: -210, width: 18, bankAngle: 0.05 },
      { x: 460, y: 0, z: -60, width: 18, bankAngle: 0.04 },
      { x: 360, y: 0, z: 35, width: 18 },
    ],
  },
  {
    id: 'hillside-switchbacks',
    label: 'Hillside Mountain Switchbacks',
    closed: false,
    hasCenterLine: true,
    curbHeight: 0.2,
    points: [
      { x: -260, y: 0, z: -160, width: 15, hasGuardrail: true },
      { x: -380, y: 4.5, z: -185, width: 15, bankAngle: 0.06, hasGuardrail: true },
      { x: -495, y: 10.2, z: -265, width: 15, bankAngle: 0.08, hasGuardrail: true },
      { x: -395, y: 15.8, z: -365, width: 15, bankAngle: 0.08, hasGuardrail: true },
      { x: -545, y: 21.5, z: -465, width: 15, bankAngle: 0.08, hasGuardrail: true },
      { x: -440, y: 26.0, z: -575, width: 15, bankAngle: 0.06, hasGuardrail: true },
      { x: -280, y: 18.0, z: -540, width: 15, bankAngle: 0.05, hasGuardrail: true },
      { x: -165, y: 7.5, z: -410, width: 15, hasGuardrail: true },
      { x: -110, y: 0, z: -260, width: 15 },
    ],
  },
  {
    id: 'central-boulevard-s',
    label: 'Central S-Curve Boulevard',
    closed: false,
    hasCenterLine: true,
    curbHeight: 0.16,
    points: [
      { x: -110, y: 0, z: -260, width: 16 },
      { x: -65, y: 0, z: -130, width: 16, bankAngle: 0.03 },
      { x: 25, y: 0, z: -15, width: 16 },
      { x: -35, y: 0, z: 120, width: 16, bankAngle: 0.03 },
      { x: 35, y: 0, z: 270, width: 16 },
      { x: 110, y: 0, z: 480, width: 16 },
    ],
  },
];

// Legacy road connectors kept in sync for backward compatibility
export const ROADS: RoadSegment[] = [
  { id: 'hq-connector', x: -60, z: 60, width: 180, length: 16, axis: 'x', hasCenterLine: true },
  { id: 'market-connector', x: 140, z: 60, width: 220, length: 16, axis: 'x', hasCenterLine: true },
  { id: 'north-crosstown', x: 10, z: -265, width: 240, length: 16, axis: 'x', hasCenterLine: true },
  { id: 'central-spine', x: 0, z: 0, width: 16, length: 520, axis: 'z', hasCenterLine: true },
];

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'oops-hq',
    label: 'Oops Express HQ',
    district: 'hq',
    x: -112,
    z: 132,
    width: 34,
    height: 11.5,
    depth: 24,
    wallColor: '#F5B942',
    roofColor: '#2E5E8C',
    roofStyle: 'flat',
    doorSide: 'north',
    awningColor: '#4E9ED8',
    signText: 'OOPS EXPRESS',
    hasGarageWing: true,
  },
  {
    id: 'house-11',
    label: 'House #11',
    district: 'residential',
    x: -235,
    z: -95,
    width: 18,
    height: 7.4,
    depth: 15,
    wallColor: '#F6E6C2',
    roofColor: '#D96B43',
    roofStyle: 'hipped',
    doorSide: 'south',
    houseNumber: '11',
    hasPorch: true,
    hasGarageWing: true,
    hasChimney: true,
  },
  {
    id: 'house-12',
    label: 'House #12',
    district: 'residential',
    x: -135,
    z: -95,
    width: 18,
    height: 7.8,
    depth: 15,
    wallColor: '#D7ECFA',
    roofColor: '#4E9ED8',
    roofStyle: 'gable',
    doorSide: 'south',
    houseNumber: '12',
    hasPorch: true,
    hasBalcony: true,
    hasChimney: true,
  },
  {
    id: 'house-13',
    label: 'House #13',
    district: 'residential',
    x: -185,
    z: -195,
    width: 20,
    height: 8.2,
    depth: 16,
    wallColor: '#F9D5DF',
    roofColor: '#9C528B',
    roofStyle: 'hipped',
    doorSide: 'north',
    houseNumber: '13',
    hasPorch: true,
    hasGarageWing: true,
    hasBalcony: true,
  },
  {
    id: 'house-14',
    label: 'House #14',
    district: 'residential',
    x: 95,
    z: -95,
    width: 18,
    height: 7.5,
    depth: 15,
    wallColor: '#DFF2C8',
    roofColor: '#568D5B',
    roofStyle: 'gable',
    doorSide: 'south',
    houseNumber: '14',
    hasPorch: true,
    hasChimney: true,
  },
  {
    id: 'house-15',
    label: 'House #15',
    district: 'residential',
    x: 95,
    z: -195,
    width: 19,
    height: 8.0,
    depth: 16,
    wallColor: '#FFE5B4',
    roofColor: '#C86442',
    roofStyle: 'hipped',
    doorSide: 'north',
    houseNumber: '15',
    hasPorch: true,
    hasGarageWing: true,
  },
  {
    id: 'house-16-hillside',
    label: 'Hillside Villa #16',
    district: 'hillside',
    x: -440,
    y: 26.0,
    z: -612,
    width: 24,
    height: 9.2,
    depth: 18,
    wallColor: '#FFF3E0',
    roofColor: '#3E7CB1',
    roofStyle: 'hipped',
    doorSide: 'south',
    houseNumber: '16',
    hasPorch: true,
    hasBalcony: true,
    hasGarageWing: true,
    hasChimney: true,
  },
  {
    id: 'shop-bakery',
    label: 'Crust & Chaos Bakery',
    district: 'shopping',
    x: 88,
    z: 96,
    width: 22,
    height: 8.4,
    depth: 16,
    wallColor: '#FCE3B4',
    roofColor: '#D67D51',
    roofStyle: 'flat',
    doorSide: 'north',
    awningColor: '#F16B59',
    signText: 'BAKERY',
    hasBalcony: true,
  },
  {
    id: 'shop-electronics',
    label: 'Sparky Electronics',
    district: 'shopping',
    x: 168,
    z: 96,
    width: 22,
    height: 9.0,
    depth: 16,
    wallColor: '#D3E5F5',
    roofColor: '#3A5A78',
    roofStyle: 'flat',
    doorSide: 'north',
    awningColor: '#4E9ED8',
    signText: 'TECH SHOP',
  },
  {
    id: 'shop-cafe',
    label: 'Bean Spill Cafe',
    district: 'shopping',
    x: 248,
    z: 96,
    width: 20,
    height: 8.0,
    depth: 16,
    wallColor: '#EADBC8',
    roofColor: '#6D4C3D',
    roofStyle: 'hipped',
    doorSide: 'north',
    awningColor: '#50C878',
    signText: 'CAFE',
    hasPorch: true,
  },
  {
    id: 'garage-shop',
    label: 'Wrench & Duct Tape Garage',
    district: 'garage',
    x: 245,
    z: 208,
    width: 30,
    height: 9.6,
    depth: 20,
    wallColor: '#43505E',
    roofColor: '#F5B942',
    roofStyle: 'flat',
    doorSide: 'west',
    awningColor: '#F5B942',
    signText: 'GARAGE',
    hasGarageWing: true,
  },
  {
    id: 'docks-warehouse',
    label: 'Oopsville Harbor Warehouse',
    district: 'docks',
    x: 410,
    z: 455,
    width: 38,
    height: 12.0,
    depth: 24,
    wallColor: '#3D5A73',
    roofColor: '#D97706',
    roofStyle: 'gable',
    doorSide: 'north',
    awningColor: '#F5B942',
    signText: 'HARBOR DOCKS',
    hasGarageWing: true,
  },
];

export const PICKUP_POINTS: ZoneSpot[] = [
  { id: 'pickup-hq', label: 'HQ Loading Dock', district: 'hq', x: -78, y: 0.15, z: 86 },
  { id: 'pickup-bakery', label: 'Bakery Counter', district: 'shopping', x: 88, y: 0.15, z: 72 },
  { id: 'pickup-tech', label: 'Tech Shop Backroom', district: 'shopping', x: 168, y: 0.15, z: 72 },
  { id: 'pickup-construction', label: 'Site Supply Drop', district: 'construction', x: 245, y: 0.15, z: -135 },
  { id: 'pickup-docks', label: 'Harbor Container Bay', district: 'docks', x: 410, y: 0.15, z: 428 },
];

export const CUSTOMER_DESTINATIONS: ZoneSpot[] = [
  { id: 'dest-house-11', label: 'House #11 Porch', district: 'residential', x: -235, y: 0.15, z: -72 },
  { id: 'dest-house-12', label: 'House #12 Porch', district: 'residential', x: -135, y: 0.15, z: -72 },
  { id: 'dest-house-13', label: 'House #13 Porch', district: 'residential', x: -185, y: 0.15, z: -218 },
  { id: 'dest-house-14', label: 'House #14 Porch', district: 'residential', x: 95, y: 0.15, z: -72 },
  { id: 'dest-house-15', label: 'House #15 Porch', district: 'residential', x: 95, y: 0.15, z: -218 },
  { id: 'dest-house-16', label: 'Hillside Villa #16', district: 'hillside', x: -440, y: 26.15, z: -582 },
  { id: 'dest-park', label: 'Park Fountain Plaza', district: 'park', x: -265, y: 0.15, z: 145 },
  { id: 'dest-cafe', label: 'Bean Spill Cafe Patio', district: 'shopping', x: 248, y: 0.15, z: 72 },
  { id: 'dest-docks', label: 'Oopsville Docks Pier', district: 'docks', x: 355, y: 0.15, z: 515 },
];

export function getDistrictNameAt(x: number, z: number): string {
  for (const d of DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
      return d.name;
    }
  }
  return 'Oopsville Valley Roads';
}

// ============================================================================
// Working Intersection Traffic Signals
// ============================================================================

export const TRAFFIC_SIGNALS: TrafficSignalSpec[] = [
  { id: 'sig-hq-plaza', x: -60, y: 0, z: 60, rotationY: 0, cycleSec: 14, phaseOffsetSec: 0, hasCrosswalk: true },
  { id: 'sig-central-north', x: -65, y: 0, z: -130, rotationY: 0.35, cycleSec: 14, phaseOffsetSec: 4, hasCrosswalk: true },
  { id: 'sig-central-mid', x: 25, y: 0, z: -15, rotationY: -0.25, cycleSec: 12, phaseOffsetSec: 7, hasCrosswalk: true },
  { id: 'sig-shopping-east', x: 240, y: 0, z: 68, rotationY: 0.2, cycleSec: 14, phaseOffsetSec: 2, hasCrosswalk: true },
  { id: 'sig-south-causeway', x: 35, y: 0, z: 270, rotationY: 0.15, cycleSec: 15, phaseOffsetSec: 9, hasCrosswalk: true },
  { id: 'sig-harbor-gate', x: 340, y: 0, z: 530, rotationY: -0.4, cycleSec: 16, phaseOffsetSec: 5, hasCrosswalk: true },
  { id: 'sig-north-ridge', x: -110, y: 0, z: -260, rotationY: 0.1, cycleSec: 14, phaseOffsetSec: 11, hasCrosswalk: true },
];

// ============================================================================
// Collision-Synced Track Obstacles, Chicanes, Ramps & Hazards
// ============================================================================

export const OBSTACLE_LAYOUTS: ObstacleLayoutSpec[] = [
  {
    id: 'obs-hq-chicane-1',
    kind: 'cone_chicane',
    position: [18, 0, 57],
    rotationY: 0.08,
    width: 5.5,
    length: 12,
    height: 1.0,
    damageOnHit: 4,
    speedPenalty: 0.85,
    nearMissRadius: 4.5,
    boostReward: 12,
  },
  {
    id: 'obs-market-barrier-1',
    kind: 'jersey_barrier',
    position: [155, 0, 62],
    rotationY: 0.12,
    width: 4.2,
    length: 1.4,
    height: 1.15,
    damageOnHit: 16,
    speedPenalty: 0.45,
    nearMissRadius: 5.0,
    boostReward: 16,
  },
  {
    id: 'obs-boulevard-bump-1',
    kind: 'speed_bump',
    position: [-2, 0, -68],
    rotationY: 0.35,
    width: 14,
    length: 1.8,
    height: 0.28,
    damageOnHit: 6,
    speedPenalty: 0.78,
    nearMissRadius: 0,
    boostReward: 0,
  },
  {
    id: 'obs-construction-ramp-1',
    kind: 'jump_ramp',
    position: [315, 0, -215],
    rotationY: 0.48,
    width: 7.5,
    length: 11.0,
    height: 1.9,
    damageOnHit: 0,
    speedPenalty: 1.08,
    nearMissRadius: 6.0,
    boostReward: 22,
  },
  {
    id: 'obs-docks-slick-1',
    kind: 'puddle_slick',
    position: [435, 0, 340],
    rotationY: 0.25,
    width: 7.0,
    length: 9.0,
    height: 0.05,
    damageOnHit: 3,
    speedPenalty: 0.75,
    nearMissRadius: 5.2,
    boostReward: 14,
  },
  {
    id: 'obs-harbor-traffic-1',
    kind: 'moving_traffic',
    position: [220, 0, 505],
    rotationY: -0.22,
    width: 2.6,
    length: 5.4,
    height: 2.1,
    damageOnHit: 18,
    speedPenalty: 0.4,
    nearMissRadius: 5.5,
    boostReward: 20,
    patrolDistance: 65,
    patrolSpeed: 11,
  },
  {
    id: 'obs-hillside-barrier-1',
    kind: 'jersey_barrier',
    position: [-488, 10.2, -262],
    rotationY: -0.75,
    width: 4.5,
    length: 1.4,
    height: 1.15,
    damageOnHit: 18,
    speedPenalty: 0.42,
    nearMissRadius: 5.2,
    boostReward: 18,
  },
  {
    id: 'obs-hillside-ramp-2',
    kind: 'jump_ramp',
    position: [-435, 15.8, -365],
    rotationY: -1.1,
    width: 7.0,
    length: 10.5,
    height: 1.8,
    damageOnHit: 0,
    speedPenalty: 1.1,
    nearMissRadius: 6.0,
    boostReward: 24,
  },
  {
    id: 'obs-west-parked-truck',
    kind: 'parked_blocker',
    position: [-316, 0, 85],
    rotationY: 0.14,
    width: 2.8,
    length: 6.4,
    height: 2.5,
    damageOnHit: 15,
    speedPenalty: 0.45,
    nearMissRadius: 5.0,
    boostReward: 16,
  },
];

// ============================================================================
// Race Courses & Checkpoints (Levels 1 - 12, aligned to Curved Splines)
// ============================================================================

export interface RaceCheckpointSpec {
  id: string;
  label: string;
  position: [number, number, number];
  radius: number;
  bonusTimeSec?: number;
  isSectorSplit?: boolean;
  isBonusGate?: boolean;
}

export interface RaceCourseSpec {
  missionId: string;
  courseName: string;
  checkpoints: RaceCheckpointSpec[];
  bonusGates: RaceCheckpointSpec[];
  detourAtCheckpointIndex?: number;
  detourCheckpoint?: RaceCheckpointSpec;
  finalStretchRemainingSec: number;
}

export const RACE_COURSES: Record<string, RaceCourseSpec> = {
  m1: {
    missionId: 'm1',
    courseName: 'HQ -> Shopping Boulevard Sprint',
    checkpoints: [
      { id: 'm1-cp1', label: 'HQ Plaza Exit', position: [25, 0, 56], radius: 15, isSectorSplit: true },
      { id: 'm1-cp2', label: 'Market Sweeper', position: [165, 0, 62], radius: 15 },
      { id: 'm1-cp3', label: 'East Curve Apex', position: [285, 0, 95], radius: 15, isSectorSplit: true },
      { id: 'm1-cp4', label: 'Bakery Approach', position: [110, 0, 72], radius: 16 },
    ],
    bonusGates: [
      { id: 'm1-bg1', label: '+4s Boulevard Apex', position: [95, 0, 54], radius: 11, bonusTimeSec: 4, isBonusGate: true },
    ],
    finalStretchRemainingSec: 18,
  },
  m2: {
    missionId: 'm2',
    courseName: 'Fragile Glass S-Curve Circuit',
    checkpoints: [
      { id: 'm2-cp1', label: 'Central S-Entry', position: [25, 0, -15], radius: 15, isSectorSplit: true },
      { id: 'm2-cp2', label: 'North Ridge Turn', position: [-65, 0, -130], radius: 15 },
      { id: 'm2-cp3', label: 'Residential Sweeper', position: [-185, 0, -210], radius: 15, isSectorSplit: true },
      { id: 'm2-cp4', label: 'West Park Curve', position: [-295, 0, -60], radius: 16 },
    ],
    bonusGates: [
      { id: 'm2-bg1', label: '+5s Smooth S-Apex', position: [-110, 0, -260], radius: 11, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 20,
  },
  m3: {
    missionId: 'm3',
    courseName: 'Wrong Address Valley Detour',
    checkpoints: [
      { id: 'm3-cp1', label: 'East  { id: 'm3-cp3', label: 'North Junction', position: [44, 0, -68], radius: 11, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm3-bg1', label: '+5s Courier Boost', position: [56, 0, -38], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    detourAtCheckpointIndex: 2,
    detourCheckpoint: {
      id: 'm3-detour',
      label: 'Wrong Address Reroute',
      position: [-36, 0, -78],
      radius: 12,
      bonusTimeSec: 6,
    },
    finalStretchRemainingSec: 22,
  },
  m4: {
    missionId: 'm4',
    courseName: 'Heavy Iron Haul',
    checkpoints: [
      { id: 'm4-cp1', label: 'South Loop', position: [-28, 0, 62], radius: 11, isSectorSplit: true },
      { id: 'm4-cp2', label: 'Harbor Bridge', position: [42, 0, 78], radius: 11 },
      { id: 'm4-cp3', label: 'Docks Gate', position: [96, 0, 68], radius: 11, isSectorSplit: true },
      { id: 'm4-cp4', label: 'Pier Crane', position: [112, 0, 22], radius: 12 },
    ],
    bonusGates: [
      { id: 'm4-bg1', label: '+5s Dockside Cut', position: [72, 0, 76], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m5: {
    missionId: 'm5',
    courseName: 'Hillside Switchback Dash',
    checkpoints: [
      { id: 'm5-cp1', label: 'Foothill Entry', position: [-42, 0, -48], radius: 11, isSectorSplit: true },
      { id: 'm5-cp2', label: 'Switchback Alpha', position: [-18, 0, -96], radius: 11 },
      { id: 'm5-cp3', label: 'Ridge Hairpin', position: [34, 0, -112], radius: 11, isSectorSplit: true },
      { id: 'm5-cp4', label: 'Summit Descent', position: [82, 0, -74], radius: 12 },
    ],
    bonusGates: [
      { id: 'm5-bg1', label: '+6s Hairpin Clip', position: [8, 0, -108], radius: 8, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m6: {
    missionId: 'm6',
    courseName: 'Oversized Timber Run',
    checkpoints: [
      { id: 'm6-cp1', label: 'Lumber Yard', position: [-78, 0, -14], radius: 11, isSectorSplit: true },
      { id: 'm6-cp2', label: 'West Avenue', position: [-96, 0, 46], radius: 11 },
      { id: 'm6-cp3', label: 'South Causeway', position: [-24, 0, 88], radius: 11, isSectorSplit: true },
      { id: 'm6-cp4', label: 'Market Arch', position: [52, 0, 48], radius: 12 },
    ],
    bonusGates: [
      { id: 'm6-bg1', label: '+5s Wide Apex', position: [-62, 0, 74], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m7: {
    missionId: 'm7',
    courseName: 'Mystery Crate Time Attack',
    checkpoints: [
      { id: 'm7-cp1', label: 'Docks Launch', position: [92, 0, 46], radius: 11, isSectorSplit: true },
      { id: 'm7-cp2', label: 'East Highway', position: [96, 0, -36], radius: 11 },
      { id: 'm7-cp3', label: 'Hillside Sweep', position: [24, 0, -102], radius: 11, isSectorSplit: true },
      { id: 'm7-cp4', label: 'West Return', position: [-82, 0, -42], radius: 12 },
    ],
    bonusGates: [
      { id: 'm7-bg1', label: '+6s Mystery Boost', position: [62, 0, -76], radius: 8, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m8: {
    missionId: 'm8',
    courseName: 'Grand Oopsville Finale',
    checkpoints: [
      { id: 'm8-cp1', label: 'HQ Launch', position: [14, 0, 52], radius: 11, isSectorSplit: true },
      { id: 'm8-cp2', label: 'Docks Chicane', position: [96, 0, 58], radius: 11 },
      { id: 'm8-cp3', label: 'Hillside Climb', position: [38, 0, -104], radius: 11, isSectorSplit: true },
      { id: 'm8-cp4', label: 'West Boulevard', position: [-96, 0, -18], radius: 11 },
      { id: 'm8-cp5', label: 'Final Straight', position: [-42, 0, 62], radius: 12, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm8-bg1', label: '+5s Dock Apex', position: [84, 0, 12], radius: 8, bonusTimeSec: 5, isBonusGate: true },
      { id: 'm8-bg2', label: '+5s Ridge Cut', position: [-28, 0, -88], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m9: {
    missionId: 'm9',
    courseName: 'Lakeside Scenic Curve',
    checkpoints: [
      { id: 'm9-cp1', label: 'South Loop Entry', position: [120, 0, 140], radius: 12, isSectorSplit: true },
      { id: 'm9-cp2', label: 'Lakeside Apex', position: [198, 0, 168], radius: 13 },
      { id: 'm9-cp3', label: 'Harbor Sweeper', position: [168, 0, 212], radius: 13, isSectorSplit: true },
      { id: 'm9-cp4', label: 'North Return', position: [112, 0, 198], radius: 13 },
    ],
    bonusGates: [
      { id: 'm9-bg1', label: '+5s Lakefront Apex', position: [164, 0, 140], radius: 9, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m10: {
    missionId: 'm10',
    courseName: 'Mountain Switchback Pass',
    checkpoints: [
      { id: 'm10-cp1', label: 'Mountain Base', position: [-164, 0, -24], radius: 13, isSectorSplit: true },
      { id: 'm10-cp2', label: 'West Hairpin', position: [-226, 3.8, -58], radius: 14 },
      { id: 'm10-cp3', label: 'Mid-Ridge Bend', position: [-176, 7.6, -112], radius: 14, isSectorSplit: true },
      { id: 'm10-cp4', label: 'Summit Curve', position: [-232, 11.2, -166], radius: 14 },
    ],
    bonusGates: [
      { id: 'm10-bg1', label: '+6s Summit Boost', position: [-184, 13.5, -206], radius: 10, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m11: {
    missionId: 'm11',
    courseName: 'East Valley Bypass',
    checkpoints: [
      { id: 'm11-cp1', label: 'East Straight', position: [164, 0, 0], radius: 12, isSectorSplit: true },
      { id: 'm11-cp2', label: 'Valley Sweeper', position: [226, 0, -38], radius: 13 },
      { id: 'm11-cp3', label: 'North Ridge Turn', position: [218, 0, -116], radius: 13, isSectorSplit: true },
      { id: 'm11-cp4', label: 'North Ring', position: [64, 0, -148], radius: 12 },
    ],
    bonusGates: [
      { id: 'm11-bg1', label: '+5s Valley Apex', position: [164, 0, -148], radius: 9, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m12: {
    missionId: 'm12',
    courseName: 'Grand Oopsville Championship',
    checkpoints: [
      { id: 'm12-cp1', label: 'South Causeway', position: [96, 0, 140], radius: 13, isSectorSplit: true },
      { id: 'm12-cp2', label: 'Lakeside Bend', position: [198, 0, 168], radius: 13 },
      { id: 'm12-cp3', label: 'East Valley Bypass', position: [226, 0, -38], radius: 13, isSectorSplit: true },
      { id: 'm12-cp4', label: 'North Loop', position: [0, 0, -148], radius: 13 },
      { id: 'm12-cp5', label: 'Mountain Ascent', position: [-226, 3.8, -58], radius: 14, isSectorSplit: true },
      { id: 'm12-cp6', label: 'Summit Hairpin', position: [-232, 11.2, -166], radius: 14 },
    ],
    bonusGates: [
      { id: 'm12-bg1', label: '+6s Valley Boost', position: [218, 0, -116], radius: 9, bonusTimeSec: 6, isBonusGate: true },
      { id: 'm12-bg2', label: '+6s Ridge Boost', position: [-176, 7.6, -112], radius: 9, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 30,
  },
};

export function getRaceCourseForMission(missionId: string): RaceCourseSpec {
  return RACE_COURSES[missionId] ?? RACE_COURSES.m1!;
}

// ============================================================================
// Meme Stops & Modular Audio Slot Manifest
// ============================================================================

export type MemeStopType = 'tea_break' | 'khaini_break' | 'petrol_stop' | 'pothole_patch';

export type MemeAudioSlotId =
  | MemeStopType
  | 'final_stretch'
  | 'finish'
  | 'dnf';

export interface MemeAudioSlot {
  id: MemeAudioSlotId;
  relativePath: string;
  label: string;
  fallbackType: 'synth';
  defaultVolume: number;
}

export const MEME_AUDIO_SLOTS: Record<MemeAudioSlotId, MemeAudioSlot> = {
  tea_break: {
    id: 'tea_break',
    relativePath: './audio/tea_break.mp3',
    label: 'Chai Break Stall',
    fallbackType: 'synth',
    defaultVolume: 0.75,
  },
  khaini_break: {
    id: 'khaini_break',
    relativePath: './audio/khaini_break.mp3',
    label: 'Khaini Break Stop',
    fallbackType: 'synth',
    defaultVolume: 0.75,
  },
  petrol_stop: {
    id: 'petrol_stop',
    relativePath: './audio/petrol_stop.mp3',
    label: 'Fuel / Petrol Pump',
    fallbackType: 'synth',
    defaultVolume: 0.75,
  },
  pothole_patch: {
    id: 'pothole_patch',
    relativePath: './audio/pothole_patch.mp3',
    label: 'Tarred Pothole Patch',
    fallbackType: 'synth',
    defaultVolume: 0.8,
  },
  final_stretch: {
    id: 'final_stretch',
    relativePath: './audio/final_stretch.mp3',
    label: 'Final Stretch Rush',
    fallbackType: 'synth',
    defaultVolume: 0.85,
  },
  finish: {
    id: 'finish',
    relativePath: './audio/finish.mp3',
    label: 'Race Finish',
    fallbackType: 'synth',
    defaultVolume: 0.85,
  },
  dnf: {
    id: 'dnf',
    relativePath: './audio/dnf.mp3',
    label: 'DNF / Time Up',
    fallbackType: 'synth',
    defaultVolume: 0.85,
  },
};

export interface MemeStopSpec {
  id: string;
  type: MemeStopType;
  label: string;
  bannerText: string;
  position: [number, number, number];
  radius: number;
  speedMultiplier: number;
  durationSec: number;
  cargoBounce: number;
  boostBonus: number;
  timeBonusSec: number;
  color: string;
}

export const MEME_STOPS: MemeStopSpec[] = [
  {
    id: 'meme-chai-1',
    type: 'tea_break',
    label: 'Chai Tapri',
    bannerText: 'CHAI BREAK! Driver slowed for cutting chai (-35% speed)',
    position: [-56, 0, 14],
    radius: 5.5,
    speedMultiplier: 0.62,
    durationSec: 2.2,
    cargoBounce: 4,
    boostBonus: 18,
    timeBonusSec: 0,
    color: '#d97706',
  },
  {
    id: 'meme-khaini-1',
    type: 'khaini_break',
    label: 'Khaini Corner',
    bannerText: 'KHAINI BREAK! Brief wobble + steering tug!',
    position: [42, 0, -44],
    radius: 5.2,
    speedMultiplier: 0.68,
    durationSec: 2.0,
    cargoBounce: 6,
    boostBonus: 15,
    timeBonusSec: 0,
    color: '#65a30d',
  },
  {
    id: 'meme-petrol-1',
    type: 'petrol_stop',
    label: 'Oops Petrol Pump',
    bannerText: 'PETROL STOP! Nitro refuel +35% boost & +3s!',
    position: [78, 0, 28],
    radius: 6.0,
    speedMultiplier: 0.82,
    durationSec: 1.4,
    cargoBounce: 2,
    boostBonus: 35,
    timeBonusSec: 3,
    color: '#dc2626',
  },
  {
    id: 'meme-pothole-1',
    type: 'pothole_patch',
    label: 'Fresh Tar Patch',
    bannerText: 'POTHOLE PATCH! Suspension thud!',
    position: [-74, 0, -28],
    radius: 5.0,
    speedMultiplier: 0.72,
    durationSec: 1.3,
    cargoBounce: 11,
    boostBonus: 8,
    timeBonusSec: 0,
    color: '#1e293b',
  },
  {
    id: 'meme-chai-2',
    type: 'tea_break',
    label: 'Hillside Chai Stall',
    bannerText: 'CHAI BREAK! Hot masala chai pit stop!',
    position: [12, 0, -108],
    radius: 5.5,
    speedMultiplier: 0.65,
    durationSec: 2.0,
    cargoBounce: 4,
    boostBonus: 20,
    timeBonusSec: 0,
    color: '#d97706',
  },
  {
    id: 'meme-pothole-2',
    type: 'pothole_patch',
    label: 'Docks Tar Seam',
    bannerText: 'POTHOLE PATCH! Watch the cargo!',
    position: [108, 0, 86],
    radius: 5.2,
    speedMultiplier: 0.7,
    durationSec: 1.3,
    cargoBounce: 12,
    boostBonus: 10,
    timeBonusSec: 0,
    color: '#1e293b',
  },
  {
    id: 'meme-petrol-2',
    type: 'petrol_stop',
    label: 'Highway Fuel Bay',
    bannerText: 'PETROL STOP! Full tank boost +40%!',
    position: [-102, 0, 74],
    radius: 6.0,
    speedMultiplier: 0.85,
    durationSec: 1.3,
    cargoBounce: 2,
    boostBonus: 40,
    timeBonusSec: 3,
    color: '#dc2626',
  },
];

export function resolveMemeAudioUrl(slotId: MemeAudioSlotId): string {
  const slot = MEME_AUDIO_SLOTS[slotId];
  return slot.relativePath;
}
