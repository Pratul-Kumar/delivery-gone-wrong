import * as THREE from 'three';

// ============================================================================
// Oopsville Unified World Map (Phase 2 Clean Rebuild — 3x+ Sculpted Racing Map)
// Single source of truth for bounds, spawns, terrain heightfield, curved splines,
// districts, buildings, spots, traffic signals, obstacles, NPCs, race courses,
// and meme stops.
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

export interface RoadSplineSpec {
  id: string;
  name: string;
  width: number;
  points: [number, number, number][];
  closed: boolean;
  hasCurbs: boolean;
  hasCenterLine: boolean;
  hasGuardrails: boolean;
  bankStrength: number;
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

export const HARBOR_CENTER = { x: 520, z: 455 } as const;
export const HARBOR_WATER_LEVEL = -0.35;

export const PLAYER_SPAWN = { x: -35.4, y: 1.2, z: 78 };
// Seated directly on central-s-curve inside HQ bounds, oriented straight toward m1 Gate 1/4 ([24, 0.14, 52])
export const VAN_SPAWN = {
  x: -32,
  y: 1.0,
  z: 78,
  yaw: Math.atan2(24 - -32, 52 - 78),
};

export const DISTRICTS: DistrictBounds[] = [
  { id: 'hq', name: 'Oops Express HQ', minX: -66, maxX: -8, minZ: 8, maxZ: 92 },
  { id: 'park', name: 'Oopsville Public Park', minX: -120, maxX: -67, minZ: 8, maxZ: 92 },
  { id: 'residential', name: 'Residential Neighbourhood', minX: -120, maxX: 56, minZ: -104, maxZ: -8 },
  { id: 'construction', name: 'Construction Zone', minX: 57, maxX: 124, minZ: -104, maxZ: -8 },
  { id: 'shopping', name: 'Shopping Street', minX: 8, maxX: 124, minZ: 8, maxZ: 48 },
  { id: 'parking', name: 'Town Parking Lot', minX: 8, maxX: 56, minZ: 49, maxZ: 92 },
  { id: 'garage', name: 'Garage & Upgrade Shop', minX: 57, maxX: 124, minZ: 49, maxZ: 92 },
  { id: 'docks', name: 'Harbor & Docks', minX: 185, maxX: 775, minZ: 130, maxZ: 735 },
  { id: 'hillside', name: 'Hillside Road & Villas', minX: -460, maxX: -165, minZ: -380, maxZ: -10 },
  { id: 'mountains', name: 'Oopsville Mountain Rim', minX: -780, maxX: 780, minZ: -750, maxZ: -381 },
];

// All roads are now Catmull-Rom curved splines; empty ROADS kept only for compatibility typing.
export const ROADS: RoadSegment[] = [];

export const ROAD_SPLINES: RoadSplineSpec[] = [
  {
    id: 'outer-ring',
    name: 'Grand Oopsville Outer Ring',
    width: 18,
    closed: true,
    hasCurbs: true,
    hasCenterLine: true,
    hasGuardrails: true,
    bankStrength: 0.08,
    points: [
      [-510, 7.5, -350],
      [0, 10.5, -470],
      [460, 6.0, -330],
      [560, 1.5, 0],
      [430, 0.5, 250],
      [175, 0.4, 435],
      [-185, 2.2, 425],
      [-455, 5.4, 235],
      [-540, 8.2, -65],
    ],
  },
  {
    id: 'hillside-switchbacks',
    name: 'Hillside Mountain Switchbacks',
    width: 13.5,
    closed: false,
    hasCurbs: true,
    hasCenterLine: true,
    hasGuardrails: true,
    bankStrength: 0.07,
    points: [
      [-164, 0.14, -24],
      [-232, 4.2, -68],
      [-182, 8.5, -135],
      [-268, 13.2, -198],
      [-208, 17.8, -268],
      [-325, 22.0, -315],
      [-385, 24.5, -260],
    ],
  },
  {
    id: 'central-s-curve',
    name: 'Central S-Curve Boulevard',
    width: 14,
    closed: false,
    hasCurbs: true,
    hasCenterLine: true,
    hasGuardrails: false,
    bankStrength: 0.04,
    points: [
      [-164, 0.14, 140],
      [-64, 0.14, 96],
      [24, 0.14, 52],
      [128, 0.14, 52],
      [164, 0.14, 108],
      [265, 0.35, 195],
      [370, 0.48, 228],
      [430, 0.5, 250],
    ],
  },
  {
    id: 'market-avenue-spline',
    name: 'Market & West Avenue',
    width: 14,
    closed: false,
    hasCurbs: true,
    hasCenterLine: true,
    hasGuardrails: false,
    bankStrength: 0.03,
    points: [
      [-164, 0.14, -24],
      [-115, 0.14, -4],
      [-32, 0.14, 2],
      [42, 0.14, -2],
      [115, 0.14, 4],
      [164, 0.14, -12],
    ],
  },
  {
    id: 'north-crescent-spline',
    name: 'North Residential Crescent',
    width: 13,
    closed: false,
    hasCurbs: true,
    hasCenterLine: true,
    hasGuardrails: false,
    bankStrength: 0.03,
    points: [
      [-164, 0.14, -24],
      [-152, 0.14, -128],
      [-72, 0.14, -148],
      [0, 0.14, -152],
      [82, 0.14, -146],
      [154, 0.14, -118],
      [164, 0.14, -12],
      [164, 0.14, 108],
    ],
  },
  {
    id: 'cross-park-spline',
    name: 'Central Park & Harbor Connector',
    width: 13,
    closed: false,
    hasCurbs: true,
    hasCenterLine: true,
    hasGuardrails: false,
    bankStrength: 0.03,
    points: [
      [0, 0.14, -152],
      [4, 0.14, -72],
      [-2, 0.14, 2],
      [-6, 0.14, 82],
      [0, 0.14, 146],
    ],
  },
];

// Precompute dense spline corridor segments so heightfield, colliders, and spawns share exact elevations.
interface SplineSegmentSample {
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
  for (const spec of ROAD_SPLINES) {
    const curve = new THREE.CatmullRomCurve3(
      spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      spec.closed
    );
    SPLINE_CURVES.set(spec.id, curve);
    const steps = spec.closed ? 120 : 80;
    const hw = spec.width * 0.5;
    let prev = curve.getPointAt(0);
    for (let i = 1; i <= steps; i++) {
      const curr = curve.getPointAt(i / steps);
      CORRIDOR_SEGMENTS.push({
        ax: prev.x,
        az: prev.z,
        ay: prev.y,
        bx: curr.x,
        bz: curr.z,
        by: curr.y,
        halfWidth: hw,
      });
      prev = curr;
    }
  }
})();

