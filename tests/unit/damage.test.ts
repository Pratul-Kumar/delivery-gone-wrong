import { describe, expect, it } from 'vitest';
import { PACKAGE_SPECS } from '../../src/data/packages';
import { computeImpactDamage, computeTiltDamage } from '../../src/game/physics/ImpactDamageSystem';

describe('Package Impact & Tilt Damage System', () => {
  it('ignores minor impacts below threshold and applies cooldown gating', () => {
    const fragile = PACKAGE_SPECS.fragile;
    const minor = computeImpactDamage(5, fragile, 0, 1000);
    expect(minor.accepted).toBe(false);
    expect(minor.damage).toBe(0);

    const hit1 = computeImpactDamage(22, fragile, 0, 1000);
    expect(hit1.accepted).toBe(true);
    expect(hit1.damage).toBeGreaterThan(10);

    // Within 250ms cooldown -> ignored so resting contact cannot drain HP per frame
    const hit2 = computeImpactDamage(25, fragile, 1000, 1120);
    expect(hit2.accepted).toBe(false);
    expect(hit2.damage).toBe(0);

    // After cooldown -> accepted
    const hit3 = computeImpactDamage(22, fragile, 1000, 1300);
    expect(hit3.accepted).toBe(true);
  });

  it('applies tilt damage only to tilt-sensitive food packages past 35 deg', () => {
    const cake = PACKAGE_SPECS.food;
    const box = PACKAGE_SPECS.cardboard;

    expect(computeTiltDamage(0.95, 0.5, cake)).toBe(0);
    expect(computeTiltDamage(0.4, 0.5, cake)).toBeGreaterThan(0);
    expect(computeTiltDamage(0.2, 0.5, box)).toBe(0);
  });
});
