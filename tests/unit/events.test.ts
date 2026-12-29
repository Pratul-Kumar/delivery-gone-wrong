import { describe, expect, it } from 'vitest';
import { OBSTACLE_LAYOUTS } from '../../src/data/townLayout';
import { MEME_STOPS } from '../../src/data/memeStops';

describe('Obstacles & Meme Stops Integrity', () => {
  it('defines obstacle layouts and meme stops cleanly', () => {
    expect(OBSTACLE_LAYOUTS.length).toBeGreaterThanOrEqual(7);
    expect(MEME_STOPS.length).toBeGreaterThanOrEqual(4);
    for (const o of OBSTACLE_LAYOUTS) {
      expect(o.nearMissRadius).toBeGreaterThan(1);
    }
  });
});
