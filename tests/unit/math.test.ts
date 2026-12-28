import { describe, expect, it } from 'vitest';
import { clamp, damp, lerpAngle } from '../../src/utils/math';
import { packCollisionGroups, CollisionGroup } from '../../src/game/physics/CollisionGroups';

describe('Math & Collision Helpers', () => {
  it('clamps and damps values properly', () => {
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(-3, 0, 10)).toBe(0);
    const d = damp(0, 10, 10, 0.1);
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(10);
  });

  it('interpolates shortest angle wrap-around', () => {
    const a = lerpAngle(Math.PI * 0.95, -Math.PI * 0.95, 0.5);
    expect(Math.abs(a)).toBeGreaterThan(2.9);
  });

  it('packs 16-bit membership and filter into 32-bit Rapier interaction groups', () => {
    const packed = packCollisionGroups(CollisionGroup.PLAYER, CollisionGroup.WORLD_STATIC);
    expect((packed >>> 16) & 0xffff).toBe(CollisionGroup.PLAYER);
    expect(packed & 0xffff).toBe(CollisionGroup.WORLD_STATIC);
  });
});
