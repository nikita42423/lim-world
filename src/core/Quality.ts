export type QualityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface QualityPreset {
  level: QualityLevel;
  grassCount: number;
  fogDensity: number;
  maxPixelRatio: number;
  postProcessing: boolean;
  bloomStrength: number;
  jellyfishCount: number;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  LOW: {
    level: 'LOW',
    grassCount: 105_000,
    fogDensity: 0.021,
    maxPixelRatio: 1,
    postProcessing: false,
    bloomStrength: 0,
    jellyfishCount: 10,
  },
  MEDIUM: {
    level: 'MEDIUM',
    grassCount: 210_000,
    fogDensity: 0.016,
    maxPixelRatio: 1.5,
    postProcessing: true,
    bloomStrength: 0.04,
    jellyfishCount: 15,
  },
  HIGH: {
    level: 'HIGH',
    grassCount: 420_000,
    fogDensity: 0.012,
    maxPixelRatio: 2,
    postProcessing: true,
    bloomStrength: 0.06,
    jellyfishCount: 20,
  },
};
