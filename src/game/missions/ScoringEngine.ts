import type { MissionDef } from '../../data/missions';
import { clamp } from '../../utils/math';

export type DeliveryRating = 'S' | 'A' | 'B' | 'C' | 'F';

export interface DeliveryScoreInput {
  mission: MissionDef;
  completed: boolean;
  failureReason?: 'timeout' | 'destroyed' | 'abandoned';
  timeTakenSec: number;
  hpRemaining: number;
  maxHp: number;
  majorImpacts: number;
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
}

export function evaluateDelivery(input: DeliveryScoreInput): DeliveryResult {
  const conditionPercent = Math.round(
    clamp((input.hpRemaining / Math.max(1, input.maxHp)) * 100, 0, 100)
  );

  if (!input.completed || input.hpRemaining <= 0) {
    const caption =
      input.failureReason === 'timeout'
        ? 'Too slow! The customer ordered a replacement by carrier pigeon.'
        : input.failureReason === 'destroyed'
        ? 'Package pulverized! Oops Express insurance just burst into flames.'
        : 'Mission abandoned. The van is hiding behind a bush in shame.';
    return {
      missionId: input.mission.id,
      missionTitle: input.mission.title,
      completed: false,
      score: Math.min(25, Math.round(conditionPercent * 0.25)),
      rating: 'F',
      moneyEarned: 0,
      reputationEarned: -2,
      timeTakenSec: Number(input.timeTakenSec.toFixed(1)),
      conditionPercent,
      specialMet: false,
      caption,
    };
  }

  const timeRemaining = Math.max(0, input.mission.timeLimitSec - input.timeTakenSec);
  const timeRatio = clamp(timeRemaining / Math.max(1, input.mission.timeLimitSec), 0, 1);

  let specialMet = true;
  if (input.mission.minHpPercent !== undefined && conditionPercent < input.mission.minHpPercent) {
    specialMet = false;
  }
  if (input.mission.maxMajorImpacts !== undefined && input.majorImpacts > input.mission.maxMajorImpacts) {
    specialMet = false;
  }
  if (input.mission.id === 'm5' && timeRemaining <= 20) {
    specialMet = false;
  }

  const completionPts = 40;
  const conditionPts = (conditionPercent / 100) * 35;
  const timePts = timeRatio * 15;
  const specialPts = specialMet ? 10 : 0;

  const score = Math.round(clamp(completionPts + conditionPts + timePts + specialPts, 0, 100));
  const rating = scoreToRating(score);

  const rewardMultiplier =
    rating === 'S'
      ? 1.35
      : rating === 'A'
      ? 1.15
      : rating === 'B'
      ? 1.0
      : rating === 'C'
      ? 0.75
      : 0.4;

  const moneyEarned = Math.round(input.mission.rewardCoins * rewardMultiplier);
  const reputationEarned =
    rating === 'S' ? 15 : rating === 'A' ? 10 : rating === 'B' ? 6 : rating === 'C' ? 3 : 1;

  return {
    missionId: input.mission.id,
    missionTitle: input.mission.title,
    completed: true,
    score,
    rating,
    moneyEarned,
    reputationEarned,
    timeTakenSec: Number(input.timeTakenSec.toFixed(1)),
    conditionPercent,
    specialMet,
    caption: pickFunnyCaption(rating, conditionPercent),
  };
}

export function scoreToRating(score: number): DeliveryRating {
  if (score >= 95) return 'S';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  return 'F';
}

function pickFunnyCaption(rating: DeliveryRating, conditionPercent: number): string {
  if (rating === 'S') {
    return 'Suspiciously flawless! Are you sure you work for Oops Express?';
  }
  if (rating === 'A') {
    return 'Customer actually smiled! Management is confused and impressed.';
  }
  if (rating === 'B') {
    return conditionPercent < 80
      ? 'Only slightly rattled. Nothing duct tape cannot explain away.'
      : 'Solid delivery! Only two mailboxes questioned your driving.';
  }
  if (rating === 'C') {
    return 'It arrived in roughly one piece. Technically a victory!';
  }
  return 'Absolute disaster—yet somehow inside the drop zone!';
}
