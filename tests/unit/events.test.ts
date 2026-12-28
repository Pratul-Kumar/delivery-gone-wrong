import { describe, expect, it } from 'vitest';
import {
  COMEDY_EVENT_TABLE,
  selectWeightedEvent,
  type ComedyEventId,
} from '../../src/game/events/ComedyEventManager';

describe('Random Comedy Event System', () => {
  it('filters by context and respects per-event cooldowns', () => {
    const last = new Map<ComedyEventId, number>();

    // On foot with empty cargo should never return driving-only events
    for (let i = 0; i < 15; i++) {
      const picked = selectWeightedEvent(
        COMEDY_EVENT_TABLE,
        100,
        last,
        { driving: false, hasCargo: false },
        () => i / 15
      );
      expect(picked).not.toBeNull();
      expect(picked?.requiresDriving).not.toBe(true);
    }

    // Putting all events on cooldown returns null
    for (const c of COMEDY_EVENT_TABLE) {
      last.set(c.id, 95);
    }
    const none = selectWeightedEvent(COMEDY_EVENT_TABLE, 100, last, {
      driving: true,
      hasCargo: true,
    });
    expect(none).toBeNull();
  });
});