export function getRoadSplineCurve(id: string): THREE.CatmullRomCurve3 | undefined {
  return SPLINE_CURVES.get(id);
}

export function sampleSplinePoint(
  id: string,
  t: number
): { position: [number, number, number]; tangent: [number, number, number] } {
  const curve = SPLINE_CURVES.get(id);
  if (!curve) {
    return { position: [0, 0, 0], tangent: [0, 0, 1] };
  }
  const clamped = Math.max(0, Math.min(1, t));
  const pt = curve.getPointAt(clamped);
  const tan = curve.getTangentAt(clamped).normalize();
  return {
    position: [pt.x, pt.y, pt.z],
    tangent: [tan.x, tan.y, tan.z],
  };
}

function sampleRawTerrainHeight(x: number, z: number): number {
  // 1. Southeast Harbor & Coastline drop-off (y < -0.2 down to -4.2)
  const hdx = (x - HARBOR_CENTER.x) / 255;
  const hdz = (z - HARBOR_CENTER.z) / 245;
  const hDist = Math.hypot(hdx, hdz);
  if (hDist < 1.15) {
    const t = Math.max(0, Math.min(1, (1.15 - hDist) / 0.55));
    const smooth = t * t * (3 - 2 * t);
    return -4.2 * smooth;
  }

  // 2. Broad sculpted valley floor inside urban Oopsville & main boulevards
  const vx = Math.max(0, Math.abs(x) - 245);
  const vz = Math.max(0, Math.abs(z) - 230);
  const valleyOut = Math.hypot(vx, vz);
  if (valleyOut <= 0.01) return 0;

  const rimBlend = Math.min(1, valleyOut / 280);
  const smoothBlend = rimBlend * rimBlend * (3 - 2 * rimBlend);
  const gentleRamp = smoothBlend * smoothBlend;

  // Multi-octave deterministic ridge noise for surrounding mountain rim & foothills
  const n1 = Math.sin(x * 0.0085 + 0.65) * Math.cos(z * 0.0085 - 0.35);
  const n2 = Math.sin(x * 0.021 - z * 0.018 + 1.3) * 0.52;
  const n3 = Math.cos(x * 0.044 + z * 0.039) * 0.24;
  const ridge = Math.abs(n1 + n2) * 0.8 + 0.32 + n3;

  // Higher mountain rim in North / West / Hillside sectors
  const rimBoost = x < -150 || z < -150 ? 1.55 : 1.05;
  // Clear mountain rim completely along Southeast Harbor / S-curve corridor
  const seX = Math.max(0, Math.min(1, (x - 140) / 140));
  const seZ = Math.max(0, Math.min(1, (z - 40) / 140));
  const seFade = 1 - seX * seZ;

  return Math.max(0, (ridge * 28 * rimBoost + 14) * gentleRamp * seFade);
}

