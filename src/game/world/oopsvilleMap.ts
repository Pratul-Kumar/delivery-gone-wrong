import * as THREE from 'three';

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

export interface DistrictBounds {
  id: DistrictId;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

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
  splineId: string;
  checkpoints: RaceCheckpointSpec[];
  bonusGates: RaceCheckpointSpec[];
  detourAtCheckpointIndex?: number;
  detourCheckpoint?: RaceCheckpointSpec;
  finalStretchRemainingSec: number;
}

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

export interface MemeStopSpec {
  id: string;
  type: MemeStopType;
  label: string;
  bannerText: string;
  position: [number, number, number];
  radius: number;
  speedMultiplier: number;
  durationSec: number;
  timeBonusSec: number;
  boostBonus: number;
  cargoBounce: number;
  color: string;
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

export interface TrafficSignalSpec {
  id: string;
  position: [number, number, number];
  yaw: number;
  cycleSec: number;
  phaseOffsetSec: number;
  crosswalkWidth: number;
}

export type ObstacleType =
  | 'cone_chicane'
  | 'jersey_barrier'
  | 'speed_bump'
  | 'jump_ramp'
  | 'puddle_slick'
  | 'parked_blocker'
  | 'moving_traffic';

export interface ObstacleLayoutSpec {
  id: string;
  type: ObstacleType;
  position: [number, number, number];
  yaw: number;
  width: number;
  length: number;
  nearMissRadius: number;
  boostReward: number;
  speedPenalty: number;
  patrolEnd?: [number, number, number];
}

export type TownNpcRole = 'pedestrian' | 'chai_vendor' | 'traffic_marshal' | 'blocker_cart';

export interface TownNpcSpec {
  id: string;
  role: TownNpcRole;
  shirt: string;
  pants: string;
  hat?: string;
  waypoints: Array<[number, number]>;
  speed: number;
  hornReactive: boolean;
}

export const TOWN_BOUNDS = {
  minX: -780,
  maxX: 780,
  minZ: -750,
  maxZ: 740,
} as const;

export const HARBOR_CENTER = { x: 560, z: 540 } as const;
export const HARBOR_WATER_LEVEL = -1.2;

export const PLAYER_SPAWN = { x: -66, y: 0.4, z: 60 };
export const VAN_SPAWN = { x: -56, y: 0.4, z: 60 };
export const VAN_SPAWN_YAW = Math.atan2(25 - -56, 56 - 60);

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

export function sampleTerrainHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x * 0.85, z * 0.85);
  if (distFromCenter < 260) return 0;

  if (x > 250 && z > 270) {
    const seaBlend = Math.min(1, Math.max(0, (x - 460) / 260 + (z - 460) / 260));
    return Number((-seaBlend * 3.5).toFixed(3));
  }

  let elevation = 0;
  if (x < -250 && z < -40) {
    const westFactor = Math.min(1, Math.max(0, (-x - 250) / 480));
    const northFactor = Math.min(1, Math.max(0, (-z - 40) / 620));
    const ridge = Math.pow(westFactor * 0.7 + northFactor * 0.5, 1.35) * 44;
    const undulation = Math.sin(x * 0.018) * Math.cos(z * 0.018) * 3.2;
    elevation += ridge + undulation;
  }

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

export const ROADS: RoadSegment[] = [
  { id: 'hq-connector', x: -60, z: 60, width: 180, length: 18, axis: 'x', hasCenterLine: true },
  { id: 'market-connector', x: 140, z: 60, width: 220, length: 18, axis: 'x', hasCenterLine: true },
  { id: 'north-crosstown', x: 10, z: -265, width: 240, length: 18, axis: 'x', hasCenterLine: true },
  { id: 'central-spine', x: 0, z: 0, width: 16, length: 520, axis: 'z', hasCenterLine: true },
];

// Precompute Catmull-Rom road curves & dense corridor segments for physics/surface/tangent queries
interface SplineSegmentSample {
  id: string;
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
  halfWidth: number;
}

