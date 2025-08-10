import { Vector3D } from '../domain/types';

export class MathUtils {
  static vectorMagnitude(vector: Vector3D): number {
    return Math.sqrt(vector.x ** 2 + vector.y ** 2 + vector.z ** 2);
  }

  static vectorDistance(a: Vector3D, b: Vector3D): number {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
  }

  static dotProduct(a: Vector3D, b: Vector3D): number {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  static crossProduct(a: Vector3D, b: Vector3D): Vector3D {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x,
    };
  }

  static normalizeVector(vector: Vector3D): Vector3D {
    const magnitude = this.vectorMagnitude(vector);
    if (magnitude === 0) return { x: 0, y: 0, z: 0 };
    
    return {
      x: vector.x / magnitude,
      y: vector.y / magnitude,
      z: vector.z / magnitude,
    };
  }

  static calculateMean(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  static calculateMedian(values: number[]): number {
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  static calculateStandardDeviation(values: number[]): number {
    if (values.length === 0) return 0;
    
    const mean = this.calculateMean(values);
    const variance = values.reduce((sum, val) => sum + (val - mean) ** 2, 0) / values.length;
    
    return Math.sqrt(variance);
  }

  static calculateMAD(values: number[]): number {
    if (values.length === 0) return 0;
    
    const median = this.calculateMedian(values);
    const deviations = values.map(val => Math.abs(val - median));
    
    return this.calculateMedian(deviations);
  }

  static calculateZScore(value: number, mean: number, stdDev: number): number {
    if (stdDev === 0) return 0;
    return (value - mean) / stdDev;
  }

  static clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  static lerp(a: number, b: number, t: number): number {
    return a + (b - a) * this.clamp(t, 0, 1);
  }

  static smoothstep(edge0: number, edge1: number, x: number): number {
    const t = this.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  static angleDifference(a: number, b: number): number {
    let diff = a - b;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    return diff;
  }

  static normalizeAngle(angle: number): number {
    let normalized = angle % 360;
    if (normalized < 0) normalized += 360;
    return normalized;
  }

  static calculateRMS(values: number[]): number {
    if (values.length === 0) return 0;
    
    const sumSquares = values.reduce((sum, val) => sum + val * val, 0);
    return Math.sqrt(sumSquares / values.length);
  }

  static calculateMedianVector(vectors: Vector3D[]): Vector3D {
    const sorted = {
      x: vectors.map(v => v.x).sort((a, b) => a - b),
      y: vectors.map(v => v.y).sort((a, b) => a - b),
      z: vectors.map(v => v.z).sort((a, b) => a - b),
    };
    
    const mid = Math.floor(vectors.length / 2);
    
    return {
      x: vectors.length % 2 === 0 ? (sorted.x[mid - 1] + sorted.x[mid]) / 2 : sorted.x[mid],
      y: vectors.length % 2 === 0 ? (sorted.y[mid - 1] + sorted.y[mid]) / 2 : sorted.y[mid],
      z: vectors.length % 2 === 0 ? (sorted.z[mid - 1] + sorted.z[mid]) / 2 : sorted.z[mid],
    };
  }

  static calculateVectorMAD(vectors: Vector3D[], median: Vector3D): Vector3D {
    const deviations = vectors.map(v => ({
      x: Math.abs(v.x - median.x),
      y: Math.abs(v.y - median.y),
      z: Math.abs(v.z - median.z),
    }));
    
    return this.calculateMedianVector(deviations);
  }

  static calculateZScore(value: number, mean: number, stdDev: number): number {
    if (stdDev === 0) return 0;
    return (value - mean) / stdDev;
  }

  static calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const index = (percentile / 100) * (sorted.length - 1);
    
    if (Number.isInteger(index)) {
      return sorted[index];
    }
    
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index - lower;
    
    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
  }

  static movingAverage(values: number[], windowSize: number): number[] {
    const result: number[] = [];
    
    for (let i = 0; i < values.length; i++) {
      const start = Math.max(0, i - windowSize + 1);
      const window = values.slice(start, i + 1);
      result.push(this.calculateMean(window));
    }
    
    return result;
  }

  static exponentialMovingAverage(values: number[], alpha: number): number[] {
    if (values.length === 0) return [];
    
    const result = [values[0]];
    
    for (let i = 1; i < values.length; i++) {
      const ema = alpha * values[i] + (1 - alpha) * result[i - 1];
      result.push(ema);
    }
    
    return result;
  }

  static findPeaks(values: number[], threshold: number = 0): number[] {
    const peaks: number[] = [];
    
    for (let i = 1; i < values.length - 1; i++) {
      if (values[i] > values[i - 1] && 
          values[i] > values[i + 1] && 
          values[i] > threshold) {
        peaks.push(i);
      }
    }
    
    return peaks;
  }

  static interpolate(x0: number, y0: number, x1: number, y1: number, x: number): number {
    if (x1 === x0) return y0;
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }

  static resample(
    timestamps: number[], 
    values: number[], 
    targetRate: number
  ): { timestamps: number[]; values: number[] } {
    if (timestamps.length !== values.length || timestamps.length < 2) {
      return { timestamps, values };
    }
    
    const startTime = timestamps[0];
    const endTime = timestamps[timestamps.length - 1];
    const duration = endTime - startTime;
    const targetInterval = 1000 / targetRate;
    const targetCount = Math.floor(duration / targetInterval) + 1;
    
    const resampledTimestamps: number[] = [];
    const resampledValues: number[] = [];
    
    for (let i = 0; i < targetCount; i++) {
      const targetTime = startTime + i * targetInterval;
      resampledTimestamps.push(targetTime);
      
      // Find surrounding points for interpolation
      let leftIndex = 0;
      for (let j = 0; j < timestamps.length - 1; j++) {
        if (timestamps[j] <= targetTime && timestamps[j + 1] > targetTime) {
          leftIndex = j;
          break;
        }
      }
      
      const rightIndex = Math.min(leftIndex + 1, timestamps.length - 1);
      
      if (leftIndex === rightIndex) {
        resampledValues.push(values[leftIndex]);
      } else {
        const interpolatedValue = this.interpolate(
          timestamps[leftIndex], values[leftIndex],
          timestamps[rightIndex], values[rightIndex],
          targetTime
        );
        resampledValues.push(interpolatedValue);
      }
    }
    
    return { timestamps: resampledTimestamps, values: resampledValues };
  }
}