/**
 * Queries nearest road spline corridor and conforms surrounding terrain so
 * roads NEVER get buried by grass triangles and NEVER float in thin air.
 */
export function sampleTerrainHeight(x: number, z: number): number {
  const raw = sampleRawTerrainHeight(x, z);

  let bestDist = Infinity;
  let bestRoadY = 0;
  let bestHalfW = 7;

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
    }
  }

  // Keep flat urban valley at y = 0, while depressing elevated spline/hillside beds
  // slightly below the road ribbon across a wide shoulder so grass never pokes through.
  const targetBedY = raw === 0 && bestRoadY <= 0.16 ? 0 : bestRoadY - 0.30;
  const flatShoulder = bestHalfW + 9.0;
  const blendWidth = 28.0;
  if (bestDist <= flatShoulder) {
    return targetBedY;
  }
  if (bestDist < flatShoulder + blendWidth) {
    const t = (bestDist - flatShoulder) / blendWidth;
    const smoothT = t * t * (3 - 2 * t);
    return targetBedY * (1 - smoothT) + raw * smoothT;
  }

  return raw;
}

/**
 * Exact drivable/walkable surface height (returns spline deck elevation when on a road corridor,
 * or conformed terrain height elsewhere) so props, checkpoints, NPCs, and obstacles sit flush.
 */
export function getSurfaceHeightAt(x: number, z: number): number {
  let bestDist = Infinity;
  let bestRoadY = 0;
  let bestHalfW = 0;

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
    }
  }

  if (bestDist <= bestHalfW + 0.8) {
    return bestRoadY;
  }
  return Math.max(0, sampleTerrainHeight(x, z));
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
}

export function sampleSplineSurface(x: number, z: number): SplineSurfaceSample {
  let bestDist = Infinity;
  let bestRoadY = 0;
  let bestHalfW = 7;
  let closestX = x;
  let closestZ = z;
  let tangentX = 0;
  let tangentZ = 1;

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
  };
}

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'oops-hq',
    label: 'Oops Express HQ',
    district: 'hq',
    x: -42,
    z: 50,
    width: 22,
    height: 8.6,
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
    x: -90,
    z: -38,
    width: 12,
    height: 5.4,
    depth: 10,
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
    x: -40,
    z: -38,
    width: 12,
    height: 5.6,
    depth: 10,
    wallColor: '#D7ECFA',
    roofColor: '#4E9ED8',
    roofStyle: 'hipped',
    doorSide: 'south',
    houseNumber: '12',
    hasPorch: true,
    hasGarageWing: true,
  },
  {
    id: 'house-13',
    label: 'House #13',
    district: 'residential',
    x: -66,
    z: -76,
    width: 13,
    height: 5.8,
    depth: 10,
    wallColor: '#F9D5DF',
    roofColor: '#9C528B',
    roofStyle: 'gable',
    doorSide: 'north',
    houseNumber: '13',
    hasPorch: true,
    hasBalcony: true,
    hasChimney: true,
  },
  {
    id: 'house-14',
    label: 'House #14',
    district: 'residential',
    x: 36,
    z: -38,
    width: 12,
    height: 5.4,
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
    x: 36,
    z: -76,
    width: 12,
    height: 5.8,
    depth: 10,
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
    x: -365,
    y: sampleTerrainHeight(-365, -242),
    z: -242,
    width: 14,
    height: 6.2,
    depth: 11,
    wallColor: '#FFF3E0',
    roofColor: '#3E7CB1',
    roofStyle: 'hipped',
    doorSide: 'east',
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
    x: 28,
    z: 24,
    width: 14,
    height: 6.2,
    depth: 10,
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
    x: 62,
    z: 24,
    width: 14,
    height: 6.8,
    depth: 10,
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
    x: 96,
    z: 24,
    width: 13,
    height: 5.8,
    depth: 10,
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
    x: 92,
    z: 84,
    width: 20,
    height: 7.2,
    depth: 14,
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
    x: 315,
    y: Math.max(0, sampleTerrainHeight(315, 268)),
    z: 268,
    width: 24,
    height: 8.8,
    depth: 15,
    wallColor: '#CBD5E1',
    roofColor: '#1E3A5F',
    roofStyle: 'gable',
    doorSide: 'west',
    awningColor: '#F59E0B',
    signText: 'HARBOR DOCKS',
    hasGarageWing: true,
  },
  {
    id: 'mountain-chalet',
    label: 'Summit Pine Chalet',
    district: 'mountains',
    x: -415,
    y: sampleTerrainHeight(-415, -420),
    z: -420,
    width: 15,
    height: 6.4,
    depth: 12,
    wallColor: '#E7D3B0',
    roofColor: '#7C2D12',
    roofStyle: 'gable',
    doorSide: 'south',
    houseNumber: '24',
    hasPorch: true,
    hasBalcony: true,
    hasChimney: true,
  },
];

