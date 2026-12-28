import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  CUSTOMER_DESTINATIONS,
  DISTRICTS,
  PICKUP_POINTS,
  PLAYER_SPAWN,
  TOWN_BOUNDS,
  getDistrictNameAt,
} from '../../src/data/townLayout';

describe('Oopsville Town Layout', () => {
  it('contains all core districts and non-overlapping buildings', () => {
    expect(DISTRICTS.length).toBeGreaterThanOrEqual(8);
    expect(PICKUP_POINTS.length).toBeGreaterThanOrEqual(4);
    expect(CUSTOMER_DESTINATIONS.length).toBeGreaterThanOrEqual(6);

    for (let i = 0; i < BUILDINGS.length; i++) {
      const a = BUILDINGS[i]!;
      for (let j = i + 1; j < BUILDINGS.length; j++) {
        const b = BUILDINGS[j]!;
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
        const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
        expect(overlapX && overlapZ).toBe(false);
      }
    }
  });

  it('places player spawn inside Oops Express HQ bounds and town limits', () => {
    expect(PLAYER_SPAWN.x).toBeGreaterThan(TOWN_BOUNDS.minX);
    expect(PLAYER_SPAWN.x).toBeLessThan(TOWN_BOUNDS.maxX);
    expect(getDistrictNameAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z)).toBe('Oops Express HQ');
  });

  it('keeps all pickup points and customer destinations clear of building colliders', () => {
    const spots = [...PICKUP_POINTS, ...CUSTOMER_DESTINATIONS];
    for (const s of spots) {
      for (const b of BUILDINGS) {
        const insideX = Math.abs(s.x - b.x) < b.width / 2 + 1.0;
        const insideZ = Math.abs(s.z - b.z) < b.depth / 2 + 1.0;
        expect(insideX && insideZ).toBe(false);
      }
    }
  });
});