const SPLINE_CURVES = new Map<string, THREE.CatmullRomCurve3>();
const CORRIDOR_SEGMENTS: SplineSegmentSample[] = [];

(() => {
  for (const r of ROADS) {
    if (r.axis === 'x') {
      CORRIDOR_SEGMENTS.push({
        id: r.id,
        ax: r.x - r.width * 0.5,
        az: r.z,
        ay: 0.05,
        bx: r.x + r.width * 0.5,
        bz: r.z,
        by: 0.05,
        halfWidth: r.length * 0.5,
      });
    } else {
      CORRIDOR_SEGMENTS.push({
        id: r.id,
        ax: r.x,
        az: r.z - r.length * 0.5,
        ay: 0.05,
        bx: r.x,
        bz: r.z + r.length * 0.5,
        by: 0.05,
        halfWidth: r.width * 0.5,
      });
    }
  }

  for (const spec of ROAD_SPLINES) {
    const controlPts = spec.points.map((p) => new THREE.Vector3(p.x, p.y + 0.08, p.z));
    const curve = new THREE.CatmullRomCurve3(controlPts, spec.closed, 'catmullrom', 0.45);
    SPLINE_CURVES.set(spec.id, curve);
    const steps = spec.closed ? 160 : 100;
    let prev = curve.getPointAt(0);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const curr = curve.getPointAt(t);
      const srcIdx = Math.min(spec.points.length - 1, Math.floor(t * spec.points.length));
      const halfW = (spec.points[srcIdx]?.width ?? 16) * 0.5;
      CORRIDOR_SEGMENTS.push({
        id: spec.id,
        ax: prev.x,
        az: prev.z,
        ay: prev.y,
        bx: curr.x,
        bz: curr.z,
        by: curr.y,
        halfWidth: halfW,
      });
      prev = curr;
    }
  }
})();

export function getRoadSplineCurve(id: string): THREE.CatmullRomCurve3 | undefined {
  return SPLINE_CURVES.get(id);
}

export interface SplineSurfaceSample {
  onRoad: boolean;
  distFromCenter: number;
  halfWidth: number;
  roadY: number;
  closestX: number;
  closestZ: number;
  tangentX: number;
  tangentZ: number;
  splineId: string;
}

export function sampleSplineSurface(x: number, z: number): SplineSurfaceSample {
  let bestDist = Infinity;
  let bestRoadY = 0.08;
  let bestHalfW = 8;
  let closestX = x;
  let closestZ = z;
  let tangentX = 1;
  let tangentZ = 0;
  let bestId = '';

  for (let i = 0; i < CORRIDOR_SEGMENTS.length; i++) {
    const s = CORRIDOR_SEGMENTS[i]!;
    const abx = s.bx - s.ax;
    const abz = s.bz - s.az;
    const lenSq = abx * abx + abz * abz;
    let proj = 0;
    if (lenSq > 0.0001) {
      proj = Math.max(0, Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / lenSq));
    }
    const px = s.ax + abx * proj;
    const pz = s.az + abz * proj;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestDist) {
      bestDist = d;
      bestRoadY = s.ay + (s.by - s.ay) * proj;
      bestHalfW = s.halfWidth;
      closestX = px;
      closestZ = pz;
      bestId = s.id;
      const len = Math.sqrt(lenSq) || 1;
      tangentX = abx / len;
      tangentZ = abz / len;
    }
  }

  return {
    onRoad: bestDist <= bestHalfW + 1.0,
    distFromCenter: bestDist,
    halfWidth: bestHalfW,
    roadY: bestRoadY,
    closestX,
    closestZ,
    tangentX,
    tangentZ,
    splineId: bestId,
  };
}

export function getSurfaceHeightAt(x: number, z: number): number {
  const s = sampleSplineSurface(x, z);
  if (s.onRoad) return s.roadY;
  return Math.max(-3.5, sampleTerrainHeight(x, z));
}

