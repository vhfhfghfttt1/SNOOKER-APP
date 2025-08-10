import { SensorData, Vector3D, Quaternion } from '../domain/types';

export interface BiomechanicalMetrics {
  forearmAngle: number; // זוית הזרוע ביחס לקרקע (מעלות)
  postureStability: number; // יציבות עמידה (0-100)
  cueSpeed: number; // מהירות המקל (m/s)
  spinType: 'backspin' | 'topspin' | 'right' | 'left' | 'none';
  stabilityIndex: number; // מדד יציבות כללי (0-100)
  tremor: number; // רעד ברמה גבוהה (0-100)
}

export class BiomechanicalAnalyzer {
  private recentSamples: SensorData[] = [];
  private readonly maxSamples = 150; // 2 שניות ב-75Hz
  private baselineGravity: Vector3D = { x: 0, y: 0, z: -9.81 };
  private isCalibrated = false;

  processSample(sensorData: SensorData): BiomechanicalMetrics {
    // הוסף דגימה לחוצץ
    this.recentSamples.push(sensorData);
    if (this.recentSamples.length > this.maxSamples) {
      this.recentSamples.shift();
    }

    // כיול אוטומטי בהתחלה
    if (!this.isCalibrated && this.recentSamples.length > 50) {
      this.calibrateBaseline();
    }

    return {
      forearmAngle: this.calculateForearmAngle(sensorData),
      postureStability: this.calculatePostureStability(),
      cueSpeed: this.calculateCueSpeed(),
      spinType: this.detectSpin(),
      stabilityIndex: this.calculateStabilityIndex(),
      tremor: this.calculateTremor(),
    };
  }

  private calibrateBaseline(): void {
    // חישוב ממוצע כבידה לכיול
    const gravitySum = this.recentSamples.reduce(
      (sum, sample) => ({
        x: sum.x + sample.acceleration.x,
        y: sum.y + sample.acceleration.y,
        z: sum.z + sample.acceleration.z,
      }),
      { x: 0, y: 0, z: 0 }
    );

    const count = this.recentSamples.length;
    this.baselineGravity = {
      x: gravitySum.x / count,
      y: gravitySum.y / count,
      z: gravitySum.z / count,
    };

    this.isCalibrated = true;
    console.log('כיול ביומכני הושלם:', this.baselineGravity);
  }

  private calculateForearmAngle(sensorData: SensorData): number {
    // חישוב זוית הזרוע מהקווטרניון
    const { quaternion } = sensorData;
    
    // המרה מקווטרניון לזוויות אוילר
    const { pitch } = this.quaternionToEuler(quaternion);
    
    // זוית הזרוע ביחס לקרקע (90° = אנכי מושלם)
    const forearmAngle = 90 + (pitch * 180 / Math.PI);
    
    return Math.max(0, Math.min(180, forearmAngle));
  }

  private calculatePostureStability(): number {
    if (this.recentSamples.length < 30) return 0;

    // חישוב סטיית תאוצה ברגעים שקטים
    const recentAccel = this.recentSamples.slice(-30).map(s => s.acceleration);
    
    // חישוב סטיית תקן של התאוצה
    const meanAccel = this.calculateMeanVector(recentAccel);
    const variance = recentAccel.reduce((sum, accel) => {
      const diff = this.vectorMagnitude({
        x: accel.x - meanAccel.x,
        y: accel.y - meanAccel.y,
        z: accel.z - meanAccel.z,
      });
      return sum + diff * diff;
    }, 0) / recentAccel.length;

    const stability = Math.max(0, 100 - Math.sqrt(variance) * 50);
    return Math.min(100, stability);
  }

  private calculateCueSpeed(): number {
    if (this.recentSamples.length < 10) return 0;

    // חישוב מהירות מאינטגרציה של תאוצה
    const recent = this.recentSamples.slice(-10);
    let velocity = 0;
    
    for (let i = 1; i < recent.length; i++) {
      const dt = (recent[i].timestamp - recent[i-1].timestamp) / 1000;
      const accel = this.vectorMagnitude(recent[i].acceleration);
      velocity += accel * dt;
    }

    // החלקה והגבלה
    return Math.min(10, Math.max(0, velocity * 0.1));
  }

  private detectSpin(): 'backspin' | 'topspin' | 'right' | 'left' | 'none' {
    if (this.recentSamples.length < 20) return 'none';

    const recentGyro = this.recentSamples.slice(-20);
    
    // חישוב ממוצע מהירות זוויתית
    const avgGyro = recentGyro.reduce(
      (sum, sample) => ({
        x: sum.x + sample.gyroscope.x,
        y: sum.y + sample.gyroscope.y,
        z: sum.z + sample.gyroscope.z,
      }),
      { x: 0, y: 0, z: 0 }
    );

    avgGyro.x /= recentGyro.length;
    avgGyro.y /= recentGyro.length;
    avgGyro.z /= recentGyro.length;

    // המרה לדרגות לשנייה
    const gyroX = avgGyro.x * 180 / Math.PI;
    const gyroY = avgGyro.y * 180 / Math.PI;
    const gyroZ = avgGyro.z * 180 / Math.PI;

    // ספי זיהוי ספין
    const threshold = 15; // דרגות לשנייה

    if (Math.abs(gyroX) > threshold) {
      return gyroX > 0 ? 'topspin' : 'backspin';
    }
    
    if (Math.abs(gyroY) > threshold) {
      return gyroY > 0 ? 'right' : 'left';
    }

    return 'none';
  }

