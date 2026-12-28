import type { MissionDef } from '../../data/missions';

export type DeliveryRating = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface DeliveryScoreInput {
  mission: MissionDef;
  completed: boolean;
  failureReason?: 'timeout' | 'destroyed' | 'abandoned';
  timeTakenSec: number;
  hpRemaining: number;
  maxHp: number;
  majorImpacts: number;
  bestCombo?: number;
  sectorSplitsSec?: number[];
}

export interface DeliveryResult {
  missionId: string;
  missionTitle: string;
  completed: boolean;
  score: number;
  rating: DeliveryRating;
  moneyEarned: number;
  reputationEarned: number;
  timeTakenSec: number;
  conditionPercent: number;
  specialMet: boolean;
  caption: string;
  dnfReason?: string;
  bestCombo?: number;
  sectorSplitsSec?: number[];
}

export function scoreToRating(score: number): DeliveryRating {
  if (score >= 92) return 'S';
  if (score >= 80) return 'A';
  if (score >= 66) return 'B';
  if (score >= 50) return 'C';
  if (score >= 30) return 'D';
  return 'F';
}

export function evaluateDelivery(input: DeliveryScoreInput): DeliveryResult {
  const {
    mission,
    completed,
    failureReason,
    timeTakenSec,
    hpRemaining,
    maxHp,
    majorImpacts,
    bestCombo = 1,
    sectorSplitsSec = [],
  } = input;

  const conditionRatio = maxHp > 0 ? Math.max(0, Math.min(1, hpRemaining / maxHp)) : 0;
  const conditionPercent = Math.round(conditionRatio * 100);

  if (!completed) {
    const dnfReason =
      failureReason === 'timeout'
        ? 'TIME EXPIRED (DNF)'
        : failureReason === 'destroyed'
          ? 'CARGO DESTROYED (DNF)'
          : 'RUN ABANDONED (DNF)';

    const caption =
      failureReason === 'timeout'
        ? 'DNF: The clock hit 00:00 before crossing the finish gate.'
        : failureReason === 'destroyed'
          ? 'DNF: The parcel disintegrated on the streets of Oopsville.'
          : 'DNF: You abandoned the time-attack run.';

    return {
      missionId: mission.id,
      missionTitle: mission.title,
      completed: false,
      score: 0,
      rating: 'F',
      moneyEarned: 0,
      reputationEarned: 0,
      timeTakenSec,
      conditionPercent,
      specialMet: false,
      caption,
      dnfReason,
      bestCombo,
      sectorSplitsSec,
    };
  }

  // Time score: 100 if <= 55% of timeLimitSec, scales down to 35 at 90% timeLimitSec
  const par = Math.max(10, mission.timeLimitSec * 0.72);
  const timeRatio = timeTakenSec / par;
  let timeScore = 100;
  if (timeRatio > 0.75) {
    timeScore = Math.max(15, 100 - (timeRatio - 0.75) * 140);
  }

  // Condition score: 0..100
  const conditionScore = conditionRatio * 100;

  // Special constraint
  let specialMet = true;
  if (mission.specialConditionText.toLowerCase().includes('impact') && majorImpacts > 0) {
    specialMet = false;
  }
  if (conditionPercent < 40) {
    specialMet = false;
  }

  const comboBonus = Math.min(8, Math.max(0, (bestCombo - 1) * 2));
  const rawScore = timeScore * 0.42 + conditionScore * 0.5 + (specialMet ? 8 : -10) + comboBonus;
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const rating = scoreToRating(score);

  const ratingMultipliers: Record<DeliveryRating, number> = {
    S: 1.4,
    A: 1.15,
    B: 1.0,
    C: 0.78,
    D: 0.52,
    F: 0.25,
  };

  const moneyEarned = Math.round(mission.rewardCoins * ratingMultipliers[rating]);
  const reputationEarned = Math.max(
    4,
    Math.round((score / 100) * 35 + (rating === 'S' ? 12 : 0))
  );

  const captions: Record<DeliveryRating, string> = {
    S: 'Legendary courier pace! Customers are cheering from the sidewalk.',
    A: 'Rapid, clean, and mostly upright. Management is impressed.',
    B: 'Solid time-attack run. Only a few questionable cornering moments.',
    C: 'Delivered in one piece-ish. The box has character now.',
    D: 'Technically delivered. The customer is calling their lawyer.',
    F: 'Barely crossed the line. Looks like it fell off a cliff twice.',
  };

  return {
    missionId: mission.id,
    missionTitle: mission.title,
    completed: true,
    score,
    rating,
    moneyEarned,
    reputationEarned,
    timeTakenSec,
    conditionPercent,
    specialMet,
    caption: captions[rating],
    bestCombo,
    sectorSplitsSec,
  };
}
