export type PackageTypeId =
  | 'cardboard'
  | 'fragile'
  | 'heavy'
  | 'oversized'
  | 'food'
  | 'mystery';

export interface PackageSpec {
  type: PackageTypeId;
  name: string;
  massKg: number;
  width: number;
  height: number;
  depth: number;
  fragility: number;
  impactThreshold: number;
  maxHp: number;
  baseValue: number;
  carrySpeedFactor: number;
  throwPowerFactor: number;
  tiltSensitive: boolean;
  wobbles: boolean;
  primaryColor: string;
  accentColor: string;
  decalText: string;
}

export const PACKAGE_SPECS: Record<PackageTypeId, PackageSpec> = {
  cardboard: {
    type: 'cardboard',
    name: 'Standard Cardboard Box',
    massKg: 4,
    width: 0.56,
    height: 0.46,
    depth: 0.56,
    fragility: 1.0,
    impactThreshold: 14,
    maxHp: 100,
    baseValue: 100,
    carrySpeedFactor: 0.94,
    throwPowerFactor: 1.0,
    tiltSensitive: false,
    wobbles: false,
    primaryColor: '#C89B63',
    accentColor: '#E5C69B',
    decalText: 'OOPS',
  },
  fragile: {
    type: 'fragile',
    name: 'Fragile Glassware',
    massKg: 5,
    width: 0.52,
    height: 0.52,
    depth: 0.52,
    fragility: 2.5,
    impactThreshold: 8,
    maxHp: 100,
    baseValue: 180,
    carrySpeedFactor: 0.9,
    throwPowerFactor: 0.85,
    tiltSensitive: false,
    wobbles: false,
    primaryColor: '#D4A373',
    accentColor: '#F16B59',
    decalText: 'FRAGILE',
  },
  heavy: {
    type: 'heavy',
    name: 'Heavy Iron Crate',
    massKg: 22,
    width: 0.64,
    height: 0.58,
    depth: 0.64,
    fragility: 0.7,
    impactThreshold: 20,
    maxHp: 120,
    baseValue: 160,
    carrySpeedFactor: 0.68,
    throwPowerFactor: 0.55,
    tiltSensitive: false,
    wobbles: false,
    primaryColor: '#5B6770',
    accentColor: '#F5B942',
    decalText: 'HEAVY',
  },
  oversized: {
    type: 'oversized',
    name: 'Oversized Flatpack Sofa',
    massKg: 16,
    width: 1.08,
    height: 0.72,
    depth: 0.82,
    fragility: 1.3,
    impactThreshold: 12,
    maxHp: 100,
    baseValue: 220,
    carrySpeedFactor: 0.72,
    throwPowerFactor: 0.5,
    tiltSensitive: false,
    wobbles: false,
    primaryColor: '#B5835A',
    accentColor: '#4E9ED8',
    decalText: 'XL BOX',
  },
  food: {
    type: 'food',
    name: 'Tiered Birthday Cake',
    massKg: 3,
    width: 0.48,
    height: 0.38,
    depth: 0.48,
    fragility: 2.0,
    impactThreshold: 9,
    maxHp: 100,
    baseValue: 190,
    carrySpeedFactor: 0.9,
    throwPowerFactor: 0.85,
    tiltSensitive: true,
    wobbles: false,
    primaryColor: '#FFF0F5',
    accentColor: '#F16B59',
    decalText: 'CAKE!',
  },
  mystery: {
    type: 'mystery',
    name: 'Suspicious Mystery Crate',
    massKg: 8,
    width: 0.56,
    height: 0.56,
    depth: 0.56,
    fragility: 1.8,
    impactThreshold: 10,
    maxHp: 100,
    baseValue: 260,
    carrySpeedFactor: 0.85,
    throwPowerFactor: 0.9,
    tiltSensitive: false,
    wobbles: true,
    primaryColor: '#5B4B8A',
    accentColor: '#F5B942',
    decalText: '???',
  },
};
