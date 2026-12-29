import { describe, it, expect } from 'vitest';
import { MissionManager } from '../../src/game/missions/MissionManager';

describe('Race Courses (World Deleted)', () => {
  it('has clean empty MissionManager', () => {
    const mm = new MissionManager();
    expect(mm.getActiveMission()).toBeNull();
  });
});
