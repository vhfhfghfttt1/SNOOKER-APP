import { SensorData, StrokeFeatures, Vector3D } from '../domain/types';
import { StrokeSegment } from './StrokeSegmenter';
import { MathUtils } from '../utils/math';

export class FeatureExtractor {
  private recentStrokes: StrokeFeatures[] = [];
  private readonly maxHistory = 7;

  extractFeatures(segment: StrokeSegment): StrokeFeatures {
    const features: StrokeFeatures = {
      peakAcceleration: this.calculatePeakAcceleration(segment),
      followThroughDuration: this.calculateFollowThroughDuration(segment),
      cueActionLinearity: this.calculateCueActionLinearity(segment),
      wristTwist: this.calculateWristTwist(segment),
      cueAlignmentDeviation: this.calculateCueAlignmentDeviation(segment),
      gripPressureProxy: this.calculateGripPressureProxy(segment),
      jerkRMS: this.calculateJerkRMS(segment),
      stabilityIndex: this.calculateStabilityIndex(segment),
    };

    // Add to recent history for adaptive thresholds
    this.recentStrokes.push(features);
    if (this.recentStrokes.length > this.maxHistory) {
      this.recentStrokes.shift();
    }

    return features;
  }

  private calculatePeakAcceleration(segment: StrokeSegment): number {
    // a_peak: maximum acceleration magnitude during stroke
    const allData = [...segment.forward, ...segment.impact, ...segment.followThrough];
    
    let maxAcceleration = 0;
    for (const sample of allData) {
      const magnitude = MathUtils.vectorMagnitude(sample.acceleration);
      maxAcceleration = Math.max(maxAcceleration, magnitude);
    }
    
    return maxAcceleration;
  }

  private calculateFollowThroughDuration(segment: StrokeSegment): number {
    // follow_ms: duration from impact to end of follow-through
    if (segment.followThrough.length === 0) return 0;
    
    const startTime = segment.followThrough[0].timestamp;
    const endTime = segment.followThrough[segment.followThrough.length - 1].timestamp;
    
    return endTime - startTime;
  }

  private calculateCueActionLinearity(segment: StrokeSegment): number {
    // linearity_r2: R² for linear regression of cue path
    const forwardData = segment.forward;
    if (forwardData.length < 3) return 0;
    
    // Integrate velocity to get position estimates
    const positions = this.integrateVelocity(forwardData);
    const rSquared = this.calculateLinearRegression(positions);
    
    // Calculate lateral deviations from main line
    const lateralDeviations = this.calculateLateralDeviations(positions);
    const mad = MathUtils.calculateMAD(lateralDeviations);
    
    // Combine R² and MAD: linearity = R² * (1 - MAD_penalty)
    const linearityScore = (rSquared * 100) * (1 - Math.min(1, mad / 10));
    
    return Math.max(0, Math.min(100, linearityScore));
  }

  private integrateVelocity(sensorData: SensorData[]): Vector3D[] {
    // Double integration: acceleration → velocity → position
    const positions: Vector3D[] = [{ x: 0, y: 0, z: 0 }];
    let velocity = { x: 0, y: 0, z: 0 };
    
    for (let i = 1; i < sensorData.length; i++) {
      const dt = (sensorData[i].timestamp - sensorData[i-1].timestamp) / 1000;
      const accel = sensorData[i].acceleration;
      
      // Velocity integration with drift compensation
      velocity.x += accel.x * dt;
      velocity.y += accel.y * dt;
      velocity.z += accel.z * dt;
      
      // Drift compensation (high-pass effect)
      const driftFactor = 0.99;
      velocity.x *= driftFactor;
      velocity.y *= driftFactor;
      velocity.z *= driftFactor;
      
      // Position integration
      const lastPos = positions[positions.length - 1];
      positions.push({
        x: lastPos.x + velocity.x * dt,
        y: lastPos.y + velocity.y * dt,
        z: lastPos.z + velocity.z * dt,
      });
    }
    
    return positions;
  }

