import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/missions';
import { CUSTOMER_DESTINATIONS, PICKUP_POINTS } from '../../src/data/townLayout';
import { evaluateDelivery, scoreToRating } from '../../src/game/missions/ScoringEngine';

describe('Missions & Scoring Engine', () => {
  it('defines 12 valid missions referencing real pickup and destination spots', () => {
    expect(MISSIONS).toHaveLength(12);
    const pickupIds = new Set(PICKUP_POINTS.map((p) => p.id));
    const destIds = new Set(CUSTOMER_DESTINATIONS.map((d) => d.id));

    for (const m of MISSIONS) {
      expect(pickupIds.has(m.pickupId)).toBe(true);
      expect(destIds.has(m.destinationId)).toBe(true);
      if (m.redirectDestinationId) {
        expect(destIds.has(m.redirectDestinationId)).toBe(true);
      }
    }
  });

  it('scores flawless fast delivery as S and failed/destroyed delivery as F', () => {
    const m1 = MISSIONS[0]!;
    const perfect = evaluateDelivery({
      mission: m1,
      completed: true,
      timeTakenSec: 12,
      hpRemaining: 100,
      maxHp: 100,
      majorImpacts: 0,
    });
    expect(perfect.rating).toBe('S');
    expect(perfect.score).toBeGreaterThanOrEqual(95);
    expect(perfect.moneyEarned).toBeGreaterThan(m1.rewardCoins);

    const destroyed = evaluateDelivery({
      mission: m1,
      completed: false,
      failureReason: 'destroyed',
      timeTakenSec: 40,
      hpRemaining: 0,
      maxHp: 100,
      majorImpacts: 4,
    });
    expect(destroyed.rating).toBe('F');
    expect(destroyed.moneyEarned).toBe(0);
    expect(scoreToRating(86)).toBe('A');
    expect(scoreToRating(72)).toBe('B');
    expect(scoreToRating(55)).toBe('C');
  });
});
