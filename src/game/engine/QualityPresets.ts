import type { QualityPreset } from '../core/GameTypes';

export interface QualityConfig {
  preset: QualityPreset;
  dprCap: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowRadius: number;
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
    fogFar: 175,
    detailDensity: 0.6,
  },
  medium: {
    preset: 'medium',
    dprCap: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowRadius: 2,
    fogFar: 220,
    detailDensity: 0.85,
  },
  high: {
    preset: 'high',
    dprCap: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowRadius: 2.5,
    fogFar: 270,
    detailDensity: 1.0,
  },
};

export function detectDefaultQuality(isTouchDevice: boolean): QualityPreset {
  return isTouchDevice ? 'medium' : 'high';
}
