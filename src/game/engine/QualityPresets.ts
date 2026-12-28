import type { QualityPreset } from '../core/GameTypes';

export interface QualityConfig {
  preset: QualityPreset;
  dprCap: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowRadius: number;
  shadowFrustum: number;
  fogNear: number;
  fogFar: number;
  detailDensity: number;
}

export const QUALITY_PRESETS: Record<QualityPreset, QualityConfig> = {
  low: {
    preset: 'low',
    dprCap: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    shadowRadius: 1,
    shadowFrustum: 36,
    fogNear: 85,
    fogFar: 185,
    detailDensity: 0.6,
  },
  medium: {
    preset: 'medium',
    dprCap: 1.35,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowRadius: 2,
    shadowFrustum: 44,
    fogNear: 95,
    fogFar: 235,
    detailDensity: 0.85,
  },
  high: {
    preset: 'high',
    dprCap: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowRadius: 2.5,
    shadowFrustum: 48,
    fogNear: 105,
    fogFar: 285,
    detailDensity: 1.0,
  },
};

export function detectDefaultQuality(isTouchDevice: boolean): QualityPreset {
  if (!isTouchDevice) return 'high';
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 4;
  return cores <= 2 ? 'low' : 'medium';
}
