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
  minX: -105,
  maxX: 105,
  minZ: -100,
  maxZ: 95,
} as const;

export const PLAYER_SPAWN = { x: -13.4, y: 1.2, z: 16 };
export const VAN_SPAWN = { x: -10, y: 1.0, z: 16 };

export const DISTRICTS: DistrictBounds[] = [
  { id: 'hillside', name: 'Hillside Road & Villas', minX: -105, maxX: -68, minZ: -95, maxZ: -5 },
  { id: 'hq', name: 'Oops Express HQ', minX: -36, maxX: -4, minZ: 6, maxZ: 46 },
  { id: 'park', name: 'Oopsville Public Park', minX: -62, maxX: -37, minZ: 6, maxZ: 46 },
  { id: 'residential', name: 'Residential Neighbourhood', minX: -62, maxX: 28, minZ: -52, maxZ: -6 },
  { id: 'construction', name: 'Construction Zone', minX: 29, maxX: 62, minZ: -52, maxZ: -6 },
  { id: 'shopping', name: 'Shopping Street', minX: 6, maxX: 62, minZ: 6, maxZ: 28 },
  { id: 'parking', name: 'Town Parking Lot', minX: 6, maxX: 29, minZ: 29, maxZ: 46 },
  { id: 'garage', name: 'Garage & Upgrade Shop', minX: 30, maxX: 62, minZ: 29, maxZ: 46 },
];

export const ROADS: RoadSegment[] = [
  { id: 'main-ave', x: 0, z: 0, width: 160, length: 9, axis: 'x', hasCenterLine: true },
  { id: 'central-st', x: 0, z: 0, width: 9, length: 132, axis: 'z', hasCenterLine: true },
  { id: 'north-loop', x: 0, z: -56, width: 138, length: 8, axis: 'x', hasCenterLine: true },
  { id: 'south-loop', x: 0, z: 51, width: 138, length: 8, axis: 'x', hasCenterLine: true },
  { id: 'west-st', x: -65, z: -2, width: 8, length: 114, axis: 'z', hasCenterLine: true },
  { id: 'east-st', x: 65, z: -2, width: 8, length: 114, axis: 'z', hasCenterLine: true },
];

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'oops-hq',
    label: 'Oops Express HQ',
    district: 'hq',
    x: -24,
    z: 27,
    width: 15,
    height: 7.2,
    depth: 12,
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
    x: -48,
    z: -22,
    width: 9,
    height: 4.8,
    depth: 8,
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
    x: -24,
    z: -22,
    width: 9,
    height: 5.0,
    depth: 8,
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
    x: -36,
    z: -41,
    width: 10,
    height: 5.2,
    depth: 8,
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
    x: 16,
    z: -22,
    width: 9,
    height: 4.9,
    depth: 8,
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
    x: 16,
    z: -41,
    width: 9,
    height: 5.2,
    depth: 8,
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
    x: -88,
    y: 6.0,
    z: -62,
    width: 11,
    height: 5.4,
    depth: 9,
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
    x: 17,
    z: 16,
    width: 10,
    height: 5.6,
    depth: 8,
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
    x: 34,
    z: 16,
    width: 10,
    height: 6.0,
    depth: 8,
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
    x: 51,
    z: 16,
    width: 9,
    height: 5.2,
    depth: 8,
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
    x: 46,
    z: 38,
    width: 14,
    height: 6.2,
    depth: 10,
    wallColor: '#43505E',
    roofColor: '#F5B942',
    roofStyle: 'flat',
    doorSide: 'west',
    awningColor: '#F5B942',
    signText: 'GARAGE',
  },
];

export const PICKUP_POINTS: ZoneSpot[] = [
  { id: 'pickup-hq', label: 'HQ Loading Dock', district: 'hq', x: -16, y: 0.15, z: 18.5 },
  { id: 'pickup-bakery', label: 'Bakery Counter', district: 'shopping', x: 17, y: 0.15, z: 10 },
  { id: 'pickup-tech', label: 'Tech Shop Backroom', district: 'shopping', x: 34, y: 0.15, z: 10 },
  { id: 'pickup-construction', label: 'Site Supply Drop', district: 'construction', x: 44, y: 0.15, z: -26 },
];

export const CUSTOMER_DESTINATIONS: ZoneSpot[] = [
  { id: 'dest-house-11', label: 'House #11 Porch', district: 'residential', x: -48, y: 0.15, z: -15 },
  { id: 'dest-house-12', label: 'House #12 Porch', district: 'residential', x: -24, y: 0.15, z: -15 },
  { id: 'dest-house-13', label: 'House #13 Porch', district: 'residential', x: -36, y: 0.15, z: -48 },
  { id: 'dest-house-14', label: 'House #14 Porch', district: 'residential', x: 16, y: 0.15, z: -15 },
  { id: 'dest-house-15', label: 'House #15 Porch', district: 'residential', x: 16, y: 0.15, z: -48 },
  { id: 'dest-house-16', label: 'Hillside Villa #16', district: 'hillside', x: -79, y: 6.15, z: -62 },
  { id: 'dest-park', label: 'Park Fountain Plaza', district: 'park', x: -49, y: 0.15, z: 28 },
  { id: 'dest-cafe', label: 'Bean Spill Cafe Patio', district: 'shopping', x: 51, y: 0.15, z: 10 },
];

export function getDistrictNameAt(x: number, z: number): string {
  for (const d of DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
      return d.name;
    }
  }
  return 'Oopsville Streets';
}