export function getDistrictNameAt(x: number, z: number): string {
  for (const d of DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) return d.name;
  }
  return 'Oopsville Valley Roads';
}

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'oops-hq',
    label: 'Oops Express HQ',
    district: 'hq',
    x: -102,
    z: 108,
    width: 24,
    height: 9.0,
    depth: 16,
    wallColor: '#F5B942',
    roofColor: '#2E5E8C',
    roofStyle: 'flat',
    doorSide: 'north',
    awningColor: '#4E9ED8',
    signText: 'OOPS EXPRESS',
    hasBalcony: true,
  },
  {
    id: 'house-11',
    label: 'House #11',
    district: 'residential',
    x: -175,
    z: -115,
    width: 14,
    height: 5.8,
    depth: 11,
    wallColor: '#F6E6C2',
    roofColor: '#D96B43',
    roofStyle: 'gable',
    doorSide: 'south',
    houseNumber: '11',
    hasPorch: true,
    hasChimney: true,
  },
  {
    id: 'house-12',
    label: 'House #12',
    district: 'residential',
    x: -125,
    z: -175,
    width: 13,
    height: 5.8,
    depth: 11,
    wallColor: '#D7ECFA',
    roofColor: '#4E9ED8',
    roofStyle: 'hipped',
    doorSide: 'east',
    houseNumber: '12',
    hasPorch: true,
    hasGarageWing: true,
  },
  {
    id: 'house-13',
    label: 'House #13',
    district: 'residential',
    x: 68,
    z: -140,
    width: 14,
    height: 6.0,
    depth: 11,
    wallColor: '#F9D5DF',
    roofColor: '#9C528B',
    roofStyle: 'gable',
    doorSide: 'west',
    houseNumber: '13',
    hasPorch: true,
    hasBalcony: true,
    hasChimney: true,
  },
  {
    id: 'house-14',
    label: 'House #14',
    district: 'residential',
    x: 118,
    z: -195,
    width: 13,
    height: 5.6,
    depth: 10,
    wallColor: '#DFF2C8',
    roofColor: '#568D5B',
    roofStyle: 'hipped',
    doorSide: 'south',
    houseNumber: '14',
    hasPorch: true,
    hasGarageWing: true,
  },
  {
    id: 'house-15',
    label: 'House #15',
    district: 'residential',
    x: -205,
    z: -62,
    width: 13,
    height: 6.0,
    depth: 11,
    wallColor: '#FFE5B4',
    roofColor: '#C86442',
    roofStyle: 'gable',
    doorSide: 'north',
    houseNumber: '15',
    hasBalcony: true,
    hasChimney: true,
  },
  {
    id: 'house-16-hillside',
    label: 'Hillside Villa #16',
    district: 'hillside',
    x: -390,
    y: Math.max(0, sampleTerrainHeight(-390, -555)),
    z: -555,
    width: 16,
    height: 6.5,
    depth: 12,
    wallColor: '#FFF3E0',
    roofColor: '#3E7CB1',
    roofStyle: 'hipped',
    doorSide: 'north',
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
    x: 92,
    z: 98,
    width: 15,
    height: 6.4,
    depth: 11,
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
    x: 152,
    z: 98,
    width: 15,
    height: 6.8,
    depth: 11,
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
    x: 212,
    z: 108,
    width: 14,
    height: 6.0,
    depth: 11,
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
    x: 235,
    z: 210,
    width: 22,
    height: 7.4,
    depth: 15,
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
    label: 'Harbor Freight Depot',
    district: 'docks',
    x: 515,
    z: 425,
    width: 26,
    height: 9.0,
    depth: 16,
    wallColor: '#CBD5E1',
    roofColor: '#1E3A5F',
    roofStyle: 'gable',
    doorSide: 'west',
    awningColor: '#F59E0B',
    signText: 'HARBOR DOCKS',
    hasGarageWing: true,
  },
];

