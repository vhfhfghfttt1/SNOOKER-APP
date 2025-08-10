import { SensorData, SpinType, Vector3D, Quaternion } from '../domain/types';
import { StrokeSegment } from './StrokeSegmenter';
import { MathUtils } from '../utils/math';

export class SpinClassifier {
  private calibrationQuaternion: Quaternion = { w: 1, x: 0, y: 0, z: 0 };

  setCalibration(quaternion: Quaternion): void {
    this.calibrationQuaternion = quaternion;
  }

  classifySpin(segment: StrokeSegment): SpinType {
    // Analyze impact + early follow-through for spin
    const impactData = [...segment.impact, ...segment.followThrough.slice(0, 10)];
    
    if (impactData.length === 0) return 'none';
    
    // Transform to cue coordinate system: x=forward, y=right/left, z=up/down
    const alignedData = impactData.map(sample => 
      this.alignToCueFrame(sample)
    );
    
    // Calculate average angular velocities
    const avgAngularVel = this.calculateAverageAngularVelocity(alignedData);
    
    // Apply spin classification rules
    return this.applySpinRules(avgAngularVel, alignedData);
  }

  private alignToCueFrame(sample: SensorData): SensorData {
    // Rotate vectors by calibration quaternion to align with cue
    
    const aligned = this.rotateVector(sample.acceleration, this.calibrationQuaternion);
    const alignedGyro = this.rotateVector(sample.gyroscope, this.calibrationQuaternion);
    
    return {
      ...sample,
      acceleration: aligned,
      gyroscope: alignedGyro,
    };
  }

  private rotateVector(vector: Vector3D, quaternion: Quaternion): Vector3D {
    // Quaternion rotation: v' = q * v * q*
    const { w, x, y, z } = quaternion;
    const { x: vx, y: vy, z: vz } = vector;
    
    const rotatedX = vx * (1 - 2 * (y * y + z * z)) + vy * 2 * (x * y - w * z) + vz * 2 * (x * z + w * y);
    const rotatedY = vx * 2 * (x * y + w * z) + vy * (1 - 2 * (x * x + z * z)) + vz * 2 * (y * z - w * x);
    const rotatedZ = vx * 2 * (x * z - w * y) + vy * 2 * (y * z + w * x) + vz * (1 - 2 * (x * x + y * y));
    
    return { x: rotatedX, y: rotatedY, z: rotatedZ };
  }

  private calculateAverageAngularVelocity(alignedData: SensorData[]): Vector3D {
    if (alignedData.length === 0) return { x: 0, y: 0, z: 0 };
    
    const sum = alignedData.reduce(
      (acc, sample) => ({
        x: acc.x + sample.gyroscope.x,
        y: acc.y + sample.gyroscope.y,
        z: acc.z + sample.gyroscope.z,
      }),
      { x: 0, y: 0, z: 0 }
    );
    
    return {
      x: sum.x / alignedData.length,
      y: sum.y / alignedData.length,
      z: sum.z / alignedData.length,
    };
  }

  private applySpinRules(avgAngularVel: Vector3D, alignedData: SensorData[]): SpinType {
    // Convert to deg/s for threshold comparison
    const omegaX = avgAngularVel.x * (180 / Math.PI);
    const omegaY = avgAngularVel.y * (180 / Math.PI);
    const omegaZ = avgAngularVel.z * (180 / Math.PI);
    
    // Average Z acceleration for top/back spin
    const avgAccelZ = alignedData.reduce((sum, s) => sum + s.acceleration.z, 0) / alignedData.length;
    
    // Classification thresholds
    const topspinThreshold = 3.5;  // m/s²
    const backspinThreshold = -3.0; // m/s²
    const sideSpinThreshold = 1.5;  // rad/s → ~86 deg/s
    const stabilityThreshold = 1.0; // rad/s → ~57 deg/s
    
    // Apply rules in priority order
    
    // Side spin: ω_y > 1.5 rad/s
    if (Math.abs(avgAngularVel.y) > sideSpinThreshold) {
      return avgAngularVel.y > 0 ? 'sideR' : 'sideL';
    }
    
    // Topspin: a_z > 3.5 & |ω_x| < 1.0
    if (avgAccelZ > topspinThreshold && Math.abs(avgAngularVel.x) < stabilityThreshold) {
      return 'topspin';
    }
    
    // Backspin: a_z < -3.0 & ω_x > 2.0
    if (avgAccelZ < backspinThreshold && avgAngularVel.x > 2.0) {
      return 'backspin';
    }
    
    // Verify with perpendicular ratio (rho)
    const perpRatio = this.calculatePerpendicularRatio(alignedData);
    
    if (perpRatio > 0.3 && Math.abs(avgAngularVel.y) > 0.5) {
      return avgAngularVel.y > 0 ? 'sideR' : 'sideL';
    }
    
    return 'none';
  }

  private calculatePerpendicularRatio(alignedData: SensorData[]): number {
    // rho = ||a_perp|| / ||a_x|| for spin validation
    if (alignedData.length === 0) return 0;
    
    let perpSum = 0;
    let forwardSum = 0;
    
    for (const sample of alignedData) {
      // Perpendicular components (Y, Z)
      const perpMagnitude = Math.sqrt(sample.acceleration.y ** 2 + sample.acceleration.z ** 2);
      // Forward component (X)
      const forwardMagnitude = Math.abs(sample.acceleration.x);
      
      perpSum += perpMagnitude;
      forwardSum += forwardMagnitude;
    }
    
    return forwardSum > 0 ? perpSum / forwardSum : 0;
  }

  getSpinConfidence(segment: StrokeSegment, detectedSpin: SpinType): number {
    // Confidence = signal strength * consistency
    const impactData = segment.impact;
    if (impactData.length === 0) return 0;
    
    const alignedData = impactData.map(sample => this.alignToCueFrame(sample));
    const avgAngularVel = this.calculateAverageAngularVelocity(alignedData);
    
    // Signal strength from angular velocity magnitude
    const signalStrength = Math.sqrt(
      avgAngularVel.x ** 2 + avgAngularVel.y ** 2 + avgAngularVel.z ** 2
    );
    
    // Consistency = inverse of standard deviation
    const gyroMagnitudes = alignedData.map(s => 
      Math.sqrt(s.gyroscope.x ** 2 + s.gyroscope.y ** 2 + s.gyroscope.z ** 2)
    );
    
    const stdDev = MathUtils.calculateStandardDeviation(gyroMagnitudes);
    const consistency = 1 / (1 + stdDev);
    
    // Combine signal strength and consistency
    const confidence = Math.min(100, (signalStrength * 10) * consistency);
    
    return confidence;
  }

  getSpinDescription(spinType: SpinType): string {
    const descriptions = {
      topspin: 'טופ-ספין',
      backspin: 'באק-ספין',
      sideL: 'ספין שמאלי',
      sideR: 'ספין ימני',
      none: 'ללא ספין',
    };
    
    return descriptions[spinType];
  }
}