  private calculateLinearRegression(positions: Vector3D[]): number {
    // R² calculation for X-Y plane linearity
    if (positions.length < 3) return 0;
    
    const n = positions.length;
    const sumX = positions.reduce((sum, p) => sum + p.x, 0);
    const sumY = positions.reduce((sum, p) => sum + p.y, 0);
    const sumXY = positions.reduce((sum, p) => sum + p.x * p.y, 0);
    const sumXX = positions.reduce((sum, p) => sum + p.x * p.x, 0);
    const sumYY = positions.reduce((sum, p) => sum + p.y * p.y, 0);
    
    const meanX = sumX / n;
    const meanY = sumY / n;
    
    const ssXY = sumXY - n * meanX * meanY;
    const ssXX = sumXX - n * meanX * meanX;
    const ssYY = sumYY - n * meanY * meanY;
    
    const rSquared = (ssXY * ssXY) / (ssXX * ssYY);
    
    return isNaN(rSquared) ? 0 : Math.max(0, Math.min(1, rSquared));
  }

  private calculateLateralDeviations(positions: Vector3D[]): number[] {
    // Calculate deviations from main stroke direction
    if (positions.length < 2) return [];
    
    const mainDirection = this.calculateMainDirection(positions);
    const deviations: number[] = [];
    
    for (let i = 1; i < positions.length; i++) {
      const vector = {
        x: positions[i].x - positions[0].x,
        y: positions[i].y - positions[0].y,
        z: positions[i].z - positions[0].z,
      };
      
      // Project vector onto main direction
      const projection = MathUtils.dotProduct(vector, mainDirection);
      const projectedVector = {
        x: mainDirection.x * projection,
        y: mainDirection.y * projection,
        z: mainDirection.z * projection,
      };
      
      // Lateral deviation = vector - projection
      const lateral = {
        x: vector.x - projectedVector.x,
        y: vector.y - projectedVector.y,
        z: vector.z - projectedVector.z,
      };
      
      deviations.push(MathUtils.vectorMagnitude(lateral));
    }
    
    return deviations;
  }

  private calculateMainDirection(positions: Vector3D[]): Vector3D {
    // Calculate normalized main direction vector
    if (positions.length < 2) return { x: 1, y: 0, z: 0 };
    
    const start = positions[0];
    const end = positions[positions.length - 1];
    
    const direction = {
      x: end.x - start.x,
      y: end.y - start.y,
      z: end.z - start.z,
    };
    
    const magnitude = MathUtils.vectorMagnitude(direction);
    
    return magnitude > 0 ? {
      x: direction.x / magnitude,
      y: direction.y / magnitude,
      z: direction.z / magnitude,
    } : { x: 1, y: 0, z: 0 };
  }

  private calculateWristTwist(segment: StrokeSegment): number {
    // θ_twist: Z-axis rotation during release (degrees)
    const releaseData = [...segment.impact, ...segment.followThrough.slice(0, 10)];
    
    let totalTwist = 0;
    for (const sample of releaseData) {
      // Z-axis gyroscope = wrist twist
      totalTwist += Math.abs(sample.gyroscope.z);
    }
    
    // Convert rad/s to degrees and average
    const averageTwist = (totalTwist / releaseData.length) * (180 / Math.PI);
    
    return averageTwist;
  }

  private calculateCueAlignmentDeviation(segment: StrokeSegment): number {
    // Δψ: heading deviation during forward stroke (degrees)
    const forwardData = segment.forward;
    if (forwardData.length === 0) return 0;
    
    // Calculate heading from magnetometer
    const headings = forwardData.map(sample => 
      Math.atan2(sample.magnetometer.y, sample.magnetometer.x) * (180 / Math.PI)
    );
    
    // Standard deviation of heading = alignment deviation
    const stdDev = MathUtils.calculateStandardDeviation(headings);
    
    return stdDev;
  }

