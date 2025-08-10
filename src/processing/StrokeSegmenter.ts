import { SensorData } from '../domain/types';
import { MathUtils } from '../utils/math';

export interface StrokeSegment {
  backswing: SensorData[];
  pause: SensorData[];
  forward: SensorData[];
  impact: SensorData[];
  followThrough: SensorData[];
  impactIndex: number;
  confidence: number;
}

export class StrokeSegmenter {
  private jerkBuffer: number[] = [];
  private lastStrokeTime = 0;
  private readonly jerkThreshold = 50;
  private readonly zScoreThreshold = 2.5;
  private readonly cooldownMs = 2000;
  private readonly minSamples = 50;

  detectStroke(sensorBuffer: SensorData[]): StrokeSegment | null {
    if (sensorBuffer.length < this.minSamples) {
      return null;
    }

    const now = Date.now();
    if (now - this.lastStrokeTime < this.cooldownMs) {
      return null;
    }

    // Calculate jerk magnitude
    const jerkData = this.calculateJerk(sensorBuffer);
    
    // Find impact point using jerk threshold + Z-score
    const impactIndex = this.findImpactPoint(jerkData, sensorBuffer);
    
    if (impactIndex === -1) {
      return null;
    }

    // Segment: Backswing → Pause → Forward → Impact → Follow-through
    const segment = this.segmentStroke(sensorBuffer, impactIndex);
    
    if (this.validateSegment(segment)) {
      this.lastStrokeTime = now;
      return segment;
    }

    return null;
  }

  private calculateJerk(sensorBuffer: SensorData[]): number[] {
    const jerks: number[] = [];
    
    for (let i = 1; i < sensorBuffer.length; i++) {
      const dt = (sensorBuffer[i].timestamp - sensorBuffer[i-1].timestamp) / 1000;
      if (dt <= 0) continue;
      
      const prev = sensorBuffer[i-1].acceleration;
      const curr = sensorBuffer[i].acceleration;
      
      const jerkX = (curr.x - prev.x) / dt;
      const jerkY = (curr.y - prev.y) / dt;
      const jerkZ = (curr.z - prev.z) / dt;
      
      const jerkMagnitude = Math.sqrt(jerkX ** 2 + jerkY ** 2 + jerkZ ** 2);
      jerks.push(jerkMagnitude);
    }
    
    return jerks;
  }

  private findImpactPoint(jerkData: number[], sensorBuffer: SensorData[]): number {
    if (jerkData.length === 0) return -1;
    
    // Calculate Z-score statistics
    const mean = MathUtils.calculateMean(jerkData);
    const stdDev = MathUtils.calculateStandardDeviation(jerkData);
    
    // Find peaks: jerk > 50 AND Z-score > 2.5
    const peaks: { index: number; value: number; zScore: number }[] = [];
    
    for (let i = 1; i < jerkData.length - 1; i++) {
      const value = jerkData[i];
      const zScore = MathUtils.calculateZScore(value, mean, stdDev);
      
      // Local maximum above both thresholds
      if (value > this.jerkThreshold && 
          zScore > this.zScoreThreshold &&
          value > jerkData[i-1] && 
          value > jerkData[i+1]) {
        peaks.push({ index: i, value, zScore });
      }
    }
    
    if (peaks.length === 0) return -1;
    
    // Return highest peak as impact point
    const maxPeak = peaks.reduce((max, peak) => 
      peak.value > max.value ? peak : max
    );
    
    return maxPeak.index;
  }

  private segmentStroke(sensorBuffer: SensorData[], impactIndex: number): StrokeSegment {
    const windowSize = 150; // 2 seconds at 75Hz
    
    // Define boundaries around impact
    const startIndex = Math.max(0, impactIndex - windowSize);
    const endIndex = Math.min(sensorBuffer.length - 1, impactIndex + windowSize);
    
    // Find pause point (minimum acceleration before impact)
    const pauseIndex = this.findPausePoint(sensorBuffer, startIndex, impactIndex);
    
    // Find follow-through end (≥80ms minimum)
    const followEndIndex = this.findFollowThroughEnd(sensorBuffer, impactIndex, endIndex);
    
    return {
      backswing: sensorBuffer.slice(startIndex, pauseIndex),
      pause: sensorBuffer.slice(pauseIndex, pauseIndex + 5),
      forward: sensorBuffer.slice(pauseIndex + 5, impactIndex),
      impact: sensorBuffer.slice(impactIndex - 2, impactIndex + 3),
      followThrough: sensorBuffer.slice(impactIndex + 3, followEndIndex),
      impactIndex,
      confidence: this.calculateSegmentConfidence(sensorBuffer, impactIndex),
    };
  }

  private findPausePoint(sensorBuffer: SensorData[], startIndex: number, impactIndex: number): number {
    // Find minimum acceleration magnitude before impact
    let minIndex = startIndex;
    let minMagnitude = Infinity;
    
    for (let i = startIndex; i < impactIndex - 10; i++) {
      const magnitude = MathUtils.vectorMagnitude(sensorBuffer[i].acceleration);
      if (magnitude < minMagnitude) {
        minMagnitude = magnitude;
        minIndex = i;
      }
    }
    
    return minIndex;
  }

  private findFollowThroughEnd(sensorBuffer: SensorData[], impactIndex: number, maxIndex: number): number {
    const minDurationMs = 80; // Minimum 80ms follow-through
    const minSamples = Math.floor(minDurationMs * 75 / 1000); // ~6 samples at 75Hz
    
    // Ensure minimum duration
    const minEndIndex = Math.min(maxIndex, impactIndex + minSamples);
    
    // Find where acceleration drops below 2.0 m/s²
    const threshold = 2.0; // m/s²
    
    for (let i = minEndIndex; i < maxIndex; i++) {
      const magnitude = MathUtils.vectorMagnitude(sensorBuffer[i].acceleration);
      if (magnitude < threshold) {
        return i;
      }
    }
    
    return maxIndex;
  }

  private calculateSegmentConfidence(sensorBuffer: SensorData[], impactIndex: number): number {
    // Signal-to-noise ratio for confidence
    const impactMagnitude = MathUtils.vectorMagnitude(sensorBuffer[impactIndex].acceleration);
    const backgroundNoise = this.calculateBackgroundNoise(sensorBuffer);
    
    const signalToNoise = impactMagnitude / (backgroundNoise + 0.1);
    const confidence = Math.min(100, signalToNoise * 10);
    
    return confidence;
  }

  private calculateBackgroundNoise(sensorBuffer: SensorData[]): number {
    // Use lower quartile as background noise estimate
    const magnitudes = sensorBuffer.map(s => MathUtils.vectorMagnitude(s.acceleration));
    const sorted = magnitudes.sort((a, b) => a - b);
    
    const q1Index = Math.floor(sorted.length * 0.25);
    return sorted[q1Index] || 0;
  }

  private validateSegment(segment: StrokeSegment): boolean {
    // Validate reasonable segment structure
    return (
      segment.forward.length > 5 &&
      segment.impact.length > 0 &&
      segment.followThrough.length > 10 &&
      segment.confidence > 30
    );
  }

  getJerkBuffer(): number[] {
    return [...this.jerkBuffer];
  }

  reset(): void {
    this.jerkBuffer = [];
    this.lastStrokeTime = 0;
  }
}