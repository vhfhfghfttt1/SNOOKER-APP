import { Vector3D } from '../domain/types';
import { MathUtils } from './math';

export class DigitalFilters {
  // Butterworth low-pass filter coefficients (2nd order, normalized)
  private static calculateButterworthCoeffs(cutoffHz: number, sampleRate: number): {
    b: number[];
    a: number[];
  } {
    const nyquist = sampleRate / 2;
    const normalizedCutoff = cutoffHz / nyquist;
    const c = Math.tan(Math.PI * normalizedCutoff);
    const c2 = c * c;
    const sqrt2 = Math.sqrt(2);
    
    const norm = 1 + sqrt2 * c + c2;
    
    return {
      b: [c2 / norm, 2 * c2 / norm, c2 / norm],
      a: [1, (2 * (c2 - 1)) / norm, (1 - sqrt2 * c + c2) / norm],
    };
  }

  static createLowPassFilter(cutoffHz: number, sampleRate: number) {
    const coeffs = this.calculateButterworthCoeffs(cutoffHz, sampleRate);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    
    return (input: number): number => {
      const output = coeffs.b[0] * input + coeffs.b[1] * x1 + coeffs.b[2] * x2
                   - coeffs.a[1] * y1 - coeffs.a[2] * y2;
      
      // Update delay line
      x2 = x1;
      x1 = input;
      y2 = y1;
      y1 = output;
      
      return output;
    };
  }

  static createHighPassFilter(cutoffHz: number, sampleRate: number) {
    const alpha = 1 / (1 + 2 * Math.PI * cutoffHz / sampleRate);
    let prevInput = 0;
    let prevOutput = 0;
    
    return (input: number): number => {
      const output = alpha * (prevOutput + input - prevInput);
      prevInput = input;
      prevOutput = output;
      return output;
    };
  }

  static createVectorLowPassFilter(cutoffHz: number, sampleRate: number) {
    const xFilter = this.createLowPassFilter(cutoffHz, sampleRate);
    const yFilter = this.createLowPassFilter(cutoffHz, sampleRate);
    const zFilter = this.createLowPassFilter(cutoffHz, sampleRate);
    
    return (input: Vector3D): Vector3D => ({
      x: xFilter(input.x),
      y: yFilter(input.y),
      z: zFilter(input.z),
    });
  }

  static createVectorHighPassFilter(cutoffHz: number, sampleRate: number) {
    const xFilter = this.createHighPassFilter(cutoffHz, sampleRate);
    const yFilter = this.createHighPassFilter(cutoffHz, sampleRate);
    const zFilter = this.createHighPassFilter(cutoffHz, sampleRate);
    
    return (input: Vector3D): Vector3D => ({
      x: xFilter(input.x),
      y: yFilter(input.y),
      z: zFilter(input.z),
    });
  }

  static hampelFilter(
    values: number[], 
    windowSize: number = 11, 
    threshold: number = 3
  ): number[] {
    const result = [...values];
    const halfWindow = Math.floor(windowSize / 2);
    
    for (let i = halfWindow; i < values.length - halfWindow; i++) {
      const window = values.slice(i - halfWindow, i + halfWindow + 1);
      const median = MathUtils.calculateMedian(window);
      const mad = MathUtils.calculateMAD(window);
      
      const scaledMAD = 1.4826 * mad; // Scale factor for normal distribution
      const deviation = Math.abs(values[i] - median);
      
      if (deviation > threshold * scaledMAD) {
        result[i] = median; // Replace outlier with median
      }
    }
    
    return result;
  }

  static hampelFilterVector(
    vectors: Vector3D[], 
    windowSize: number = 11, 
    threshold: number = 3
  ): Vector3D[] {
    const xValues = vectors.map(v => v.x);
    const yValues = vectors.map(v => v.y);
    const zValues = vectors.map(v => v.z);
    
    const filteredX = this.hampelFilter(xValues, windowSize, threshold);
    const filteredY = this.hampelFilter(yValues, windowSize, threshold);
    const filteredZ = this.hampelFilter(zValues, windowSize, threshold);
    
    return filteredX.map((x, i) => ({
      x,
      y: filteredY[i],
      z: filteredZ[i],
    }));
  }

  static savitzkyGolayFilter(values: number[], windowSize: number = 5): number[] {
    // Simplified Savitzky-Golay filter for smoothing
    const result = [...values];
    const halfWindow = Math.floor(windowSize / 2);
    
    for (let i = halfWindow; i < values.length - halfWindow; i++) {
      const window = values.slice(i - halfWindow, i + halfWindow + 1);
      result[i] = MathUtils.calculateMean(window);
    }
    
    return result;
  }