  private calculateGripPressureProxy(segment: StrokeSegment): number {
    // grip_proxy: high-frequency oscillations indicate tension
    const allData = [...segment.forward, ...segment.impact, ...segment.followThrough];
    
    // Separate high/low frequency components
    let highFreqSum = 0;
    let lowFreqSum = 0;
    
    for (let i = 1; i < allData.length; i++) {
      const dt = (allData[i].timestamp - allData[i-1].timestamp) / 1000;
      if (dt <= 0) continue;
      
      const accelDiff = {
        x: allData[i].acceleration.x - allData[i-1].acceleration.x,
        y: allData[i].acceleration.y - allData[i-1].acceleration.y,
        z: allData[i].acceleration.z - allData[i-1].acceleration.z,
      };
      
      const diffMagnitude = MathUtils.vectorMagnitude(accelDiff);
      
      // Frequency separation based on time interval
      if (dt < 0.05) { // High frequency (>20Hz)
        highFreqSum += diffMagnitude;
      } else { // Low frequency (≤20Hz)
        lowFreqSum += diffMagnitude;
      }
    }
    
    // Ratio indicates grip tension
    const ratio = highFreqSum / (lowFreqSum + 0.1);
    return Math.min(100, ratio * 20);
  }

  private calculateJerkRMS(segment: StrokeSegment): number {
    // jerk_rms: RMS of acceleration derivative
    const allData = [...segment.forward, ...segment.impact, ...segment.followThrough];
    
    const jerks: number[] = [];
    for (let i = 1; i < allData.length; i++) {
      const dt = (allData[i].timestamp - allData[i-1].timestamp) / 1000;
      if (dt <= 0) continue;
      
      const prev = allData[i-1].acceleration;
      const curr = allData[i].acceleration;
      
      const jerkX = (curr.x - prev.x) / dt;
      const jerkY = (curr.y - prev.y) / dt;
      const jerkZ = (curr.z - prev.z) / dt;
      
      const jerkMagnitude = Math.sqrt(jerkX ** 2 + jerkY ** 2 + jerkZ ** 2);
      jerks.push(jerkMagnitude);
    }
    
    if (jerks.length === 0) return 0;
    
    return MathUtils.calculateRMS(jerks);
  }

  private calculateStabilityIndex(segment: StrokeSegment): number {
    // stability_index: coefficient of variation for acceleration
    const forwardData = segment.forward;
    if (forwardData.length === 0) return 0;
    
    const magnitudes = forwardData.map(s => MathUtils.vectorMagnitude(s.acceleration));
    const mean = MathUtils.calculateMean(magnitudes);
    const stdDev = MathUtils.calculateStandardDeviation(magnitudes);
    
    const cv = stdDev / (mean + 0.1); // Coefficient of variation
    const stabilityIndex = Math.max(0, 100 - cv * 100);
    
    return stabilityIndex;
  }

  getAdaptiveThresholds(): Partial<StrokeFeatures> {
    // Calculate adaptive thresholds from recent 7 strokes
    if (this.recentStrokes.length < 3) return {};
    
    // Calculate means for adaptive thresholds
    const means = {
      peakAcceleration: MathUtils.calculateMean(this.recentStrokes.map(s => s.peakAcceleration)),
      wristTwist: MathUtils.calculateMean(this.recentStrokes.map(s => s.wristTwist)),
      stabilityIndex: MathUtils.calculateMean(this.recentStrokes.map(s => s.stabilityIndex)),
    };
    
    return {
      peakAcceleration: means.peakAcceleration * 0.8, // 20% below average
      wristTwist: means.wristTwist * 1.2, // 20% above average
      stabilityIndex: means.stabilityIndex * 0.9, // 10% below average
    };
  }

  reset(): void {
    this.recentStrokes = [];
  }
}