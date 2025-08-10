import { StrokeFeatures, BiomechanicalProfile, StrokeThresholds } from '../domain/types';
import { MathUtils } from '../utils/math';

// Scoring weights for final score calculation
const SCORING_WEIGHTS = {
  peakAcceleration: 0.15,
  followThroughDuration: 0.15,
  cueActionLinearity: 0.25,
  wristTwist: 0.15,
  cueAlignmentDeviation: 0.20,
  stabilityIndex: 0.10,
} as const;

// Default thresholds for flag generation
const DEFAULT_THRESHOLDS = {
  minPeakAcceleration: 8.0,
  maxWristTwist: 7.0,        // |θ| > 7° → flag
  minFollowThrough: 120,     // < 120ms → flag
  maxAlignmentDeviation: 10.0,
  minStabilityIndex: 60.0,
} as const;

export class StrokeScorer {
  private biomechanicalProfile: BiomechanicalProfile;
  private customThresholds: StrokeThresholds;

  constructor(profile: BiomechanicalProfile) {
    this.biomechanicalProfile = profile;
    this.customThresholds = { ...DEFAULT_THRESHOLDS, ...profile.customThresholds };
  }

  calculateScore(features: StrokeFeatures): number {
    // Score = weighted sum of normalized features (0-100)
    const normalizedFeatures = this.normalizeFeatures(features);
    
    let totalScore = 0;
    totalScore += normalizedFeatures.peakAcceleration * SCORING_WEIGHTS.peakAcceleration;
    totalScore += normalizedFeatures.followThroughDuration * SCORING_WEIGHTS.followThroughDuration;
    totalScore += normalizedFeatures.cueActionLinearity * SCORING_WEIGHTS.cueActionLinearity;
    totalScore += normalizedFeatures.wristTwist * SCORING_WEIGHTS.wristTwist;
    totalScore += normalizedFeatures.cueAlignmentDeviation * SCORING_WEIGHTS.cueAlignmentDeviation;
    totalScore += normalizedFeatures.stabilityIndex * SCORING_WEIGHTS.stabilityIndex;
    
    return Math.round(Math.max(0, Math.min(100, totalScore)));
  }

  private normalizeFeatures(features: StrokeFeatures): StrokeFeatures {
    return {
      peakAcceleration: this.normalizePeakAcceleration(features.peakAcceleration),
      followThroughDuration: this.normalizeFollowThrough(features.followThroughDuration),
      cueActionLinearity: features.cueActionLinearity, // Already 0-100
      wristTwist: this.normalizeWristTwist(features.wristTwist),
      cueAlignmentDeviation: this.normalizeAlignmentDeviation(features.cueAlignmentDeviation),
      gripPressureProxy: this.normalizeGripPressure(features.gripPressureProxy),
      jerkRMS: this.normalizeJerkRMS(features.jerkRMS),
      stabilityIndex: features.stabilityIndex, // Already 0-100
    };
  }

  private normalizePeakAcceleration(value: number): number {
    // Optimal power range: 8-20 m/s²
    const optimal = 15;
    const min = this.customThresholds.minPeakAcceleration;
    const max = 25;
    
    if (value < min) return (value / min) * 50;
    if (value > max) return Math.max(0, 100 - (value - max) * 2);
    
    // Gaussian scoring around optimal value
    const distance = Math.abs(value - optimal) / optimal;
    return Math.max(50, 100 - distance * 50);
  }

  private normalizeFollowThrough(duration: number): number {
    // Optimal follow-through: 150-400ms
    const optimal = 250;
    const min = this.customThresholds.minFollowThrough;
    const max = 500;
    
    if (duration < min) return (duration / min) * 30;
    if (duration > max) return Math.max(30, 100 - (duration - max) / 10);
    
    const distance = Math.abs(duration - optimal) / optimal;
    return Math.max(60, 100 - distance * 40);
  }

  private normalizeWristTwist(twist: number): number {
    // Lower twist is better (invert scale)
    const max = this.customThresholds.maxWristTwist;
    
    if (twist > max * 2) return 0;
    if (twist <= max * 0.5) return 100;
    
    return Math.max(0, 100 - (twist / max) * 100);
  }

  private normalizeAlignmentDeviation(deviation: number): number {
    // Lower deviation is better (invert scale)
    const max = this.customThresholds.maxAlignmentDeviation;
    
    if (deviation > max * 2) return 0;
    if (deviation <= max * 0.3) return 100;
    
    return Math.max(0, 100 - (deviation / max) * 100);
  }