export const PICKUP_POINTS: ZoneSpot[] = [
  { id: 'pickup-hq', label: 'HQ Loading Dock', district: 'hq', x: -26, y: 0.15, z: 30.5 },
  { id: 'pickup-bakery', label: 'Bakery Counter', district: 'shopping', x: 28, y: 0.15, z: 14 },
  { id: 'pickup-tech', label: 'Tech Shop Backroom', district: 'shopping', x: 62, y: 0.15, z: 14 },
  { id: 'pickup-construction', label: 'Site Supply Drop', district: 'construction', x: 80, y: 0.15, z: -48 },
];

export const CUSTOMER_DESTINATIONS: ZoneSpot[] = [
  { id: 'dest-house-11', label: 'House #11 Porch', district: 'residential', x: -90, y: 0.15, z: -24 },
  { id: 'dest-house-12', label: 'House #12 Porch', district: 'residential', x: -40, y: 0.15, z: -24 },
  { id: 'dest-house-13', label: 'House #13 Porch', district: 'residential', x: -66, y: 0.15, z: -90 },
  { id: 'dest-house-14', label: 'House #14 Porch', district: 'residential', x: 36, y: 0.15, z: -24 },
  { id: 'dest-house-15', label: 'House #15 Porch', district: 'residential', x: 36, y: 0.15, z: -90 },
  {
    id: 'dest-house-16',
    label: 'Hillside Villa #16',
    district: 'hillside',
    x: -350,
    y: getSurfaceHeightAt(-350, -242) + 0.15,
    z: -242,
  },
  { id: 'dest-garage', label: 'Garage Bay', district: 'garage', x: 74, y: 0.15, z: 84 },
  { id: 'dest-cafe', label: 'Bean Spill Cafe', district: 'shopping', x: 96, y: 0.15, z: 14 },
  { id: 'dest-park', label: 'Park Fountain', district: 'park', x: -92, y: 0.15, z: 54 },
  {
    id: 'dest-docks',
    label: 'Harbor Docks Bay',
    district: 'docks',
    x: 294,
    y: getSurfaceHeightAt(294, 268) + 0.15,
    z: 268,
  },
  {
    id: 'dest-mountain',
    label: 'Summit Chalet Deck',
    district: 'mountains',
    x: -415,
    y: getSurfaceHeightAt(-415, -402) + 0.15,
    z: -402,
  },
];

export function getDistrictNameAt(x: number, z: number): string {
  for (const d of DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
      return d.name;
    }
  }
  return 'Oopsville Streets';
}

// ============================================================================
// Cycling Traffic Signals (7 Intersections)
// ============================================================================

export const TRAFFIC_SIGNALS: TrafficSignalSpec[] = [
  { id: 'sig-central-main', position: [10, getSurfaceHeightAt(10, 10), 10], yaw: 0, cycleSec: 12, phaseOffsetSec: 0, crosswalkWidth: 14 },
  { id: 'sig-west-main', position: [-156, getSurfaceHeightAt(-156, -16), -16], yaw: Math.PI / 2, cycleSec: 12, phaseOffsetSec: 3, crosswalkWidth: 12 },
  { id: 'sig-east-main', position: [156, getSurfaceHeightAt(156, -4), -4], yaw: -Math.PI / 2, cycleSec: 12, phaseOffsetSec: 6, crosswalkWidth: 12 },
  { id: 'sig-north-central', position: [8, getSurfaceHeightAt(8, -144), -144], yaw: Math.PI, cycleSec: 14, phaseOffsetSec: 2, crosswalkWidth: 12 },
  { id: 'sig-south-central', position: [-12, getSurfaceHeightAt(-12, 138), 138], yaw: 0, cycleSec: 14, phaseOffsetSec: 7, crosswalkWidth: 12 },
  { id: 'sig-harbor-gate', position: [172, getSurfaceHeightAt(172, 104), 104], yaw: 0.45, cycleSec: 10, phaseOffsetSec: 1, crosswalkWidth: 14 },
  { id: 'sig-hillside-entry', position: [-156, getSurfaceHeightAt(-156, -32), -32], yaw: Math.PI / 2, cycleSec: 11, phaseOffsetSec: 5, crosswalkWidth: 12 },
];

