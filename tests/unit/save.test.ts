import { describe, expect, it } from 'vitest';
import { createDefaultSave, sanitizeSaveData } from '../../src/persistence/SaveSchema';

describe('IndexedDB Save Schema & Sanitization', () => {
  it('creates valid defaults and recovers safely from corrupt or partial saves', () => {
    const def = createDefaultSave('high', false);
    expect(def.money).toBe(500);
    expect(def.unlockedMissionIds).toEqual(['m1']);

    expect(sanitizeSaveData(null, 'medium', true).money).toBe(500);
    expect(sanitizeSaveData('corrupt-string', 'medium', true).settings.quality).toBe('medium');

    const partial = sanitizeSaveData(
      {
        money: -999,
        unlockedMissionIds: ['m2', 123],
        bestRatings: { m1: 'S', bad: 'ZZZ' },
        upgrades: { engine: 2, bogus: -5 },
        settings: { quality: 'ultra', audio: { muted: true, sfxVolume: 5 } },
      },
      'high',
      false
    );

    expect(partial.money).toBe(500);
    expect(partial.unlockedMissionIds).toEqual(['m1', 'm2']);
    expect(partial.bestRatings).toEqual({ m1: 'S' });
    expect(partial.upgrades).toEqual({ engine: 2 });
    expect(partial.settings.quality).toBe('high');
    expect(partial.settings.audio.muted).toBe(true);
    expect(partial.settings.audio.sfxVolume).toBe(1);
  });
});