export const PICKUP_POINTS: ZoneSpot[] = [
  { id: 'pickup-hq', label: 'HQ Loading Dock', district: 'hq', x: -102, y: 0.15, z: 86 },
  { id: 'pickup-bakery', label: 'Bakery Counter', district: 'shopping', x: 92, y: 0.15, z: 78 },
  { id: 'pickup-tech', label: 'Tech Shop Backroom', district: 'shopping', x: 152, y: 0.15, z: 78 },
  { id: 'pickup-construction', label: 'Site Supply Drop', district: 'construction', x: 245, y: 0.15, z: -120 },
];

export const CUSTOMER_DESTINATIONS: ZoneSpot[] = [
  { id: 'dest-house-11', label: 'House #11 Porch', district: 'residential', x: -175, y: 0.15, z: -96 },
  { id: 'dest-house-12', label: 'House #12 Porch', district: 'residential', x: -106, y: 0.15, z: -175 },
  { id: 'dest-house-13', label: 'House #13 Porch', district: 'residential', x: 48, y: 0.15, z: -140 },
  { id: 'dest-house-14', label: 'House #14 Porch', district: 'residential', x: 118, y: 0.15, z: -178 },
  { id: 'dest-house-15', label: 'House #15 Porch', district: 'residential', x: -205, y: 0.15, z: -80 },
  {
    id: 'dest-house-16',
    label: 'Hillside Villa #16',
    district: 'hillside',
    x: -440,
    y: 26.2,
    z: -575,
  },
  { id: 'dest-cafe', label: 'Bean Spill Cafe', district: 'shopping', x: 212, y: 0.15, z: 88 },
  { id: 'dest-park', label: 'Park Fountain', district: 'park', x: -245, y: 0.15, z: 120 },
  { id: 'dest-docks', label: 'Harbor Docks Bay', district: 'docks', x: 485, y: 0.15, z: 425 },
];

export const TRAFFIC_SIGNALS: TrafficSignalSpec[] = [
  { id: 'sig-hq-plaza', position: [14, 0, 74], yaw: 0, cycleSec: 12, phaseOffsetSec: 0, crosswalkWidth: 16 },
  { id: 'sig-central-s', position: [40, 0, -2], yaw: Math.PI / 2, cycleSec: 12, phaseOffsetSec: 3, crosswalkWidth: 16 },
  { id: 'sig-north-jct', position: [-95, 0, -245], yaw: Math.PI, cycleSec: 14, phaseOffsetSec: 5, crosswalkWidth: 16 },
  { id: 'sig-hillside-base', position: [-245, 0, -145], yaw: Math.PI / 2, cycleSec: 11, phaseOffsetSec: 2, crosswalkWidth: 15 },
  { id: 'sig-east-curve', position: [375, 0, 48], yaw: -Math.PI / 2, cycleSec: 12, phaseOffsetSec: 6, crosswalkWidth: 16 },
  { id: 'sig-south-causeway', position: [125, 0, 465], yaw: 0.3, cycleSec: 14, phaseOffsetSec: 7, crosswalkWidth: 16 },
  { id: 'sig-west-park', position: [-305, 0, 25], yaw: Math.PI / 2, cycleSec: 12, phaseOffsetSec: 4, crosswalkWidth: 16 },
];

