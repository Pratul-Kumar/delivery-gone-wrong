import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/missions';
import { MEME_AUDIO_SLOTS, MEME_STOPS, resolveMemeAudioUrl } from '../../src/data/memeStops';
import { RACE_COURSES, getRaceCourseForMission } from '../../src/data/raceCourses';
import { MissionManager } from '../../src/game/missions/MissionManager';

describe('Race Courses, Meme Stops & Detours', () => {
  it('defines race courses for all 12 missions with spline ids', () => {
    for (const m of MISSIONS) {
      const course = getRaceCourseForMission(m.id);
      expect(course.missionId).toBe(m.id);
      expect(course.splineId.length).toBeGreaterThan(0);
      expect(course.checkpoints.length).toBeGreaterThanOrEqual(3);
      expect(RACE_COURSES[m.id]).toBeDefined();
    }
  });

  it('defines all meme stops and subpath-safe audio slots', () => {
    const types = new Set(MEME_STOPS.map((s) => s.type));
    expect(types.has('tea_break')).toBe(true);
    expect(types.has('khaini_break')).toBe(true);
    expect(types.has('petrol_stop')).toBe(true);
    expect(types.has('pothole_patch')).toBe(true);

    expect(resolveMemeAudioUrl('final_stretch')).toContain('audio/final_stretch.mp3');
    expect(MEME_AUDIO_SLOTS.finish.fallbackType).toBe('synth');
    expect(MEME_AUDIO_SLOTS.dnf.fallbackType).toBe('synth');
  });

  it('advances checkpoints, triggers bonus gates, M3 detour, and timeout DNF', () => {
    const mm = new MissionManager();
    const started = mm.startMission('m3');
    expect(started).not.toBeNull();
    const cp1 = started!.course.checkpoints[0]!;
    const bg1 = started!.course.bonusGates[0]!;
    const ev1 = mm.step(1, cp1.position, 100, 100);
    expect(ev1.checkpointReached?.id).toBe(cp1.id);
    const evBg = mm.step(1, bg1.position, 100, 100);
    expect(evBg.bonusGateReached?.id).toBe(bg1.id);

    const cp2 = started!.course.checkpoints[1]!;
    const cp3 = started!.course.checkpoints[2]!;
    mm.step(1, cp2.position, 100, 100);
    const ev3 = mm.step(1, cp3.position, 100, 100);
    expect(ev3.checkpointReached?.id).toBe(cp3.id);
    expect(mm.isDetourPending()).toBe(true);

    const timeoutEv = mm.step(500, [0, 0, 0], 100, 100);
    expect(timeoutEv.timedOut?.dnfReason).toContain('TIME EXPIRED');
    expect(timeoutEv.timedOut?.rating).toBe('F');
  });
});