  private normalizeGripPressure(pressure: number): number {
    // Optimal grip pressure: 20-40 (moderate)
    const optimal = 30;
    const tolerance = 15;
    
    const distance = Math.abs(pressure - optimal);
    if (distance <= tolerance * 0.5) return 100;
    if (distance > tolerance * 2) return 0;
    
    return Math.max(0, 100 - (distance / tolerance) * 50);
  }

  private normalizeJerkRMS(jerkRMS: number): number {
    // Lower jerk = smoother motion
    const excellent = 10;
    const poor = 50;
    
    if (jerkRMS <= excellent) return 100;
    if (jerkRMS >= poor) return 0;
    
    return Math.max(0, 100 - ((jerkRMS - excellent) / (poor - excellent)) * 100);
  }

  generateFlags(features: StrokeFeatures): string[] {
    // Generate flags for deviations > 2σ from personal baseline
    const flags: string[] = [];
    
    // Check each feature against adaptive thresholds
    if (features.peakAcceleration < this.customThresholds.minPeakAcceleration) {
      flags.push('weak_power');
    }
    
    if (features.wristTwist > this.customThresholds.maxWristTwist) {
      flags.push('excessive_twist');
    }
    
    if (features.followThroughDuration < this.customThresholds.minFollowThrough) {
      flags.push('short_follow_through');
    }
    
    if (features.cueAlignmentDeviation > this.customThresholds.maxAlignmentDeviation) {
      flags.push('alignment_deviation');
    }
    
    if (features.stabilityIndex < this.customThresholds.minStabilityIndex) {
      flags.push('unstable_stroke');
    }
    
    if (features.cueActionLinearity < 70) {
      flags.push('poor_linearity');
    }
    
    if (features.gripPressureProxy > 70) {
      flags.push('grip_pressure_high');
    }
    
    if (features.jerkRMS > 30) {
      flags.push('tremor_high');
    }
    
    // Combination flags for complex issues
    if (flags.includes('weak_power') && flags.includes('short_follow_through')) {
      flags.push('incomplete_stroke');
    }
    
    if (flags.includes('excessive_twist') && flags.includes('alignment_deviation')) {
      flags.push('coordination_issue');
    }
    
    return flags;
  }

  updateBiomechanicalProfile(profile: BiomechanicalProfile): void {
    this.biomechanicalProfile = profile;
    this.customThresholds = { ...DEFAULT_THRESHOLDS, ...profile.customThresholds };
    
    // Adjust thresholds for experience level
    this.adjustThresholdsForExperience(profile.experienceLevel);
  }

  private adjustThresholdsForExperience(level: string): void {
    // Experience-based threshold adjustments
    const adjustments = {
      beginner: { tolerance: 1.5, expectation: 0.7 },
      intermediate: { tolerance: 1.2, expectation: 0.85 },
      advanced: { tolerance: 1.0, expectation: 1.0 },
      professional: { tolerance: 0.8, expectation: 1.2 },
    };
    
    const adj = adjustments[level as keyof typeof adjustments] || adjustments.intermediate;
    
    this.customThresholds = {
      minPeakAcceleration: DEFAULT_THRESHOLDS.minPeakAcceleration * adj.expectation,
      maxWristTwist: DEFAULT_THRESHOLDS.maxWristTwist * adj.tolerance,
      minFollowThrough: DEFAULT_THRESHOLDS.minFollowThrough * adj.expectation,
      maxAlignmentDeviation: DEFAULT_THRESHOLDS.maxAlignmentDeviation * adj.tolerance,
      minStabilityIndex: DEFAULT_THRESHOLDS.minStabilityIndex * adj.expectation,
    };
  }

  getScoreBreakdown(features: StrokeFeatures): Record<string, number> {
    // Detailed score breakdown for analysis
    const normalized = this.normalizeFeatures(features);
    
    return {
      'עוצמה': normalized.peakAcceleration * SCORING_WEIGHTS.peakAcceleration,
      'Follow-through': normalized.followThroughDuration * SCORING_WEIGHTS.followThroughDuration,
      'ליניאריות': normalized.cueActionLinearity * SCORING_WEIGHTS.cueActionLinearity,
      'יציבות פרק': normalized.wristTwist * SCORING_WEIGHTS.wristTwist,
      'יישור': normalized.cueAlignmentDeviation * SCORING_WEIGHTS.cueAlignmentDeviation,
      'יציבות כללית': normalized.stabilityIndex * SCORING_WEIGHTS.stabilityIndex,
    };
  }
}