// ============================================================================
// Collision-Synced Obstacles (All 7 Types)
// ============================================================================

export const OBSTACLE_LAYOUTS: ObstacleLayoutSpec[] = [
  {
    id: 'obs-cone-1',
    type: 'cone_chicane',
    position: [52, getSurfaceHeightAt(52, 52), 52],
    yaw: 0.25,
    width: 3.4,
    length: 6.0,
    nearMissRadius: 4.8,
    boostReward: 10,
    speedPenalty: 0.78,
  },
  {
    id: 'obs-barrier-1',
    type: 'jersey_barrier',
    position: [98, getSurfaceHeightAt(98, 52), 52],
    yaw: 0.1,
    width: 3.2,
    length: 1.1,
    nearMissRadius: 4.6,
    boostReward: 12,
    speedPenalty: 0.55,
  },
  {
    id: 'obs-bump-1',
    type: 'speed_bump',
    position: [0, getSurfaceHeightAt(0, -48), -48],
    yaw: 0,
    width: 9.0,
    length: 1.4,
    nearMissRadius: 4.2,
    boostReward: 6,
    speedPenalty: 0.85,
  },
  {
    id: 'obs-ramp-1',
    type: 'jump_ramp',
    position: [-84, getSurfaceHeightAt(-84, 106), 106],
    yaw: -0.5,
    width: 5.4,
    length: 6.0,
    nearMissRadius: 5.5,
    boostReward: 18,
    speedPenalty: 1.12,
  },
  {
    id: 'obs-puddle-1',
    type: 'puddle_slick',
    position: [152, getSurfaceHeightAt(152, -72), -72],
    yaw: 0.2,
    width: 6.2,
    length: 5.4,
    nearMissRadius: 5.0,
    boostReward: 10,
    speedPenalty: 0.74,
  },
  {
    id: 'obs-parked-1',
    type: 'parked_blocker',
    position: [-74, getSurfaceHeightAt(-74, 0), 0],
    yaw: Math.PI / 2,
    width: 2.3,
    length: 4.8,
    nearMissRadius: 4.8,
    boostReward: 14,
    speedPenalty: 0.5,
  },
  {
    id: 'obs-moving-1',
    type: 'moving_traffic',
    position: [164, getSurfaceHeightAt(164, -60), -60],
    patrolEnd: [164, getSurfaceHeightAt(164, 60), 60],
    yaw: 0,
    width: 2.2,
    length: 4.6,
    nearMissRadius: 5.2,
    boostReward: 16,
    speedPenalty: 0.55,
  },
  {
    id: 'obs-cone-2',
    type: 'cone_chicane',
    position: [-46, getSurfaceHeightAt(-46, -148), -148],
    yaw: 1.57,
    width: 3.6,
    length: 6.5,
    nearMissRadius: 5.0,
    boostReward: 10,
    speedPenalty: 0.78,
  },
  {
    id: 'obs-ramp-2',
    type: 'jump_ramp',
    position: [265, getSurfaceHeightAt(265, 195), 195],
    yaw: 0.85,
    width: 5.6,
    length: 6.4,
    nearMissRadius: 5.5,
    boostReward: 20,
    speedPenalty: 1.15,
  },
  {
    id: 'obs-puddle-2',
    type: 'puddle_slick',
    position: [430, getSurfaceHeightAt(430, 250), 250],
    yaw: -0.4,
    width: 7.0,
    length: 6.0,
    nearMissRadius: 5.5,
    boostReward: 12,
    speedPenalty: 0.72,
  },
];

// ============================================================================
// Town NPCs (Pedestrians, Chai Vendors, Traffic Marshals, Blocker Carts)
// ============================================================================

