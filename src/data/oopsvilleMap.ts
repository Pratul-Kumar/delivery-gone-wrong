// ============================================================================
// Oopsville Unified Map File (Bounds, Districts, Roads, Buildings, Spots,
// Race Courses, Checkpoints, Bonus Gates, Meme Stops & Audio Slot Manifests)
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
  roofStyle: 'flat' | 'gable';
  doorSide: 'north' | 'south' | 'east' | 'west';
  awningColor?: string;
  houseNumber?: string;
  signText?: string;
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

export const TOWN_BOUNDS = {
  minX: -260,
  maxX: 260,
  minZ: -250,
  maxZ: 245,
} as const;

export const PLAYER_SPAWN = { x: -23.4, y: 1.2, z: 28 };
export const VAN_SPAWN = { x: -20, y: 1.0, z: 28 };

export const DISTRICTS: DistrictBounds[] = [
  { id: 'hillside', name: 'Hillside Road & Villas', minX: -256, maxX: -170, minZ: -240, maxZ: -10 },
  { id: 'hq', name: 'Oops Express HQ', minX: -66, maxX: -8, minZ: 8, maxZ: 92 },
  { id: 'park', name: 'Oopsville Public Park', minX: -116, maxX: -67, minZ: 8, maxZ: 92 },
  { id: 'residential', name: 'Residential Neighbourhood', minX: -116, maxX: 56, minZ: -100, maxZ: -8 },
  { id: 'construction', name: 'Construction Zone', minX: 57, maxX: 116, minZ: -100, maxZ: -8 },
  { id: 'shopping', name: 'Shopping Street', minX: 8, maxX: 116, minZ: 8, maxZ: 48 },
  { id: 'parking', name: 'Town Parking Lot', minX: 8, maxX: 56, minZ: 49, maxZ: 92 },
  { id: 'garage', name: 'Garage & Upgrade Shop', minX: 57, maxX: 116, minZ: 49, maxZ: 92 },
];

export const ROADS: RoadSegment[] = [
  { id: 'main-ave', x: 0, z: 0, width: 420, length: 14, axis: 'x', hasCenterLine: true },
  { id: 'central-st', x: 0, z: 0, width: 14, length: 340, axis: 'z', hasCenterLine: true },
  { id: 'north-loop', x: 0, z: -148, width: 344, length: 12, axis: 'x', hasCenterLine: true },
  { id: 'south-loop', x: 0, z: 140, width: 344, length: 12, axis: 'x', hasCenterLine: true },
  { id: 'west-st', x: -164, z: -4, width: 12, length: 300, axis: 'z', hasCenterLine: true },
  { id: 'east-st', x: 164, z: -4, width: 12, length: 300, axis: 'z', hasCenterLine: true },
];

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
    roofStyle: 'gable',
    doorSide: 'south',
    houseNumber: '12',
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
  },
  {
    id: 'house-14',
    label: 'House #14',
    district: 'residential',
    x: 30,
    z: -38,
    width: 12,
    height: 5.4,
    depth: 10,
    wallColor: '#DFF2C8',
    roofColor: '#568D5B',
    roofStyle: 'gable',
    doorSide: 'south',
    houseNumber: '14',
  },
  {
    id: 'house-15',
    label: 'House #15',
    district: 'residential',
    x: 30,
    z: -76,
    width: 12,
    height: 5.8,
    depth: 10,
    wallColor: '#FFE5B4',
    roofColor: '#C86442',
    roofStyle: 'gable',
    doorSide: 'north',
    houseNumber: '15',
  },
  {
    id: 'house-16-hillside',
    label: 'Hillside Villa #16',
    district: 'hillside',
    x: -172,
    y: 9.0,
    z: -154,
    width: 14,
    height: 6.0,
    depth: 11,
    wallColor: '#FFF3E0',
    roofColor: '#3E7CB1',
    roofStyle: 'gable',
    doorSide: 'east',
    houseNumber: '16',
  },
  {
    id: 'shop-bakery',
    label: 'Crust & Chaos Bakery',
    district: 'shopping',
    x: 28,
    z: 30,
    width: 14,
    height: 6.2,
    depth: 10,
    wallColor: '#FCE3B4',
    roofColor: '#D67D51',
    roofStyle: 'flat',
    doorSide: 'north',
    awningColor: '#F16B59',
    signText: 'BAKERY',
  },
  {
    id: 'shop-electronics',
    label: 'Sparky Electronics',
    district: 'shopping',
    x: 62,
    z: 30,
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
    z: 30,
    width: 13,
    height: 5.8,
    depth: 10,
    wallColor: '#EADBC8',
    roofColor: '#6D4C3D',
    roofStyle: 'flat',
    doorSide: 'north',
    awningColor: '#50C878',
    signText: 'CAFE',
  },
  {
    id: 'garage-shop',
    label: 'Wrench & Duct Tape Garage',
    district: 'garage',
    x: 92,
    z: 74,
    width: 20,
    height: 7.2,
    depth: 14,
    wallColor: '#43505E',
    roofColor: '#F5B942',
    roofStyle: 'flat',
    doorSide: 'west',
    awningColor: '#F5B942',
    signText: 'GARAGE',
  },
];

