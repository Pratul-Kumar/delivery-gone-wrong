export interface VanStats {
  engineForce: number;
  maxSpeedMs: number;
  brakeForce: number;
  sideFriction: number;
  suspensionStiffness: number;
  steerSpeedFactor: number;
}

export const DEFAULT_VAN_STATS: VanStats = {
  engineForce: 1850,
  maxSpeedMs: 27,
  brakeForce: 52,
  sideFriction: 5.0,
  suspensionStiffness: 28,
  steerSpeedFactor: 1.0,
};

export type UpgradeId =
  | 'engine'
  | 'tyres'
  | 'suspension'
  | 'chassis'
  | 'cargo'
  | 'straps'
  | 'brakes'
  | 'handling'
  | 'shoes'
  | 'gloves'
  | 'scanner';

export type UpgradeCategory = 'vehicle' | 'character';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  category: UpgradeCategory;
  description: string;
  costs: number[];
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'engine',
    name: 'Turbo Delivery Engine',
    category: 'vehicle',
    description: 'Increases van acceleration and top speed for tight timers.',
    costs: [250, 500],
  },
  {
    id: 'tyres',
    name: 'All-Weather Grippy Tyres',
    category: 'vehicle',
    description: 'Boosts cornering traction and reduces spinouts.',
    costs: [200, 450],
  },
  {
    id: 'suspension',
    name: 'Cushioned Suspension',
    category: 'vehicle',
    description: 'Soaks up potholes and curbs to protect fragile cargo.',
    costs: [220, 480],
  },
  {
    id: 'chassis',
    name: 'Reinforced Bumper & Chassis',
    category: 'vehicle',
    description: 'Reduces impact shock transferred to cargo during crashes.',
    costs: [250],
  },
  {
    id: 'cargo',
    name: 'Organized Cargo Rack',
    category: 'vehicle',
    description: 'Stabilizes stacked parcels inside the rear bay.',
    costs: [350],
  },
  {
    id: 'straps',
    name: 'Bungee Package Straps',
    category: 'vehicle',
    description: 'Tethers loaded packages in the van during driving.',
    costs: [300],
  },
  {
    id: 'brakes',
    name: 'Ceramic Delivery Brakes',
    category: 'vehicle',
    description: 'Cuts stopping distance before crosswalks and cliff edges.',
    costs: [180, 380],
  },
  {
    id: 'handling',
    name: 'Power Steering Rack',
    category: 'vehicle',
    description: 'Improves high-speed steering responsiveness and control.',
    costs: [240],
  },
  {
    id: 'shoes',
    name: 'Courier Sprint Shoes',
    category: 'character',
    description: '+25% on-foot movement and sprint speed.',
    costs: [200],
  },
  {
    id: 'gloves',
    name: 'Heavy-Lifter Gloves',
    category: 'character',
    description: 'Carry heavy/oversized boxes faster and throw farther.',
    costs: [280],
  },
  {
    id: 'scanner',
    name: 'Address Verification Scanner',
    category: 'character',
    description: 'Detects Wrong Address redirects immediately on mission accept.',
    costs: [220],
  },
];

export type UpgradeLevels = Partial<Record<UpgradeId, number>>;

export function getUpgradeTier(levels: UpgradeLevels, id: UpgradeId): number {
  return levels[id] ?? 0;
}

export function getNextUpgradeCost(levels: UpgradeLevels, id: UpgradeId): number | null {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return null;
  const tier = getUpgradeTier(levels, id);
  return def.costs[tier] ?? null;
}

export function tryPurchaseUpgrade(
  money: number,
  levels: UpgradeLevels,
  id: UpgradeId
): { ok: boolean; money: number; levels: UpgradeLevels } {
  const cost = getNextUpgradeCost(levels, id);
  if (cost === null || money < cost) {
    return { ok: false, money, levels };
  }
  return {
    ok: true,
    money: money - cost,
    levels: {
      ...levels,
      [id]: getUpgradeTier(levels, id) + 1,
    },
  };
}

export function computeVanStatsFromUpgrades(levels: UpgradeLevels): VanStats {
  const eng = getUpgradeTier(levels, 'engine');
  const tyr = getUpgradeTier(levels, 'tyres');
  const sus = getUpgradeTier(levels, 'suspension');
  const brk = getUpgradeTier(levels, 'brakes');
  const hnd = getUpgradeTier(levels, 'handling');

  return {
    engineForce: DEFAULT_VAN_STATS.engineForce * (1 + eng * 0.22),
    maxSpeedMs: DEFAULT_VAN_STATS.maxSpeedMs + eng * 3.5,
    brakeForce: DEFAULT_VAN_STATS.brakeForce * (1 + brk * 0.35),
    sideFriction: DEFAULT_VAN_STATS.sideFriction * (1 + tyr * 0.28),
    suspensionStiffness: DEFAULT_VAN_STATS.suspensionStiffness * (1 + sus * 0.14),
    steerSpeedFactor: DEFAULT_VAN_STATS.steerSpeedFactor * (1 + hnd * 0.18),
  };
}

export interface PlayerUpgradeModifiers {
  walkSpeedMultiplier: number;
  carryWeightBonus: number;
  throwBonus: number;
  hasScanner: boolean;
  hasStraps: boolean;
  cargoImpactDamping: number;
}

export function computePlayerModifiers(levels: UpgradeLevels): PlayerUpgradeModifiers {
  const shoes = getUpgradeTier(levels, 'shoes') > 0;
  const gloves = getUpgradeTier(levels, 'gloves') > 0;
  const scanner = getUpgradeTier(levels, 'scanner') > 0;
  const straps = getUpgradeTier(levels, 'straps') > 0 || getUpgradeTier(levels, 'cargo') > 0;
  const chassis = getUpgradeTier(levels, 'chassis') > 0;

  return {
    walkSpeedMultiplier: shoes ? 1.25 : 1.0,
    carryWeightBonus: gloves ? 1.3 : 1.0,
    throwBonus: gloves ? 1.25 : 1.0,
    hasScanner: scanner,
    hasStraps: straps,
    cargoImpactDamping: chassis ? 0.75 : 1.0,
  };
}
