import { describe, expect, it } from 'vitest';
import {
  computePlayerModifiers,
  computeVanStatsFromUpgrades,
  getNextUpgradeCost,
  tryPurchaseUpgrade,
} from '../../src/data/upgrades';
import { DEFAULT_VAN_STATS } from '../../src/game/vehicle/VanVehicle';

describe('Garage Economy & Upgrade Modifiers', () => {
  it('prevents purchases without sufficient money and blocks maxed tiers', () => {
    const poor = tryPurchaseUpgrade(100, {}, 'engine');
    expect(poor.ok).toBe(false);
    expect(poor.money).toBe(100);

    const buy1 = tryPurchaseUpgrade(500, {}, 'straps');
    expect(buy1.ok).toBe(true);
    expect(buy1.money).toBe(200);
    expect(getNextUpgradeCost(buy1.levels, 'straps')).toBeNull();

    const buyMaxed = tryPurchaseUpgrade(999, buy1.levels, 'straps');
    expect(buyMaxed.ok).toBe(false);
  });

  it('computes meaningful vehicle and player upgrade stat effects', () => {
    const van = computeVanStatsFromUpgrades({ engine: 2, tyres: 1, brakes: 1 });
    expect(van.engineForce).toBeGreaterThan(DEFAULT_VAN_STATS.engineForce * 1.4);
    expect(van.sideFriction).toBeGreaterThan(DEFAULT_VAN_STATS.sideFriction);
    expect(van.brakeForce).toBeGreaterThan(DEFAULT_VAN_STATS.brakeForce);

    const mods = computePlayerModifiers({ shoes: 1, gloves: 1, scanner: 1, straps: 1, chassis: 1 });
    expect(mods.walkSpeedMultiplier).toBe(1.25);
    expect(mods.carryWeightBonus).toBe(1.3);
    expect(mods.hasScanner).toBe(true);
    expect(mods.hasStraps).toBe(true);
    expect(mods.cargoImpactDamping).toBe(0.75);
  });
});
