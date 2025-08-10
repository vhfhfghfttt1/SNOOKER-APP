export const BLE_CONFIG = {
  SERVICE_UUID: '0000AB10-0000-1000-8000-00805F9B34FB',
  CHARACTERISTICS: {
    SENSOR_STREAM: '0000AB11-0000-1000-8000-00805F9B34FB',
    CONTROL: '0000AB12-0000-1000-8000-00805F9B34FB',
    CONFIG: '0000AB13-0000-1000-8000-00805F9B34FB',
    HEARTBEAT: '0000AB14-0000-1000-8000-00805F9B34FB',
  },
  MTU_TARGET: 247,
  PACKET_TIMEOUT: 5000,
  HEARTBEAT_INTERVAL: 2000,
  SYNC_INTERVAL: 30000,
} as const;

export const SENSOR_CONFIG = {
  SAMPLE_RATES: [50, 75, 100] as const,
  DEFAULT_RATE: 75,
  BUFFER_SIZE: 300, // 3-4 seconds at 75Hz
  BATCH_SIZES: [8, 10, 12] as const,
  DEFAULT_BATCH: 10,
} as const;

export const PROCESSING_CONFIG = {
  STROKE_DETECTION: {
    JERK_THRESHOLD: 50,
    Z_SCORE_THRESHOLD: 2.5,
    COOLDOWN_MS: 2000,
    MIN_SAMPLES: 50,
  },
  FILTERS: {
    HAMPEL_WINDOW: 11,
    HAMPEL_K: 3,
    LOWPASS_FC: 5,
    HIGHPASS_FC: 10,
    COMPLEMENTARY_ALPHA: 0.98,
  },
  SEGMENTATION: {
    WINDOW_SIZE: 150, // 2 seconds at 75Hz
    IMPACT_SEARCH_WINDOW: 50,
    FOLLOWTHROUGH_MIN: 80,
  },
} as const;

export const SCORING_WEIGHTS = {
  peakAcceleration: 0.15,
  followThroughDuration: 0.15,
  cueActionLinearity: 0.25,
  wristTwist: 0.15,
  cueAlignmentDeviation: 0.20,
  stabilityIndex: 0.10,
} as const;

export const DEFAULT_THRESHOLDS = {
  minPeakAcceleration: 8.0,
  maxWristTwist: 8.0,
  minFollowThrough: 100,
  maxAlignmentDeviation: 10.0,
  minStabilityIndex: 60.0,
} as const;

export const FEEDBACK_CONFIG = {
  COOLDOWN_MS: 1500,
  MAX_QUEUE_SIZE: 3,
  TTS_RATE: 0.9,
  TTS_PITCH: 1.0,
} as const;

export const UI_CONFIG = {
  ANIMATION_DURATION: 300,
  CHART_UPDATE_INTERVAL: 100,
  STATS_UPDATE_INTERVAL: 500,
  COLORS: {
    primary: '#1E40AF',
    secondary: '#0F766E',
    accent: '#D97706',
    success: '#059669',
    warning: '#D97706',
    error: '#DC2626',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#1E293B',
    textSecondary: '#64748B',
  },
} as const;