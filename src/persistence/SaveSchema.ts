import type { UpgradeLevels } from '../data/upgrades';
import type { AudioSettings } from '../game/audio/SoundManager';
import type { QualityPreset } from '../game/core/GameTypes';
import type { DeliveryRating } from '../game/missions/ScoringEngine';

export interface SaveProfile {
  version: number;
  money: number;
  experience: number;
  reputation: number;
  unlockedMissionIds: string[];
  completedMissionIds: string[];
  bestRatings: Record<string, DeliveryRating>;
  upgrades: UpgradeLevels;
  tutorialSeen: boolean;
  settings: {
    quality: QualityPreset;
    showTouchControls: boolean;
    audio: AudioSettings;
  };
  updatedAt: number;
}

export function createDefaultSave(
  defaultQuality: QualityPreset,
  defaultTouch: boolean
): SaveProfile {
  return {
    version: 1,
    money: 500,
    experience: 0,
    reputation: 0,
    unlockedMissionIds: ['m1'],
    completedMissionIds: [],
    bestRatings: {},
    upgrades: {},
    tutorialSeen: false,
    settings: {
      quality: defaultQuality,
      showTouchControls: defaultTouch,
      audio: {
        muted: false,
        sfxVolume: 0.7,
        musicVolume: 0.35,
      },
    },
    updatedAt: Date.now(),
  };
}

export function sanitizeSaveData(
  raw: unknown,
  defaultQuality: QualityPreset,
  defaultTouch: boolean
): SaveProfile {
  const fallback = createDefaultSave(defaultQuality, defaultTouch);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const money = typeof obj.money === 'number' && Number.isFinite(obj.money) && obj.money >= 0
    ? Math.round(obj.money)
    : fallback.money;
  const experience =
    typeof obj.experience === 'number' && Number.isFinite(obj.experience) && obj.experience >= 0
      ? Math.round(obj.experience)
      : fallback.experience;
  const reputation =
    typeof obj.reputation === 'number' && Number.isFinite(obj.reputation) && obj.reputation >= 0
      ? Math.round(obj.reputation)
      : fallback.reputation;

  const unlockedMissionIds = Array.isArray(obj.unlockedMissionIds)
    ? Array.from(
        new Set([
          'm1',
          ...obj.unlockedMissionIds.filter((x): x is string => typeof x === 'string'),
        ])
      )
    : fallback.unlockedMissionIds;

  const completedMissionIds = Array.isArray(obj.completedMissionIds)
    ? Array.from(
        new Set(obj.completedMissionIds.filter((x): x is string => typeof x === 'string'))
      )
    : fallback.completedMissionIds;

  const bestRatings: Record<string, DeliveryRating> = {};
  if (obj.bestRatings && typeof obj.bestRatings === 'object') {
    for (const [k, v] of Object.entries(obj.bestRatings)) {
      if (v === 'S' || v === 'A' || v === 'B' || v === 'C' || v === 'F') {
        bestRatings[k] = v;
      }
    }
  }

  const upgrades: UpgradeLevels = {};
  if (obj.upgrades && typeof obj.upgrades === 'object') {
    for (const [k, v] of Object.entries(obj.upgrades)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        (upgrades as Record<string, number>)[k] = Math.floor(v);
      }
    }
  }

  const rawSettings = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Record<string, unknown>;
  const quality =
    rawSettings.quality === 'low' ||
    rawSettings.quality === 'medium' ||
    rawSettings.quality === 'high'
      ? rawSettings.quality
      : fallback.settings.quality;
  const showTouchControls =
    typeof rawSettings.showTouchControls === 'boolean'
      ? rawSettings.showTouchControls
      : fallback.settings.showTouchControls;

  const rawAudio = (rawSettings.audio && typeof rawSettings.audio === 'object'
    ? rawSettings.audio
    : {}) as Record<string, unknown>;
  const audio: AudioSettings = {
    muted: typeof rawAudio.muted === 'boolean' ? rawAudio.muted : fallback.settings.audio.muted,
    sfxVolume:
      typeof rawAudio.sfxVolume === 'number'
        ? Math.max(0, Math.min(1, rawAudio.sfxVolume))
        : fallback.settings.audio.sfxVolume,
    musicVolume:
      typeof rawAudio.musicVolume === 'number'
        ? Math.max(0, Math.min(1, rawAudio.musicVolume))
        : fallback.settings.audio.musicVolume,
  };

  return {
    version: 1,
    money,
    experience,
    reputation,
    unlockedMissionIds,
    completedMissionIds,
    bestRatings,
    upgrades,
    tutorialSeen: Boolean(obj.tutorialSeen),
    settings: {
      quality,
      showTouchControls,
      audio,
    },
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}
