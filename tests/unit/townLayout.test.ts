import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  CUSTOMER_DESTINATIONS,
  DISTRICTS,
  PICKUP_POINTS,
  PLAYER_SPAWN,
  ROADS,
  TOWN_BOUNDS,
  VAN_SPAWN,
  getDistrictNameAt,
} from '../../src/data/townLayout';

describe('Oopsville Town Layout', () => {
  it('contains all core districts, expanded bounds, and non-overlapping buildings with clearance', () => {
    expect(DISTRICTS.length).toBeGreaterThanOrEqual(8);
    expect(PICKUP_POINTS.length).toBeGreaterThanOrEqual(4);
    expect(CUSTOMER_DESTINATIONS.length).toBeGreaterThanOrEqual(6);

    // Expanded Oopsville footprint (>= 350m x 350m)
    expect(TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX).toBeGreaterThanOrEqual(350);
    expect(TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ).toBeGreaterThanOrEqual(350);

    // Wider drivable lanes (>= 12m)
    for (const r of ROADS) {
      const laneWidth = r.axis === 'x' ? r.length : r.width;
      expect(laneWidth).toBeGreaterThanOrEqual(12);
    }

    const minBuildingGap = 4.0;
    for (let i = 0; i < BUILDINGS.length; i++) {
      const a = BUILDINGS[i]!;
      expect(a.x - a.width / 2).toBeGreaterThan(TOWN_BOUNDS.minX);
      expect(a.x + a.width / 2).toBeLessThan(TOWN_BOUNDS.maxX);
      expect(a.z - a.depth / 2).toBeGreaterThan(TOWN_BOUNDS.minZ);
      expect(a.z + a.depth / 2).toBeLessThan(TOWN_BOUNDS.maxZ);

      for (let j = i + 1; j < BUILDINGS.length; j++) {
        const b = BUILDINGS[j]!;
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 + minBuildingGap;
        const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + minBuildingGap;
        expect(overlapX && overlapZ).toBe(false);
      }
    }
  });

  it('places player and van spawns inside Oops Express HQ bounds and town limits', () => {
    expect(PLAYER_SPAWN.x).toBeGreaterThan(TOWN_BOUNDS.minX);
    expect(PLAYER_SPAWN.x).toBeLessThan(TOWN_BOUNDS.maxX);
    expect(VAN_SPAWN.x).toBeGreaterThan(TOWN_BOUNDS.minX);
    expect(VAN_SPAWN.x).toBeLessThan(TOWN_BOUNDS.maxX);
    expect(getDistrictNameAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z)).toBe('Oops Express HQ');
    expect(getDistrictNameAt(VAN_SPAWN.x, VAN_SPAWN.z)).toBe('Oops Express HQ');
  });

  it('keeps all pickup points and customer destinations inside bounds and clear of building colliders', () => {
    const spots = [...PICKUP_POINTS, ...CUSTOMER_DESTINATIONS];
    for (const s of spots) {
      expect(s.x).toBeGreaterThan(TOWN_BOUNDS.minX);
      expect(s.x).toBeLessThan(TOWN_BOUNDS.maxX);
      expect(s.z).toBeGreaterThan(TOWN_BOUNDS.minZ);
      expect(s.z).toBeLessThan(TOWN_BOUNDS.maxZ);
      for (const b of BUILDINGS) {
        const insideX = Math.abs(s.x - b.x) < b.width / 2 + 2.0;
        const insideZ = Math.abs(s.z - b.z) < b.depth / 2 + 2.0;
        expect(insideX && insideZ).toBe(false);
      }
    }
  });
});