export const OBSTACLE_LAYOUTS: ObstacleLayoutSpec[] = [
  {
    id: 'obs-cone-1',
    type: 'cone_chicane',
    position: [55, 0.08, 56],
    yaw: 0.1,
    width: 3.4,
    length: 6.0,
    nearMissRadius: 4.8,
    boostReward: 10,
    speedPenalty: 0.78,
  },
  {
    id: 'obs-barrier-1',
    type: 'jersey_barrier',
    position: [135, 0.08, 58],
    yaw: 0.12,
    width: 3.2,
    length: 1.1,
    nearMissRadius: 4.6,
    boostReward: 12,
    speedPenalty: 0.55,
  },
  {
    id: 'obs-bump-1',
    type: 'speed_bump',
    position: [25, 0.08, -15],
    yaw: 0.4,
    width: 10.0,
    length: 1.4,
    nearMissRadius: 4.2,
    boostReward: 6,
    speedPenalty: 0.85,
  },
  {
    id: 'obs-ramp-1',
    type: 'jump_ramp',
    position: [-120, 0.08, 410],
    yaw: -1.1,
    width: 5.4,
    length: 6.0,
    nearMissRadius: 5.5,
    boostReward: 18,
    speedPenalty: 1.12,
  },
  {
    id: 'obs-puddle-1',
    type: 'puddle_slick',
    position: [330, 0.08, -210],
    yaw: 0.4,
    width: 6.2,
    length: 5.4,
    nearMissRadius: 5.0,
    boostReward: 10,
    speedPenalty: 0.74,
  },
  {
    id: 'obs-parked-1',
    type: 'parked_blocker',
    position: [-290, 0.08, 260],
    yaw: 0.5,
    width: 2.3,
    length: 4.8,
    nearMissRadius: 4.8,
    boostReward: 14,
    speedPenalty: 0.5,
  },
  {
    id: 'obs-moving-1',
    type: 'moving_traffic',
    position: [240, 0.08, 68],
    patrolEnd: [380, 0.08, 190],
    yaw: 0.7,
    width: 2.2,
    length: 4.6,
    nearMissRadius: 5.2,
    boostReward: 16,
    speedPenalty: 0.55,
  },
];

