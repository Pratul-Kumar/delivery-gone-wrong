import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  CUSTOMER_DESTINATIONS,
  DISTRICTS,
  OBSTACLE_LAYOUTS,
  PICKUP_POINTS,
  PLAYER_SPAWN,
  ROADS,
  ROAD_SPLINES,
  TOWN_BOUNDS,
  TOWN_NPCS,
  TRAFFIC_SIGNALS,
  VAN_SPAWN,
  getDistrictNameAt,
  getSurfaceHeightAt,
  sampleTerrainHeight,
} from '../../src/data/townLayout';

describe('Oopsville Town Layout', () => {
  it('contains all 10 districts, 3x+ bounds, splines, traffic signals, obstacles, NPCs, and non-overlapping buildings', () => {
    expect(DISTRICTS.length).toBeGreaterThanOrEqual(10);
    expect(PICKUP_POINTS.length).toBeGreaterThanOrEqual(4);
    expect(CUSTOMER_DESTINATIONS.length).toBeGreaterThanOrEqual(8);
    expect(ROAD_SPLINES.length).toBeGreaterThanOrEqual(3);
    expect(TRAFFIC_SIGNALS.length).toBe(7);
    expect(TOWN_NPCS.length).toBeGreaterThanOrEqual(6);

    const npcRoles = new Set(TOWN_NPCS.map((n) => n.role));
    expect(npcRoles.has('pedestrian')).toBe(true);
    expect(npcRoles.has('chai_vendor')).toBe(true);
    expect(npcRoles.has('traffic_marshal')).toBe(true);
    expect(npcRoles.has('blocker_cart')).toBe(true);

    const obsTypes = new Set(OBSTACLE_LAYOUTS.map((o) => o.type));
    expect(obsTypes.has('cone_chicane')).toBe(true);
    expect(obsTypes.has('jersey_barrier')).toBe(true);
    expect(obsTypes.has('speed_bump')).toBe(true);
    expect(obsTypes.has('jump_ramp')).toBe(true);
    expect(obsTypes.has('puddle_slick')).toBe(true);
    expect(obsTypes.has('parked_blocker')).toBe(true);
    expect(obsTypes.has('moving_traffic')).toBe(true);

    // 3x+ Oopsville bounds (-780..780 X, -750..740 Z)
    expect(TOWN_BOUNDS.minX).toBe(-780);
    expect(TOWN_BOUNDS.maxX).toBe(780);
    expect(TOWN_BOUNDS.minZ).toBe(-750);
    expect(TOWN_BOUNDS.maxZ).toBe(740);

    // Deterministic heightfield: flat urban core, coastal harbor drop-off, elevated mountains
    expect(sampleTerrainHeight(0, 0)).toBe(0);
    expect(sampleTerrainHeight(520, 455)).toBeLessThan(-0.2);
    expect(sampleTerrainHeight(-560, -560)).toBeGreaterThan(12);
    expect(getSurfaceHeightAt(-232, -68)).toBeGreaterThan(3);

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