  private calculateStabilityIndex(): number {
    if (this.recentSamples.length < 50) return 0;

    const recent = this.recentSamples.slice(-50);
    
    // חישוב יציבות מתאוצה וג'יירוסקופ
    const accelStability = this.calculateVectorStability(
      recent.map(s => s.acceleration)
    );
    
    const gyroStability = this.calculateVectorStability(
      recent.map(s => s.gyroscope)
    );

    // משוקלל: 70% תאוצה, 30% ג'יירוסקופ
    return accelStability * 0.7 + gyroStability * 0.3;
  }

  private calculateTremor(): number {
    if (this.recentSamples.length < 30) return 0;

    // חישוב רעד מתדרים גבוהים בתאוצה
    const recent = this.recentSamples.slice(-30);
    const accelMagnitudes = recent.map(s => this.vectorMagnitude(s.acceleration));
    
    // חישוב סטיית תקן של עוצמת התאוצה
    const mean = accelMagnitudes.reduce((sum, val) => sum + val, 0) / accelMagnitudes.length;
    const variance = accelMagnitudes.reduce((sum, val) => sum + (val - mean) ** 2, 0) / accelMagnitudes.length;
    const stdDev = Math.sqrt(variance);

    // המרה לאחוזים (0-100)
    const tremor = Math.min(100, stdDev * 100);
    return tremor;
  }

  private calculateVectorStability(vectors: Vector3D[]): number {
    if (vectors.length === 0) return 0;

    const mean = this.calculateMeanVector(vectors);
    const deviations = vectors.map(v => this.vectorMagnitude({
      x: v.x - mean.x,
      y: v.y - mean.y,
      z: v.z - mean.z,
    }));

    const avgDeviation = deviations.reduce((sum, dev) => sum + dev, 0) / deviations.length;
    
    // המרה ליציבות (ככל שהסטייה קטנה יותר, היציבות גבוהה יותר)
    return Math.max(0, 100 - avgDeviation * 50);
  }

  private calculateMeanVector(vectors: Vector3D[]): Vector3D {
    if (vectors.length === 0) return { x: 0, y: 0, z: 0 };

    const sum = vectors.reduce(
      (acc, v) => ({
        x: acc.x + v.x,
        y: acc.y + v.y,
        z: acc.z + v.z,
      }),
      { x: 0, y: 0, z: 0 }
    );

    return {
      x: sum.x / vectors.length,
      y: sum.y / vectors.length,
      z: sum.z / vectors.length,
    };
  }

  private vectorMagnitude(vector: Vector3D): number {
    return Math.sqrt(vector.x ** 2 + vector.y ** 2 + vector.z ** 2);
  }

  private quaternionToEuler(q: Quaternion): { roll: number; pitch: number; yaw: number } {
    // המרה מקווטרניון לזוויות אוילר
    const { w, x, y, z } = q;

    // Roll (x-axis rotation)
    const sinr_cosp = 2 * (w * x + y * z);
    const cosr_cosp = 1 - 2 * (x * x + y * y);
    const roll = Math.atan2(sinr_cosp, cosr_cosp);

    // Pitch (y-axis rotation)
    const sinp = 2 * (w * y - z * x);
    const pitch = Math.abs(sinp) >= 1 ? 
      Math.sign(sinp) * Math.PI / 2 : 
      Math.asin(sinp);

    // Yaw (z-axis rotation)
    const siny_cosp = 2 * (w * z + x * y);
    const cosy_cosp = 1 - 2 * (y * y + z * z);
    const yaw = Math.atan2(siny_cosp, cosy_cosp);

    return { roll, pitch, yaw };
  }

  // פונקציות עזר נוספות
  getPostureWarning(angle: number): string | null {
    if (angle < 70) {
      return 'זוית זרוע נמוכה מדי - הרם את המרפק';
    }
    if (angle > 110) {
      return 'זוית זרוע גבוהה מדי - הנמך את המרפק';
    }
    return null;
  }

  getStabilityFeedback(stability: number): string {
    if (stability > 80) return 'יציבות מעולה';
    if (stability > 60) return 'יציבות טובה';
    if (stability > 40) return 'יציבות בינונית - נסה להירגע';
    return 'יציבות נמוכה - התמקד בנשימה';
  }

  getSpinFeedback(spin: string): string {
    const spinMessages = {
      'topspin': 'טופ-ספין זוהה - מצוין לשליטה',
      'backspin': 'באק-ספין זוהה - טוב לעצירה',
      'right': 'ספין ימני זוהה - בדוק יישור',
      'left': 'ספין שמאלי זוהה - בדוק יישור',
      'none': 'ללא ספין - מכה נקייה',
    };
    return spinMessages[spin as keyof typeof spinMessages] || 'ספין לא זוהה';
  }

  reset(): void {
    this.recentSamples = [];
    this.isCalibrated = false;
    this.baselineGravity = { x: 0, y: 0, z: -9.81 };
  }
}