export const TOWN_NPCS: TownNpcSpec[] = [
  {
    id: 'ped-1',
    role: 'pedestrian',
    shirt: '#E07A5F',
    pants: '#3D405B',
    waypoints: [[-80, 74], [30, 74]],
    speed: 2.2,
    hornReactive: true,
  },
  {
    id: 'ped-2',
    role: 'pedestrian',
    shirt: '#81B29A',
    pants: '#2B2D42',
    hat: '#F5B942',
    waypoints: [[90, 74], [210, 76]],
    speed: 2.3,
    hornReactive: true,
  },
  {
    id: 'chai-vendor-1',
    role: 'chai_vendor',
    shirt: '#D97706',
    pants: '#334155',
    hat: '#FEF08A',
    waypoints: [[-82, 74]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'marshal-hq',
    role: 'traffic_marshal',
    shirt: '#FACC15',
    pants: '#0F172A',
    hat: '#F8FAFC',
    waypoints: [[12, 72]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'marshal-hillside',
    role: 'traffic_marshal',
    shirt: '#84CC16',
    pants: '#1E293B',
    hat: '#FACC15',
    waypoints: [[-248, -145]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'blocker-cart-1',
    role: 'blocker_cart',
    shirt: '#EC4899',
    pants: '#1F2937',
    hat: '#FDE047',
    waypoints: [[155, 72], [175, 72]],
    speed: 1.4,
    hornReactive: true,
  },
];

export const RACE_COURSES: Record<string, RaceCourseSpec> = {
  m1: {
    missionId: 'm1',
    courseName: 'HQ -> Shopping Boulevard Sprint',
    splineId: 'grand-oops-circuit',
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
    splineId: 'central-boulevard-s',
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
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm3-cp1', label: 'East Market Turn', position: [240, 0, 68], radius: 15, isSectorSplit: true },
      { id: 'm3-cp2', label: 'Quarry Hairpin', position: [440, 0, -50], radius: 15 },
      { id: 'm3-cp3', label: 'North Crosstown', position: [210, 0, -245], radius: 15, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm3-bg1', label: '+5s Quarry Cut', position: [345, 0, -185], radius: 11, bonusTimeSec: 5, isBonusGate: true },
    ],
    detourAtCheckpointIndex: 2,
    detourCheckpoint: {
      id: 'm3-detour',
      label: 'Wrong Address Reroute',
      position: [-125, 0, -255],
      radius: 16,
      bonusTimeSec: 6,
    },
    finalStretchRemainingSec: 22,
  },
  m4: {
    missionId: 'm4',
    courseName: 'Heavy Iron Harbor Haul',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm4-cp1', label: 'South Causeway', position: [35, 0, 270], radius: 15, isSectorSplit: true },
      { id: 'm4-cp2', label: 'Coastal Sweeper', position: [145, 0, 485], radius: 15 },
      { id: 'm4-cp3', label: 'Harbor Sea Wall', position: [355, 0, 525], radius: 16, isSectorSplit: true },
      { id: 'm4-cp4', label: 'Docks Warehouse Pier', position: [455, 0, 405], radius: 16 },
    ],
    bonusGates: [
      { id: 'm4-bg1', label: '+5s Pier Apex', position: [260, 0, 515], radius: 11, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m5: {
    missionId: 'm5',
    courseName: 'Hillside Switchback Dash',
    splineId: 'hillside-switchbacks',
    checkpoints: [
      { id: 'm5-cp1', label: 'Foothill Gate', position: [-260, 0, -160], radius: 15, isSectorSplit: true },
      { id: 'm5-cp2', label: 'Lower Hairpin', position: [-495, 10.2, -265], radius: 16 },
      { id: 'm5-cp3', label: 'Mid-Ridge Switchback', position: [-395, 15.8, -365], radius: 16, isSectorSplit: true },
      { id: 'm5-cp4', label: 'Villa #16 Summit', position: [-440, 26.0, -575], radius: 17 },
    ],
    bonusGates: [
      { id: 'm5-bg1', label: '+6s Ridge Clip', position: [-545, 21.5, -465], radius: 12, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 24,
  },
  m6: {
    missionId: 'm6',
    courseName: 'Oversized Timber Valley Run',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm6-cp1', label: 'West Park Curve', position: [-320, 0, 40], radius: 15, isSectorSplit: true },
      { id: 'm6-cp2', label: 'Southwest Bend', position: [-290, 0, 260], radius: 15 },
      { id: 'm6-cp3', label: 'Valley Causeway', position: [-120, 0, 410], radius: 15, isSectorSplit: true },
      { id: 'm6-cp4', label: 'Garage Straight', position: [195, 0, 220], radius: 16 },
    ],
    bonusGates: [
      { id: 'm6-bg1', label: '+5s Wide Valley Apex', position: [-205, 0, 345], radius: 11, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m7: {
    missionId: 'm7',
    courseName: 'Mystery Crate Harbor-to-Ridge',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm7-cp1', label: 'Harbor Launch', position: [455, 0, 385], radius: 15, isSectorSplit: true },
      { id: 'm7-cp2', label: 'East Valley Sweeper', position: [450, 0, -45], radius: 15 },
      { id: 'm7-cp3', label: 'North Ridge Curve', position: [120, 0, -270], radius: 15, isSectorSplit: true },
      { id: 'm7-cp4', label: 'West Descent', position: [-260, 0, -160], radius: 16 },
    ],
    bonusGates: [
      { id: 'm7-bg1', label: '+6s Mystery Apex', position: [330, 0, -210], radius: 11, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m8: {
    missionId: 'm8',
    courseName: 'Grand Oopsville Circuit Finale',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm8-cp1', label: 'HQ Launch', position: [90, 0, 54], radius: 15, isSectorSplit: true },
      { id: 'm8-cp2', label: 'Harbor Hairpin', position: [465, 0, 390], radius: 16 },
      { id: 'm8-cp3', label: 'South Causeway', position: [-110, 0, 410], radius: 15, isSectorSplit: true },
      { id: 'm8-cp4', label: 'West Boulevard', position: [-320, 0, 40], radius: 15 },
      { id: 'm8-cp5', label: 'North Ring Sprint', position: [120, 0, -270], radius: 16, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm8-bg1', label: '+5s Docks Apex', position: [340, 0, 530], radius: 11, bonusTimeSec: 5, isBonusGate: true },
      { id: 'm8-bg2', label: '+5s North Apex', position: [-110, 0, -260], radius: 11, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 26,
  },
  m9: {
    missionId: 'm9',
    courseName: 'Coastal Harbor & Docks Loop',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm9-cp1', label: 'Garage Exit', position: [240, 0, 68], radius: 15, isSectorSplit: true },
      { id: 'm9-cp2', label: 'East Pier Bend', position: [468, 0, 385], radius: 16 },
      { id: 'm9-cp3', label: 'Lighthouse Sweeper', position: [340, 0, 530], radius: 16, isSectorSplit: true },
      { id: 'm9-cp4', label: 'South Harbor Return', position: [110, 0, 480], radius: 16 },
    ],
    bonusGates: [
      { id: 'm9-bg1', label: '+5s Sea Wall Boost', position: [410, 0, 485], radius: 12, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m10: {
    missionId: 'm10',
    courseName: 'Full Mountain Switchback Pass',
    splineId: 'hillside-switchbacks',
    checkpoints: [
      { id: 'm10-cp1', label: 'Mountain Foothills', position: [-260, 0, -160], radius: 15, isSectorSplit: true },
      { id: 'm10-cp2', label: 'Hairpin Alpha', position: [-495, 10.2, -265], radius: 16 },
      { id: 'm10-cp3', label: 'Hairpin Beta', position: [-395, 15.8, -365], radius: 16, isSectorSplit: true },
      { id: 'm10-cp4', label: 'Summit Crest', position: [-440, 26.0, -575], radius: 17 },
      { id: 'm10-cp5', label: 'East Ridge Descent', position: [-165, 7.5, -410], radius: 16, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm10-bg1', label: '+6s Cloudline Apex', position: [-545, 21.5, -465], radius: 12, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 26,
  },
  m11: {
    missionId: 'm11',
    courseName: 'East Valley & Quarry Bypass',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm11-cp1', label: 'East Straight', position: [360, 0, 35], radius: 15, isSectorSplit: true },
      { id: 'm11-cp2', label: 'Valley Sweeper', position: [460, 0, -60], radius: 16 },
      { id: 'm11-cp3', label: 'Quarry Rim Curve', position: [330, 0, -210], radius: 16, isSectorSplit: true },
      { id: 'm11-cp4', label: 'North Valley Gate', position: [120, 0, -270], radius: 15 },
    ],
    bonusGates: [
      { id: 'm11-bg1', label: '+5s Quarry Ramp', position: [315, 0, -215], radius: 12, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 24,
  },
  m12: {
    missionId: 'm12',
    courseName: 'Grand Oopsville 3x Championship',
    splineId: 'grand-oops-circuit',
    checkpoints: [
      { id: 'm12-cp1', label: 'Shopping Boulevard', position: [240, 0, 68], radius: 16, isSectorSplit: true },
      { id: 'm12-cp2', label: 'Harbor Sea Wall', position: [468, 0, 390], radius: 16 },
      { id: 'm12-cp3', label: 'South Causeway', position: [-120, 0, 410], radius: 16, isSectorSplit: true },
      { id: 'm12-cp4', label: 'Mountain Base', position: [-260, 0, -160], radius: 16 },
      { id: 'm12-cp5', label: 'Villa #16 Summit', position: [-440, 26.0, -575], radius: 17, isSectorSplit: true },
      { id: 'm12-cp6', label: 'East Valley Sweeper', position: [460, 0, -60], radius: 16 },
    ],
    bonusGates: [
      { id: 'm12-bg1', label: '+6s Harbor Boost', position: [340, 0, 530], radius: 12, bonusTimeSec: 6, isBonusGate: true },
      { id: 'm12-bg2', label: '+6s Summit Boost', position: [-545, 21.5, -465], radius: 12, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 32,
  },
};

export function getRaceCourseForMission(missionId: string): RaceCourseSpec {
  return RACE_COURSES[missionId] ?? RACE_COURSES.m1!;
}

export const MEME_AUDIO_SLOTS: Record<MemeAudioSlotId, MemeAudioSlot> = {
  tea_break: { id: 'tea_break', relativePath: 'audio/tea_break.mp3', label: 'Chai Break Stall', fallbackType: 'synth', defaultVolume: 0.75 },
  khaini_break: { id: 'khaini_break', relativePath: 'audio/khaini_break.mp3', label: 'Khaini Break Stop', fallbackType: 'synth', defaultVolume: 0.75 },
  petrol_stop: { id: 'petrol_stop', relativePath: 'audio/petrol_stop.mp3', label: 'Fuel / Petrol Pump', fallbackType: 'synth', defaultVolume: 0.75 },
  pothole_patch: { id: 'pothole_patch', relativePath: 'audio/pothole_patch.mp3', label: 'Tarred Pothole Patch', fallbackType: 'synth', defaultVolume: 0.8 },
  final_stretch: { id: 'final_stretch', relativePath: 'audio/final_stretch.mp3', label: 'Final Stretch Rush', fallbackType: 'synth', defaultVolume: 0.85 },
  finish: { id: 'finish', relativePath: 'audio/finish.mp3', label: 'Race Finish', fallbackType: 'synth', defaultVolume: 0.85 },
  dnf: { id: 'dnf', relativePath: 'audio/dnf.mp3', label: 'DNF / Time Up', fallbackType: 'synth', defaultVolume: 0.85 },
};

export const MEME_STOPS: MemeStopSpec[] = [
  {
    id: 'meme-tea-1',
    type: 'tea_break',
    label: 'Roadside Chai Stall',
    bannerText: 'CHAI BREAK! Driver slowed for cutting chai (+2s)',
    position: [15, 0.08, 56],
    radius: 5.5,
    speedMultiplier: 0.48,
    durationSec: 2.0,
    timeBonusSec: 2,
    boostBonus: 12,
    cargoBounce: 0.08,
    color: '#F59E0B',
  },
  {
    id: 'meme-khaini-1',
    type: 'khaini_break',
    label: 'Khaini Break Point',
    bannerText: 'KHAINI BREAK! Quick roadside wobble',
    position: [200, 0.08, 64],
    radius: 5.5,
    speedMultiplier: 0.55,
    durationSec: 1.8,
    timeBonusSec: 0,
    boostBonus: 8,
    cargoBounce: 0.25,
    color: '#A855F7',
  },
  {
    id: 'meme-petrol-1',
    type: 'petrol_stop',
    label: 'Express Petrol Pump',
    bannerText: 'PETROL TOP-UP! +35 Boost & +3s',
    position: [235, 0.08, 175],
    radius: 6.0,
    speedMultiplier: 0.82,
    durationSec: 1.2,
    timeBonusSec: 3,
    boostBonus: 35,
    cargoBounce: 0.05,
    color: '#10B981',
  },
  {
    id: 'meme-pothole-1',
    type: 'pothole_patch',
    label: 'Fresh Tar Pothole Patch',
    bannerText: 'POTHOLE PATCH! Watch the cargo!',
    position: [-65, 0.08, -130],
    radius: 5.5,
    speedMultiplier: 0.72,
    durationSec: 1.0,
    timeBonusSec: 0,
    boostBonus: 0,
    cargoBounce: 1.15,
    color: '#475569',
  },
];

export function resolveMemeAudioUrl(slotId: MemeAudioSlotId, baseOverride?: string): string {
  const slot = MEME_AUDIO_SLOTS[slotId];
  const base =
    baseOverride ??
    (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : './');
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${slot.relativePath.replace(/^\.?\//, '')}`;
}
