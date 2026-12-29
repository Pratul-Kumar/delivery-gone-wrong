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