export const PICKUP_POINTS: ZoneSpot[] = [
  { id: 'pickup-hq', label: 'HQ Loading Dock', district: 'hq', x: -26, y: 0.15, z: 30.5 },
  { id: 'pickup-bakery', label: 'Bakery Counter', district: 'shopping', x: 28, y: 0.15, z: 18 },
  { id: 'pickup-tech', label: 'Tech Shop Backroom', district: 'shopping', x: 62, y: 0.15, z: 18 },
  { id: 'pickup-construction', label: 'Site Supply Drop', district: 'construction', x: 80, y: 0.15, z: -48 },
];

export const CUSTOMER_DESTINATIONS: ZoneSpot[] = [
  { id: 'dest-house-11', label: 'House #11 Porch', district: 'residential', x: -90, y: 0.15, z: -24 },
  { id: 'dest-house-12', label: 'House #12 Porch', district: 'residential', x: -40, y: 0.15, z: -24 },
  { id: 'dest-house-13', label: 'House #13 Porch', district: 'residential', x: -66, y: 0.15, z: -90 },
  { id: 'dest-house-14', label: 'House #14 Porch', district: 'residential', x: 30, y: 0.15, z: -24 },
  { id: 'dest-house-15', label: 'House #15 Porch', district: 'residential', x: 30, y: 0.15, z: -90 },
  { id: 'dest-house-16', label: 'Hillside Villa #16', district: 'hillside', x: -158, y: 9.15, z: -154 },
  { id: 'dest-park', label: 'Park Fountain Plaza', district: 'park', x: -92, y: 0.15, z: 62 },
  { id: 'dest-cafe', label: 'Bean Spill Cafe Patio', district: 'shopping', x: 96, y: 0.15, z: 18 },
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
// Race Courses & Checkpoints (Levels 1 - 12)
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
    courseName: 'HQ -> Market Sprint',
    checkpoints: [
      { id: 'm1-cp1', label: 'HQ Exit Gate', position: [12, 0, 46], radius: 11, isSectorSplit: true },
      { id: 'm1-cp2', label: 'Central Boulevard', position: [38, 0, 22], radius: 11 },
      { id: 'm1-cp3', label: 'Market Corner', position: [56, 0, -18], radius: 11, isSectorSplit: true },
      { id: 'm1-cp4', label: 'Bakery Approach', position: [32, 0, -42], radius: 12 },
    ],
    bonusGates: [
      { id: 'm1-bg1', label: '+4s Alley Shortcut', position: [24, 0, 34], radius: 8, bonusTimeSec: 4, isBonusGate: true },
    ],
    finalStretchRemainingSec: 18,
  },
  m2: {
    missionId: 'm2',
    courseName: 'Fragile Glass Circuit',
    checkpoints: [
      { id: 'm2-cp1', label: 'Bakery Turn', position: [32, 0, -32], radius: 11, isSectorSplit: true },
      { id: 'm2-cp2', label: 'North Ring', position: [-18, 0, -64], radius: 11 },
      { id: 'm2-cp3', label: 'Town Square', position: [-68, 0, -24], radius: 11, isSectorSplit: true },
      { id: 'm2-cp4', label: 'Glassworks Lane', position: [-88, 0, 24], radius: 12 },
    ],
    bonusGates: [
      { id: 'm2-bg1', label: '+5s Smooth Apex', position: [-42, 0, -48], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 20,
  },
  m3: {
    missionId: 'm3',
    courseName: 'Wrong Address Detour',
    checkpoints: [
      { id: 'm3-cp1', label: 'Depot Straight', position: [28, 0, 12], radius: 11, isSectorSplit: true },
      { id: 'm3-cp2', label: 'East Market', position: [74, 0, -12], radius: 11 },
      { id: 'm3-cp3', label: 'North Junction', position: [44, 0, -68], radius: 11, isSectorSplit: true },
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
