import { SensorData, Vector3D } from '../domain/types';
import { PROCESSING_CONFIG } from '../domain/constants';
import { DigitalFilters } from '../utils/filters';
import { MathUtils } from '../utils/math';

export class SignalProcessor {
  private buffer: SensorData[] = [];
  private readonly bufferSize: number;
  private readonly sampleRate: number;
  
  // Filter states
  private lowpassFilter: (input: Vector3D) => Vector3D;
  private highpassFilter: (input: Vector3D) => Vector3D;
  private gravityEstimate: Vector3D = { x: 0, y: 0, z: -9.81 };
  private lastTimestamp = 0;
  private readonly targetInterval: number;

  constructor(sampleRate: number = 75, bufferSize: number = 300) {
    this.sampleRate = sampleRate;
    this.bufferSize = bufferSize;
    this.targetInterval = 1000 / sampleRate; // 10ms for 100Hz
    this.lowpassFilter = DigitalFilters.createVectorLowPassFilter(5, sampleRate);
    this.highpassFilter = DigitalFilters.createVectorHighPassFilter(10, sampleRate);
  }

  processSample(rawData: SensorData): SensorData {
    // 1. Resample to fixed 10ms intervals
    const resampledData = this.resampleToFixedInterval(rawData);
    
    // 2. Apply Hampel filter (window=11, k=3σ)
    const hampelFiltered = this.applyHampelFilter(resampledData);
    
    // 3. Apply frequency filters (5Hz low-pass, 10Hz high-pass)
    const filtered = this.applyFrequencyFilters(hampelFiltered);
    
    // 4. Complementary filter + gravity separation
    const withLinearAccel = this.separateGravity(filtered);
    
    // Add to buffer
    this.buffer.push(withLinearAccel);
    if (this.buffer.length > this.bufferSize) {
      this.buffer.shift();
    }
    
    return withLinearAccel;
  }

  private resampleToFixedInterval(data: SensorData): SensorData {
    // Ensure consistent 10ms intervals
    if (this.lastTimestamp === 0) {
      this.lastTimestamp = data.timestamp;
      return data;
    }
    
    const expectedTime = this.lastTimestamp + this.targetInterval;
    const timeDiff = Math.abs(data.timestamp - expectedTime);
    
    if (timeDiff > this.targetInterval * 0.5) {
      // Interpolate if timing is off
      const alpha = timeDiff / this.targetInterval;
      return {
        ...data,
        timestamp: expectedTime,
        acceleration: this.interpolateVector(data.acceleration, alpha),
        gyroscope: this.interpolateVector(data.gyroscope, alpha),
        magnetometer: this.interpolateVector(data.magnetometer, alpha),
      };
    }
    
    this.lastTimestamp = data.timestamp;
    return data;
  }

  private interpolateVector(vector: Vector3D, alpha: number): Vector3D {
    // Simple linear interpolation for timing correction
    return {
      x: vector.x * (1 - alpha),
      y: vector.y * (1 - alpha), 
      z: vector.z * (1 - alpha),
    };
  }

  private applyHampelFilter(data: SensorData): SensorData {
    if (this.buffer.length < 11) {
      return data;
    }

    const windowSize = 11;
    const k = 3;
    
    // Apply Hampel filter to all sensor data
    const window = this.buffer.slice(-windowSize);
    const accelWindow = window.map(s => s.acceleration);
    const gyroWindow = window.map(s => s.gyroscope);
    const magWindow = window.map(s => s.magnetometer);
    
    const filteredAccel = this.hampelFilterVector(accelWindow, data.acceleration, k);
    const filteredGyro = this.hampelFilterVector(gyroWindow, data.gyroscope, k);
    const filteredMag = this.hampelFilterVector(magWindow, data.magnetometer, k);
    
    return {
      ...data,
      acceleration: filteredAccel,
      gyroscope: filteredGyro,
      magnetometer: filteredMag,
    };
  }

  private hampelFilterVector(window: Vector3D[], current: Vector3D, k: number): Vector3D {
    const median = MathUtils.calculateMedianVector(window);
    const mad = MathUtils.calculateVectorMAD(window, median);
    
    const threshold = k * 1.4826; // MAD scale factor
    
    const distance = MathUtils.vectorDistance(current, median);
    
    if (distance > threshold * MathUtils.vectorMagnitude(mad)) {
      return median; // Replace outlier with median
    }
    
    return current;
  }

  private applyFrequencyFilters(data: SensorData): SensorData {
    // Apply 5Hz low-pass filter
    const lowpassAccel = this.lowpassFilter(data.acceleration);
    const lowpassGyro = this.lowpassFilter(data.gyroscope);
    const lowpassMag = this.lowpassFilter(data.magnetometer);
    
    // Apply 10Hz high-pass for tremor detection
    const highpassAccel = this.highpassFilter(data.acceleration);
    
    return {
      ...data,
      acceleration: lowpassAccel,
      gyroscope: lowpassGyro,
      magnetometer: lowpassMag,
      metadata: {
        tremor: MathUtils.vectorMagnitude(highpassAccel),
        highFreqAccel: highpassAccel,
      },
    };
  }

  private separateGravity(data: SensorData): SensorData {
    const alpha = 0.98; // Complementary filter coefficient
    
    // Complementary filter: gyro + accel for gravity estimation
    this.gravityEstimate = {
      x: alpha * this.gravityEstimate.x + (1 - alpha) * data.acceleration.x,
      y: alpha * this.gravityEstimate.y + (1 - alpha) * data.acceleration.y,
      z: alpha * this.gravityEstimate.z + (1 - alpha) * data.acceleration.z,
    };
    
    // Linear acceleration = raw - gravity
    const linearAcceleration = {
      x: data.acceleration.x - this.gravityEstimate.x,
      y: data.acceleration.y - this.gravityEstimate.y,
      z: data.acceleration.z - this.gravityEstimate.z,
    };
    
    return {
      ...data,
      acceleration: linearAcceleration,
      metadata: {
        ...data.metadata,
        gravity: this.gravityEstimate,
      },
    };
  }

  getBuffer(): SensorData[] {
    return [...this.buffer];
  }

  getBufferWindow(windowSize: number): SensorData[] {
    return this.buffer.slice(-windowSize);
  }

  clearBuffer(): void {
    this.buffer = [];
  }

  getProcessingStats(): {
    bufferSize: number;
    sampleRate: number;
    gravityEstimate: Vector3D;
  } {
    return {
      bufferSize: this.buffer.length,
      sampleRate: this.sampleRate,
      gravityEstimate: this.gravityEstimate,
    };
  }
}