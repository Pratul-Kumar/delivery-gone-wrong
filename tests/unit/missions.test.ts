import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/missions';
import { CUSTOMER_DESTINATIONS, PICKUP_POINTS } from '../../src/data/townLayout';
import { evaluateDelivery } from '../../src/game/missions/ScoringEngine';

describe('Missions & Scoring Engine', () => {
  it('defines 12 valid missions referencing real pickup and destination spots', () => {
    const pickupIds = new Set(PICKUP_POINTS.map((p) => p.id));
    const destIds = new Set(CUSTOMER_DESTINATIONS.map((d) => d.id));
    expect(MISSIONS.length).toBe(12);
    for (const m of MISSIONS) {
      expect(pickupIds.has(m.pickupId)).toBe(true);
      expect(destIds.has(m.destinationId)).toBe(true);
      if (m.redirectDestinationId) {
        expect(destIds.has(m.redirectDestinationId)).toBe(true);
      }
    }
  });

  it('scores flawless fast delivery as S and failed delivery as F', () => {
    const m = MISSIONS[0]!;
    const perfect = evaluateDelivery({
      mission: m,
      completed: true,
      timeTakenSec: m.timeLimitSec * 0.4,
      hpRemaining: 100,
      maxHp: 100,
      majorImpacts: 0,
    });
    expect(perfect.rating).toBe('S');

    const failed = evaluateDelivery({
      mission: m,
      completed: false,
      failureReason: 'timeout',
      timeTakenSec: m.timeLimitSec,
      hpRemaining: 40,
      maxHp: 100,
      majorImpacts: 3,
    });
    expect(failed.rating).toBe('F');
    expect(failed.moneyEarned).toBe(0);
  });
});
