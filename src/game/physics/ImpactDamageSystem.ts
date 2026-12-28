import type { PackageSpec } from '../../data/packages';

export interface ImpactDamageResult {
  accepted: boolean;
  damage: number;
}

export function computeImpactDamage(
  forceMagnitude: number,
  spec: Pick<PackageSpec, 'fragility' | 'impactThreshold'>,
  lastHitAtMs: number,
  nowMs: number,
  cooldownMs = 250
): ImpactDamageResult {
  if (nowMs - lastHitAtMs < cooldownMs) {
    return { accepted: false, damage: 0 };
  }
  if (forceMagnitude <= spec.impactThreshold) {
    return { accepted: false, damage: 0 };
  }

  const excess = forceMagnitude - spec.impactThreshold;
  const rawDamage = excess * 1.15 * spec.fragility;
  const damage = Math.min(65, Math.max(2, Math.round(rawDamage)));
  return { accepted: true, damage };
}

export function computeTiltDamage(
  upY: number,
  dtSec: number,
  spec: Pick<PackageSpec, 'tiltSensitive' | 'fragility'>,
  maxSafeTiltDeg = 35
): number {
  if (!spec.tiltSensitive) return 0;
  const thresholdCos = Math.cos((maxSafeTiltDeg * Math.PI) / 180);
  if (upY >= thresholdCos) return 0;

  const severity = (thresholdCos - upY) / Math.max(0.1, thresholdCos);
  return 18 * severity * spec.fragility * dtSec;
}