export const TOWN_NPCS: TownNpcSpec[] = [
  {
    id: 'ped-1',
    role: 'pedestrian',
    shirt: '#E07A5F',
    pants: '#3D405B',
    waypoints: [[-65, -10], [18, -10]],
    speed: 2.2,
    hornReactive: true,
  },
  {
    id: 'ped-2',
    role: 'pedestrian',
    shirt: '#81B29A',
    pants: '#2B2D42',
    hat: '#F5B942',
    waypoints: [[20, 10], [102, 10]],
    speed: 2.3,
    hornReactive: true,
  },
  {
    id: 'ped-3',
    role: 'pedestrian',
    shirt: '#F2CC8F',
    pants: '#3D405B',
    waypoints: [[-102, 26], [-80, 68]],
    speed: 2.0,
    hornReactive: true,
  },
  {
    id: 'chai-vendor-1',
    role: 'chai_vendor',
    shirt: '#D97706',
    pants: '#334155',
    hat: '#FEF08A',
    waypoints: [[-51.5, 14]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'chai-vendor-2',
    role: 'chai_vendor',
    shirt: '#B45309',
    pants: '#1E293B',
    hat: '#FDE047',
    waypoints: [[16.5, -108]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'marshal-hq',
    role: 'traffic_marshal',
    shirt: '#FACC15',
    pants: '#0F172A',
    hat: '#F8FAFC',
    waypoints: [[12, 12]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'marshal-hillside',
    role: 'traffic_marshal',
    shirt: '#84CC16',
    pants: '#1E293B',
    hat: '#FACC15',
    waypoints: [[-168, -28]],
    speed: 0,
    hornReactive: true,
  },
  {
    id: 'blocker-cart-1',
    role: 'blocker_cart',
    shirt: '#EC4899',
    pants: '#1F2937',
    hat: '#FDE047',
    waypoints: [[72, 16], [84, 16]],
    speed: 1.4,
    hornReactive: true,
  },
  {
    id: 'blocker-cart-2',
    role: 'blocker_cart',
    shirt: '#F97316',
    pants: '#374151',
    waypoints: [[-36, -4], [-22, -4]],
    speed: 1.3,
    hornReactive: true,
  },
];

// ============================================================================
// Race Courses & Checkpoints (Levels 1 - 12, spline & terrain conformed)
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

function cpOnSurface(
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  opts?: { isSectorSplit?: boolean; bonusTimeSec?: number; isBonusGate?: boolean }
): RaceCheckpointSpec {
  return {
    id,
    label,
    position: [x, getSurfaceHeightAt(x, z), z],
    radius,
    ...opts,
  };
}

export const RACE_COURSES: Record<string, RaceCourseSpec> = {
  m1: {
    missionId: 'm1',
    courseName: 'HQ -> Market Sprint',
    checkpoints: [
      cpOnSurface('m1-cp1', 'HQ Plaza Exit', 24, 52, 14, { isSectorSplit: true }),
      cpOnSurface('m1-cp2', 'Central Boulevard', 128, 52, 14),
      cpOnSurface('m1-cp3', 'Market Corner', 164, -12, 14, { isSectorSplit: true }),
      cpOnSurface('m1-cp4', 'Residential Approach', 42, -2, 14),
    ],
    bonusGates: [
      cpOnSurface('m1-bg1', '+4s Boulevard Boost', 76, 52, 10, { bonusTimeSec: 4, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 18,
  },
  m2: {
    missionId: 'm2',
    courseName: 'Fragile Glass Circuit',
    checkpoints: [
      cpOnSurface('m2-cp1', 'West Valley Entry', -164, -24, 12, { isSectorSplit: true }),
      cpOnSurface('m2-cp2', 'Switchback Alpha', -232, -68, 13),
      cpOnSurface('m2-cp3', 'Mid-Ridge Bend', -182, -135, 13, { isSectorSplit: true }),
      cpOnSurface('m2-cp4', 'Hillside Summit Turn', -268, -198, 14),
    ],
    bonusGates: [
      cpOnSurface('m2-bg1', '+5s Smooth Apex', -208, -268, 10, { bonusTimeSec: 5, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 22,
  },
  m3: {
    missionId: 'm3',
    courseName: 'Wrong Address Detour',
    checkpoints: [
      cpOnSurface('m3-cp1', 'HQ Launch Gate', 24, 52, 12, { isSectorSplit: true }),
      cpOnSurface('m3-cp2', 'East Market Turn', 128, 52, 12),
      cpOnSurface('m3-cp3', 'North Junction', 44, -68, 12, { isSectorSplit: true }),
    ],
    bonusGates: [
      cpOnSurface('m3-bg1', '+5s Courier Boost', 66, -34, 9, { bonusTimeSec: 5, isBonusGate: true }),
    ],
    detourAtCheckpointIndex: 1,
    detourCheckpoint: cpOnSurface('m3-detour', 'Wrong Address Reroute', -44, -64, 13, {
      bonusTimeSec: 6,
    }),
    finalStretchRemainingSec: 22,
  },
  m4: {
    missionId: 'm4',
    courseName: 'Wrong Address Bakery Dash',
    checkpoints: [
      cpOnSurface('m4-cp1', 'Bakery Avenue', 42, -2, 12, { isSectorSplit: true }),
      cpOnSurface('m4-cp2', 'North Market', -22, -48, 12),
      cpOnSurface('m4-cp3', 'House #11 Gate', -82, -24, 12, { isSectorSplit: true }),
    ],
    bonusGates: [
      cpOnSurface('m4-bg1', '+5s Parkside Cut', -74, 34, 9, { bonusTimeSec: 5, isBonusGate: true }),
    ],
    detourAtCheckpointIndex: 2,
    detourCheckpoint: cpOnSurface('m4-detour', 'Park Fountain Reroute', -92, 54, 13, {
      bonusTimeSec: 6,
    }),
    finalStretchRemainingSec: 22,
  },
  m5: {
    missionId: 'm5',
    courseName: 'Construction Iron Dash',
    checkpoints: [
      cpOnSurface('m5-cp1', 'Site Exit', 82, -32, 12, { isSectorSplit: true }),
      cpOnSurface('m5-cp2', 'East Arterial', 164, -12, 12),
      cpOnSurface('m5-cp3', 'Shopping Strip', 115, 4, 12, { isSectorSplit: true }),
    ],
    bonusGates: [
      cpOnSurface('m5-bg1', '+5s Steel Shortcut', 96, 8, 9, { bonusTimeSec: 5, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 18,
  },
  m6: {
    missionId: 'm6',
    courseName: 'Mystery Crate Time Attack',
    checkpoints: [
      cpOnSurface('m6-cp1', 'West Boulevard', -115, -4, 12, { isSectorSplit: true }),
      cpOnSurface('m6-cp2', 'West Crescent Turn', -152, -128, 13),
      cpOnSurface('m6-cp3', 'North Ridge', -72, -148, 13, { isSectorSplit: true }),
      cpOnSurface('m6-cp4', 'House #15 Approach', 28, -110, 12),
    ],
    bonusGates: [
      cpOnSurface('m6-bg1', '+6s North Apex', 0, -152, 9, { bonusTimeSec: 6, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 22,
  },
  m7: {
    missionId: 'm7',
    courseName: 'Cake Emergency Sprint',
    checkpoints: [
      cpOnSurface('m7-cp1', 'Bakery Launch', 42, -2, 12, { isSectorSplit: true }),
      cpOnSurface('m7-cp2', 'Central Cross', 4, -72, 12),
      cpOnSurface('m7-cp3', 'North Alley', -14, -108, 12, { isSectorSplit: true }),
      cpOnSurface('m7-cp4', 'Frosting Chicane', -56, -98, 12),
    ],
    bonusGates: [
      cpOnSurface('m7-bg1', '+5s Velvet Apex', -32, -62, 9, { bonusTimeSec: 5, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 20,
  },
  m8: {
    missionId: 'm8',
    courseName: 'Grand Oopsville Finale',
    checkpoints: [
      cpOnSurface('m8-cp1', 'Construction Launch', 96, -32, 12, { isSectorSplit: true }),
      cpOnSurface('m8-cp2', 'East Harbor Bend', 164, 108, 13),
      cpOnSurface('m8-cp3', 'South Causeway', -64, 96, 13, { isSectorSplit: true }),
      cpOnSurface('m8-cp4', 'Hillside Switchback', -232, -68, 14),
      cpOnSurface('m8-cp5', 'Summit Ridge', -325, -315, 14, { isSectorSplit: true }),
    ],
    bonusGates: [
      cpOnSurface('m8-bg1', '+5s Boulevard Boost', 24, 52, 9, { bonusTimeSec: 5, isBonusGate: true }),
      cpOnSurface('m8-bg2', '+6s Ridge Cut', -268, -198, 10, { bonusTimeSec: 6, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 25,
  },
  m9: {
    missionId: 'm9',
    courseName: 'Harbor Coastline Curve',
    checkpoints: [
      cpOnSurface('m9-cp1', 'Harbor Approach', 164, 108, 13, { isSectorSplit: true }),
      cpOnSurface('m9-cp2', 'Coastline Sweeper', 265, 195, 14),
      cpOnSurface('m9-cp3', 'Harbor Outer Turn', 430, 250, 15, { isSectorSplit: true }),
      cpOnSurface('m9-cp4', 'East Straight Return', 154, -118, 13),
    ],
    bonusGates: [
      cpOnSurface('m9-bg1', '+5s Coastline Apex', 370, 228, 10, { bonusTimeSec: 5, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 22,
  },
  m10: {
    missionId: 'm10',
    courseName: 'Mountain Switchback Pass',
    checkpoints: [
      cpOnSurface('m10-cp1', 'Foothill Entry', -164, -24, 13, { isSectorSplit: true }),
      cpOnSurface('m10-cp2', 'Switchback 1', -232, -68, 14),
      cpOnSurface('m10-cp3', 'Switchback 2', -268, -198, 14, { isSectorSplit: true }),
      cpOnSurface('m10-cp4', 'Summit Look-off', -325, -315, 15),
    ],
    bonusGates: [
      cpOnSurface('m10-bg1', '+6s Alpine Boost', -208, -268, 10, { bonusTimeSec: 6, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 25,
  },
  m11: {
    missionId: 'm11',
    courseName: 'Grand Ring North Sweeper',
    checkpoints: [
      cpOnSurface('m11-cp1', 'East Ring Entry', 560, 0, 16, { isSectorSplit: true }),
      cpOnSurface('m11-cp2', 'Northeast Rim', 460, -330, 16),
      cpOnSurface('m11-cp3', 'North Ridge Crest', 0, -470, 16, { isSectorSplit: true }),
      cpOnSurface('m11-cp4', 'North Valley Return', 0, -152, 13),
    ],
    bonusGates: [
      cpOnSurface('m11-bg1', '+6s Ridge Draft', 220, -400, 11, { bonusTimeSec: 6, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 24,
  },
  m12: {
    missionId: 'm12',
    courseName: 'Grand Oopsville Championship',
    checkpoints: [
      cpOnSurface('m12-cp1', 'HQ Plaza Exit', 24, 52, 13, { isSectorSplit: true }),
      cpOnSurface('m12-cp2', 'Harbor Coastline', 370, 228, 15),
      cpOnSurface('m12-cp3', 'East Outer Ring', 560, 0, 16, { isSectorSplit: true }),
      cpOnSurface('m12-cp4', 'North Alpine Crest', 0, -470, 16),
      cpOnSurface('m12-cp5', 'West Mountain Rim', -510, -350, 16, { isSectorSplit: true }),
      cpOnSurface('m12-cp6', 'Summit Switchback', -325, -315, 15),
    ],
    bonusGates: [
      cpOnSurface('m12-bg1', '+6s Harbor Apex', 430, 250, 11, { bonusTimeSec: 6, isBonusGate: true }),
      cpOnSurface('m12-bg2', '+6s Mountain Crest', -268, -198, 10, { bonusTimeSec: 6, isBonusGate: true }),
    ],
    finalStretchRemainingSec: 30,
  },
};

export function getRaceCourseForMission(missionId: string): RaceCourseSpec {
  return RACE_COURSES[missionId] ?? RACE_COURSES.m1!;
}

// ============================================================================
// Meme Stops & Modular Subpath-Safe Audio Slot Manifest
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
  timeBonusSec: number;
  boostBonus: number;
  cargoBounce: number;
  color: string;
}

export const MEME_STOPS: MemeStopSpec[] = [
  {
    id: 'meme-tea-1',
    type: 'tea_break',
    label: 'Roadside Chai Stall',
    bannerText: 'CHAI BREAK! Driver slowed for cutting chai (-speed, +2s)',
    position: [-58, getSurfaceHeightAt(-58, 12), 12],
    radius: 5.2,
    speedMultiplier: 0.45,
    durationSec: 2.2,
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
    position: [128, getSurfaceHeightAt(128, -22), -22],
    radius: 5.0,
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
    position: [92, getSurfaceHeightAt(92, 62), 62],
    radius: 5.8,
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
    position: [-84, getSurfaceHeightAt(-84, -148), -148],
    radius: 5.4,
    speedMultiplier: 0.7,
    durationSec: 1.0,
    timeBonusSec: 0,
    boostBonus: 0,
    cargoBounce: 1.15,
    color: '#475569',
  },
  {
    id: 'meme-tea-2',
    type: 'tea_break',
    label: 'Hillside Chai Tapri',
    bannerText: 'MOUNTAIN CHAI! +3s & +18 Boost',
    position: [-232, getSurfaceHeightAt(-232, -68), -68],
    radius: 5.6,
    speedMultiplier: 0.52,
    durationSec: 2.0,
    timeBonusSec: 3,
    boostBonus: 18,
    cargoBounce: 0.1,
    color: '#F59E0B',
  },
  {
    id: 'meme-petrol-2',
    type: 'petrol_stop',
    label: 'Harbor Fuel Bay',
    bannerText: 'HARBOR FUEL! +40 Boost & +4s',
    position: [265, getSurfaceHeightAt(265, 195), 195],
    radius: 6.2,
    speedMultiplier: 0.85,
    durationSec: 1.1,
    timeBonusSec: 4,
    boostBonus: 40,
    cargoBounce: 0.05,
    color: '#10B981',
  },
];

export function resolveMemeAudioUrl(slotId: MemeAudioSlotId, baseUrl?: string): string {
  const slot = MEME_AUDIO_SLOTS[slotId];
  if (!baseUrl) {
    return slot.relativePath;
  }
  const file = slot.relativePath.replace(/^\.\//, '');
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}${file}`;
}
