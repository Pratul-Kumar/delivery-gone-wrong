import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/missions';
import { MEME_AUDIO_SLOTS, MEME_STOPS, resolveMemeAudioUrl } from '../../src/data/memeStops';
import { RACE_COURSES, getRaceCourseForMission } from '../../src/data/raceCourses';
import { MissionManager } from '../../src/game/missions/MissionManager';
import { evaluateDelivery } from '../../src/game/missions/ScoringEngine';

describe('race courses, meme stops, and DNF scoring', () => {
  it('defines a race course with checkpoints for every mission', () => {
    for (const m of MISSIONS) {
      const course = getRaceCourseForMission(m.id);
      expect(course.missionId).toBe(m.id);
      expect(course.checkpoints.length).toBeGreaterThanOrEqual(3);
      expect(RACE_COURSES[m.id]).toBeDefined();
    }
  });

  it('defines all meme stops and audio slot fallbacks', () => {
    const types = new Set(MEME_STOPS.map((s) => s.type));
    expect(types.has('tea_break')).toBe(true);
    expect(types.has('khaini_break')).toBe(true);
    expect(types.has('petrol_stop')).toBe(true);
    expect(types.has('pothole_patch')).toBe(true);

    expect(resolveMemeAudioUrl('final_stretch')).toBe('./audio/final_stretch.mp3');
    expect(resolveMemeAudioUrl('final_stretch', '/delivery-gone-wrong/')).toBe(
      '/delivery-gone-wrong/audio/final_stretch.mp3'
    );
    expect(resolveMemeAudioUrl('final_stretch', '/')).toBe('/audio/final_stretch.mp3');
    expect(MEME_AUDIO_SLOTS.finish.fallbackType).toBe('synth');
    expect(MEME_AUDIO_SLOTS.dnf.fallbackType).toBe('synth');
  });

  it('advances checkpoints, triggers M3 detour, adds bonus gate time, and triggers DNF on timeout', () => {
    const mm = new MissionManager();
    const started = mm.startMission('m3');
    expect(started).not.toBeNull();
    const cp1 = started!.course.checkpoints[0]!;
    const cp2 = started!.course.checkpoints[1]!;
    const bg1 = started!.course.bonusGates[0]!;

    const ev1 = mm.step(1.0, cp1.position, 100, 100);
    expect(ev1.checkpointReached?.id).toBe(cp1.id);

    const ev2 = mm.step(1.0, cp2.position, 100, 100);
    expect(ev2.checkpointReached?.id).toBe(cp2.id);
    // M3 Wrong Address detour should now be active
    expect(mm.getCurrentCheckpointSpec()?.id).toBe('m3-detour');

    const beforeBg = mm.getHud(100, 100, 'Box')!.timeRemainingSec;
    const evBg = mm.step(0.5, bg1.position, 100, 100);
    expect(evBg.bonusGateReached?.id).toBe(bg1.id);
    const afterBg = mm.getHud(100, 100, 'Box')!.timeRemainingSec;
    expect(afterBg).toBeGreaterThan(beforeBg);

    const timeoutEv = mm.step(999, [0, 0, 0], 100, 100);
    expect(timeoutEv.timedOut?.completed).toBe(false);
    expect(timeoutEv.timedOut?.rating).toBe('F');
    expect(timeoutEv.timedOut?.dnfReason).toContain('TIME EXPIRED');
  });

  it('scores completed runs with combo bonus and DNF runs with 0 payout', () => {
    const m1 = MISSIONS[0]!;
    const win = evaluateDelivery({
      mission: m1,
      completed: true,
      timeTakenSec: 35,
      hpRemaining: 95,
      maxHp: 100,
      majorImpacts: 0,
      bestCombo: 4,
    });
    expect(win.completed).toBe(true);
    expect(win.rating).toBe('S');
    expect(win.moneyEarned).toBeGreaterThan(m1.rewardCoins);

    const dnf = evaluateDelivery({
      mission: m1,
      completed: false,
      failureReason: 'destroyed',
      timeTakenSec: 22,
      hpRemaining: 0,
      maxHp: 100,
      majorImpacts: 3,
    });
    expect(dnf.completed).toBe(false);
    expect(dnf.moneyEarned).toBe(0);
    expect(dnf.dnfReason).toBe('CARGO DESTROYED (DNF)');
  });
});