  static calculateDerivative(values: number[], timestamps: number[]): number[] {
    if (values.length !== timestamps.length || values.length < 2) {
      return [];
    }
    
    const derivatives: number[] = [];
    
    for (let i = 1; i < values.length; i++) {
      const dt = (timestamps[i] - timestamps[i - 1]) / 1000; // Convert to seconds
      if (dt > 0) {
        const derivative = (values[i] - values[i - 1]) / dt;
        derivatives.push(derivative);
      } else {
        derivatives.push(0);
      }
    }
    
    return derivatives;
  }

  static calculateVectorDerivative(vectors: Vector3D[], timestamps: number[]): Vector3D[] {
    if (vectors.length !== timestamps.length || vectors.length < 2) {
      return [];
    }
    
    const derivatives: Vector3D[] = [];
    
    for (let i = 1; i < vectors.length; i++) {
      const dt = (timestamps[i] - timestamps[i - 1]) / 1000;
      if (dt > 0) {
        derivatives.push({
          x: (vectors[i].x - vectors[i - 1].x) / dt,
          y: (vectors[i].y - vectors[i - 1].y) / dt,
          z: (vectors[i].z - vectors[i - 1].z) / dt,
        });
      } else {
        derivatives.push({ x: 0, y: 0, z: 0 });
      }
    }
    
    return derivatives;
  }

  static calculateIntegral(values: number[], timestamps: number[]): number[] {
    if (values.length !== timestamps.length || values.length < 2) {
      return values.map(() => 0);
    }
    
    const integrals = [0];
    let accumulator = 0;
    
    for (let i = 1; i < values.length; i++) {
      const dt = (timestamps[i] - timestamps[i - 1]) / 1000;
      const avgValue = (values[i] + values[i - 1]) / 2; // Trapezoidal rule
      accumulator += avgValue * dt;
      integrals.push(accumulator);
    }
    
    return integrals;
  }

  static calculateVectorIntegral(vectors: Vector3D[], timestamps: number[]): Vector3D[] {
    if (vectors.length !== timestamps.length || vectors.length < 2) {
      return vectors.map(() => ({ x: 0, y: 0, z: 0 }));
    }
    
    const integrals = [{ x: 0, y: 0, z: 0 }];
    let accumulator = { x: 0, y: 0, z: 0 };
    
    for (let i = 1; i < vectors.length; i++) {
      const dt = (timestamps[i] - timestamps[i - 1]) / 1000;
      
      // Trapezoidal integration
      accumulator.x += (vectors[i].x + vectors[i - 1].x) / 2 * dt;
      accumulator.y += (vectors[i].y + vectors[i - 1].y) / 2 * dt;
      accumulator.z += (vectors[i].z + vectors[i - 1].z) / 2 * dt;
      
      integrals.push({ ...accumulator });
    }
    
    return integrals;
  }

  static applyDriftCompensation(values: number[], compensationFactor: number = 0.999): number[] {
    const result = [...values];
    
    for (let i = 1; i < result.length; i++) {
      result[i] *= compensationFactor;
    }
    
    return result;
  }

  static calculateFFT(values: number[]): { frequencies: number[]; magnitudes: number[] } {
    // Simplified FFT implementation for basic frequency analysis
    // In production, would use a proper FFT library
    
    const n = values.length;
    const frequencies: number[] = [];
    const magnitudes: number[] = [];
    
    // Calculate frequency bins
    for (let k = 0; k < n / 2; k++) {
      frequencies.push(k);
      
      let real = 0;
      let imag = 0;
      
      for (let i = 0; i < n; i++) {
        const angle = -2 * Math.PI * k * i / n;
        real += values[i] * Math.cos(angle);
        imag += values[i] * Math.sin(angle);
      }
      
      magnitudes.push(Math.sqrt(real * real + imag * imag));
    }
    
    return { frequencies, magnitudes };
  }

  static findDominantFrequency(values: number[], sampleRate: number): number {
    const fft = this.calculateFFT(values);
    const nyquist = sampleRate / 2;
    
    let maxMagnitude = 0;
    let dominantIndex = 0;
    
    for (let i = 1; i < fft.magnitudes.length; i++) { // Skip DC component
      if (fft.magnitudes[i] > maxMagnitude) {
        maxMagnitude = fft.magnitudes[i];
        dominantIndex = i;
      }
    }
    
    return (dominantIndex / fft.frequencies.length) * nyquist;
  }
}