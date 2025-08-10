export interface SensorData {
  timestamp: number;
  acceleration: Vector3D;
  gyroscope: Vector3D;
  magnetometer: Vector3D;
  quaternion: Quaternion;
}

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  w: number;
  x: number;
  y: number;
  z: number;
}

export interface StrokeFeatures {
  peakAcceleration: number;
  followThroughDuration: number;
  cueActionLinearity: number;
  wristTwist: number;
  cueAlignmentDeviation: number;
  gripPressureProxy: number;
  jerkRMS: number;
  stabilityIndex: number;
}

export interface StrokeData {
  id?: number;
  sessionId: number;
  timestamp: number;
  features: StrokeFeatures;
  overallScore: number;
  spinType: SpinType;
  flags: string[];
  rawSensorData?: SensorData[];
}

export type SpinType = 'topspin' | 'backspin' | 'sideL' | 'sideR' | 'none';

export interface Session {
  id: number;
  startTime: number;
  endTime: number | null;
  totalStrokes: number;
  averageScore: number;
  bestScore: number;
  notes: string;
  mode: 'phone' | 'ble';
}

export interface CalibrationData {
  baselineHeading: number;
  deviceOrientation: 'portrait' | 'landscape';
  lastCalibration: number | null;
  biomechanicalProfile: BiomechanicalProfile;
}

export interface BiomechanicalProfile {
  height: number; // cm
  armLength: number; // cm
  dominantHand: 'right' | 'left';
  experienceLevel: 'beginner' | 'intermediate' | 'advanced' | 'professional';
  customThresholds?: Partial<StrokeThresholds>;
}

export interface StrokeThresholds {
  minPeakAcceleration: number;
  maxWristTwist: number;
  minFollowThrough: number;
  maxAlignmentDeviation: number;
  minStabilityIndex: number;
}

export interface AppSettings {
  ttsEnabled: boolean;
  ttsVolume: number;
  ttsLanguage: 'he' | 'en';
  hapticsEnabled: boolean;
  hapticsIntensity: 'light' | 'medium' | 'heavy';
  feedbackFrequency: number;
  sampleRate: 50 | 75 | 100;
  sensitivity: number;
  bleMode: boolean;
  keepScreenOn: boolean;
  exportFormat: 'csv' | 'json' | 'both';
}

export interface BLEPacket {
  version: number;
  flags: number;
  sequence: number;
  baseTimestamp: number;
  samples: BLESample[];
  crc16: number;
}

export interface BLESample {
  acceleration: Vector3D;
  gyroscope: Vector3D;
  magnetometer: Vector3D;
  quaternion: Quaternion;
  deltaTime: number;
}

export interface BLEControlCommand {
  cmd: 'start' | 'stop' | 'setRate' | 'sync';
  hz?: number;
  batchSize?: number;
}

export interface BLEHeartbeat {
  hb: number;
  ts: number;
  batteryLevel?: number;
  sensorStatus?: string;
}

export interface FeedbackData {
  message: string;
  type: 'success' | 'warning' | 'error';
  haptic: 'light' | 'medium' | 'heavy';
  priority: 'low' | 'medium' | 'high';
  drill?: string;
}

export interface TrendData {
  date: string;
  averageScore: number;
  totalStrokes: number;
  consistency: number;
  improvement: number;
}

export interface DrillRecommendation {
  id: string;
  title: string;
  description: string;
  targetFlags: string[];
  duration: number;
  difficulty: 'easy' | 'medium' | 'hard';
}