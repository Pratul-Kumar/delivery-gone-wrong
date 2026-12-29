import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../../src/data/missions';

describe('Missions (World Deleted)', () => {
  it('keeps mission definitions intact', () => {
    expect(MISSIONS.length).toBeGreaterThanOrEqual(8);
  });
});
