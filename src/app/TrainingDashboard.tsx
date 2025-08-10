import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Play, Pause, Square } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import * as KeepAwake from 'expo-keep-awake';

// Import new design system components
import { AppHeader } from '../components/AppHeader';
import { MetricCard } from '../components/MetricCard';
import { FeedbackBanner } from '../components/FeedbackBanner';
import { StanceBadge } from '../components/StanceBadge';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { useTheme } from '../hooks/useTheme';

// Existing imports
import { usePhoneSensors } from '../sensors/usePhoneSensors';
import { BleClient } from '../sensors/BleClient';
import { BiomechanicalAnalyzer, BiomechanicalMetrics } from '../processing/BiomechanicalAnalyzer';
import { RealtimeFeedback } from '../feedback/RealtimeFeedback';
import { PostureMonitor } from '../components/PostureMonitor';
import { SignalProcessor } from '../processing/SignalProcessor';
import { StrokeSegmenter } from '../processing/StrokeSegmenter';
import { FeatureExtractor } from '../processing/FeatureExtractor';
import { SpinClassifier } from '../processing/SpinClassifier';
import { StrokeScorer } from '../processing/StrokeScorer';
import { FeedbackPolicy } from '../feedback/FeedbackPolicy';
import { DatabaseManager } from '../storage/db';
import { SettingsService } from '../services/SettingsService';

import { SensorData, StrokeData, Session, AppSettings, BiomechanicalProfile } from '../domain/types';
import { TimeUtils } from '../utils/time';

export default function TrainingDashboard() {
  const theme = useTheme();
  
  // Core state management
  const [mode, setMode] = useState<'phone' | 'ble'>('phone');
  const [isRecording, setIsRecording] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackType, setFeedbackType] = useState<'success' | 'warning' | 'error' | 'info'>('info');
  const [liveMetrics, setLiveMetrics] = useState({
    peakAcceleration: 0,
    alignmentDeviation: 0,
    wristTwist: 0,
    followThroughDuration: 0,
    stabilityIndex: 0,
    currentScore: 0,
  });
  const [sampleRateIndex, setSampleRateIndex] = useState(1); // 75Hz default
  const [connectionStatus, setConnectionStatus] = useState({
    connected: false,
    deviceName: '',
    signalStrength: 0,
    packetLossRate: 0,
    batteryLevel: 0,
    deviceStatus: 'disconnected',
  });
  const [bleConnecting, setBleConnecting] = useState(false);
  const [biomechanicalMetrics, setBiomechanicalMetrics] = useState<BiomechanicalMetrics>({
    forearmAngle: 90,
    postureStability: 0,
    cueSpeed: 0,
    spinType: 'none',
    stabilityIndex: 0,
    tremor: 0,
  });

  const sampleRates = [50, 75, 100];

  // Core processing pipeline
  const phoneSensors = usePhoneSensors();
  const bleClient = useRef(new BleClient());
  const biomechanicalAnalyzer = useRef(new BiomechanicalAnalyzer());
  const realtimeFeedback = useRef(new RealtimeFeedback());
  const signalProcessor = useRef<SignalProcessor | null>(null);
  const strokeSegmenter = useRef(new StrokeSegmenter());
  const featureExtractor = useRef(new FeatureExtractor());
  const spinClassifier = useRef(new SpinClassifier());
  const strokeScorer = useRef<StrokeScorer | null>(null);
  const feedbackPolicy = useRef(new FeedbackPolicy());
  const database = useRef(DatabaseManager.getInstance());

  // Session tracking
  const sessionTimer = useRef<NodeJS.Timeout>();
  const sessionStartTime = useRef<number>(0);
  const strokeCount = useRef(0);
  const scoreSum = useRef(0);
  const bestScore = useRef(0);

  useEffect(() => {
    initializeApp();
    return cleanup;
  }, []);

  useEffect(() => {
    if (mode === 'phone') {
      setupPhoneSensors();
    } else {
      setupBLEConnection();
    }
  }, [mode]);

  const initializeApp = async () => {
    try {
      await database.current.initialize();
      const appSettings = await SettingsService.getSettings();
      setSettings(appSettings);
      
      // Initialize signal processor with sample rate
      signalProcessor.current = new SignalProcessor(appSettings.sampleRate);
      
      // Default biomechanical profile
      const profile: BiomechanicalProfile = {
        height: 175,
        armLength: 65,
        dominantHand: 'right',
        experienceLevel: 'intermediate',
      };
      strokeScorer.current = new StrokeScorer(profile);
      
      // Configure feedback systems
      feedbackPolicy.current.updateSettings(appSettings);
      
      realtimeFeedback.current.setFeedbackEnabled(
        appSettings.ttsEnabled, 
        appSettings.hapticsEnabled
      );
      realtimeFeedback.current.setSensitivity(
        appSettings.sensitivity > 0.8 ? 'high' : 
        appSettings.sensitivity > 0.5 ? 'medium' : 'low'
      );
      
    } catch (error) {
      Alert.alert('שגיאה', 'נכשל באתחול האפליקציה');
    }
  };

  const setupPhoneSensors = () => {
    // Phone sensors handled by usePhoneSensors hook
  };

  const setupBLEConnection = () => {
    // Setup BLE callbacks for watch connection
    bleClient.current.onSensorData = processSensorData;
    bleClient.current.onConnectionChange = (connected) => {
      setConnectionStatus(prev => ({ 
        ...prev, 
        connected,
        deviceStatus: connected ? 'connected' : 'disconnected'
      }));
    };
    bleClient.current.onError = (error) => {
      Alert.alert('שגיאת BLE', error);
    };
    bleClient.current.onPacketLoss = (lossRate) => {
      setConnectionStatus(prev => ({ ...prev, packetLossRate: lossRate }));
    };
    bleClient.current.onBatteryUpdate = (level) => {
      setConnectionStatus(prev => ({ ...prev, batteryLevel: level }));
    };
    bleClient.current.onStatusUpdate = (status) => {
      setConnectionStatus(prev => ({ ...prev, deviceStatus: status }));
    };
  };

  const processSensorData = (sensorData: SensorData) => {
    // Main sensor data processing pipeline
    if (!signalProcessor.current || !isRecording) return;
    
    // Real-time biomechanical analysis
    const bioMetrics = biomechanicalAnalyzer.current.processSample(sensorData);
    setBiomechanicalMetrics(bioMetrics);
    
    // Real-time posture feedback
    if (sessionActive) {
      realtimeFeedback.current.processMetrics(bioMetrics);
    }
    
    // Signal processing pipeline
    const processedData = signalProcessor.current.processSample(sensorData);
    
    // Update live metrics display
    updateLiveMetrics(processedData);
    
    // Stroke detection and analysis
    const buffer = signalProcessor.current.getBuffer();
    const strokeSegment = strokeSegmenter.current.detectStroke(buffer);
    
    if (strokeSegment) {
      processDetectedStroke(strokeSegment, buffer);
    }
  };

  const updateLiveMetrics = (sensorData: SensorData) => {
    // Update real-time metric displays
    const acceleration = Math.sqrt(
      sensorData.acceleration.x ** 2 + 
      sensorData.acceleration.y ** 2 + 
      sensorData.acceleration.z ** 2
    );
    
    const gyroMagnitude = Math.sqrt(
      sensorData.gyroscope.x ** 2 + 
      sensorData.gyroscope.y ** 2 + 
      sensorData.gyroscope.z ** 2
    );
    
    setLiveMetrics(prev => ({
      ...prev,
      peakAcceleration: Math.max(prev.peakAcceleration * 0.95, acceleration), // Decay + peak
      wristTwist: Math.abs(sensorData.gyroscope.z) * (180 / Math.PI), // Z-axis rotation
      stabilityIndex: Math.max(0, 100 - gyroMagnitude * 10), // Inverse of gyro magnitude
    }));
  };

  const processDetectedStroke = async (segment: any, buffer: SensorData[]) => {
    // Complete stroke analysis pipeline
    try {
      // 1. Extract stroke features
      const features = featureExtractor.current.extractFeatures(segment);
      
      // 2. Classify spin type
      const spinType = spinClassifier.current.classifySpin(segment);
      
      // 3. Calculate score and generate flags
      const score = strokeScorer.current!.calculateScore(features);
      const flags = strokeScorer.current!.generateFlags(features);
      
      // 4. Create stroke data record
      const strokeData: StrokeData = {
        sessionId: currentSession!.id,
        timestamp: Date.now(),
        features,
        overallScore: score,
        spinType,
        flags,
        rawSensorData: buffer.slice(-50), // Keep raw data for analysis
      };
      
      // 5. Save to SQLite database
      await database.current.saveStroke(strokeData);
      
      // 6. Update session statistics
      strokeCount.current++;
      scoreSum.current += score;
      bestScore.current = Math.max(bestScore.current, score);
      
      const averageScore = scoreSum.current / strokeCount.current;
      
      await database.current.updateSession(currentSession!.id, {
        totalStrokes: strokeCount.current,
        averageScore,
        bestScore: bestScore.current,
      });
      
      // 7. Update UI displays
      setRecentScores(prev => [...prev.slice(-9), score]);
      setLiveMetrics(prev => ({ ...prev, currentScore: score }));
      
      // 8. Provide intelligent feedback
      await feedbackPolicy.current.provideFeedback(strokeData);
      
      // 9. Show feedback banner
      const feedbackText = generateFeedbackText(strokeData);
      setFeedbackMessage(feedbackText);
      setFeedbackType(score >= 70 ? 'success' : score >= 50 ? 'warning' : 'error');
      setFeedbackVisible(true);
      
      // Auto-hide after 3 seconds
      setTimeout(() => setFeedbackVisible(false), 3000);
      
    } catch (error) {
      console.error('Error processing stroke:', error);
    }
  };

  const generateFeedbackText = (strokeData: StrokeData): string => {
    // Generate concise Hebrew feedback text
    const { overallScore, flags, spinType } = strokeData;
    
    if (overallScore >= 85) {
      return `מכה מצוינת! ציון: ${overallScore}`;
    } else if (overallScore >= 70) {
      return `מכה טובה! ציון: ${overallScore}`;
    } else if (flags.length > 0) {
      // Map flags to Hebrew descriptions
      const flagMessages = {
        alignment_deviation: 'סטיית יישור',
        excessive_twist: 'סיבוב יתר',
        short_follow_through: 'Follow-through קצר',
        poor_linearity: 'קו לא ישר',
        unstable_stroke: 'חוסר יציבות',
      };
      
      const primaryFlag = flags[0];
      const message = flagMessages[primaryFlag as keyof typeof flagMessages] || 'דורש שיפור';
      return `${message} - ציון: ${overallScore}`;
    }
    
    return `ציון: ${overallScore} - המשך להתאמן`;
  };

  const startSession = async () => {
    // Start new training session
    try {
      sessionStartTime.current = Date.now();
      strokeCount.current = 0;
      scoreSum.current = 0;
      bestScore.current = 0;
      
      const session: Omit<Session, 'id'> = {
        startTime: sessionStartTime.current,
        endTime: null,
        totalStrokes: 0,
        averageScore: 0,
        bestScore: 0,
        notes: '',
        mode,
      };
      
      const sessionId = await database.current.saveSession(session);
      setCurrentSession({ ...session, id: sessionId });
      setSessionActive(true);
      
      // Reset all analyzers and feedback systems
      realtimeFeedback.current.reset();
      biomechanicalAnalyzer.current.reset();
      strokeSegmenter.current.reset();
      featureExtractor.current.reset();
      
      // Start session timer for UI updates
      sessionTimer.current = setInterval(() => {
        // Timer updates handled by UI re-renders
      }, 1000);
      
      // Keep screen awake during active session
      KeepAwake.activateKeepAwake();
      
    } catch (error) {
      Alert.alert('שגיאה', 'נכשל בהתחלת סשן');
    }
  };

  const stopSession = async () => {
    // End training session and provide summary
    try {
      if (sessionTimer.current) {
        clearInterval(sessionTimer.current);
      }
      
      if (currentSession) {
        await database.current.updateSession(currentSession.id, {
          endTime: Date.now(),
        });
        
        // Provide Hebrew session summary via TTS
        const averageScore = strokeCount.current > 0 ? scoreSum.current / strokeCount.current : 0;
        await feedbackPolicy.current.provideSessionSummary(
          strokeCount.current,
          averageScore,
          0, // Improvement calculation
          []
        );
      }
      
      setSessionActive(false);
      setIsRecording(false);
      setCurrentSession(null);
      
      // Reset all systems
      realtimeFeedback.current.reset();
      biomechanicalAnalyzer.current.reset();
      
      // Stop sensor streams
      if (mode === 'phone') {
        await phoneSensors.stop();
      } else {
        await bleClient.current.sendControlCommand({ cmd: 'stop' });
      }
      
      // Allow screen sleep
      KeepAwake.deactivateKeepAwake();
      
    } catch (error) {
      Alert.alert('שגיאה', 'נכשל בסיום סשן');
    }
  };

  const toggleRecording = async () => {
    // Toggle sensor recording with proper Hz setting
    try {
      if (!sessionActive) {
        await startSession();
      }
      
      if (isRecording) {
        // Stop sensor recording
        if (mode === 'phone') {
          await phoneSensors.stop();
        } else {
          await bleClient.current.sendControlCommand({ cmd: 'stop' });
        }
        setIsRecording(false);
      } else {
        // Start sensor recording at configured Hz
        if (mode === 'phone') {
          await phoneSensors.start(sampleRates[sampleRateIndex]);
        } else {
          await bleClient.current.sendControlCommand({ 
            cmd: 'start',
            hz: sampleRates[sampleRateIndex],
          });
        }
        setIsRecording(true);
      }
    } catch (error) {
      Alert.alert('שגיאה', 'נכשל בשינוי מצב הקלטה');
    }
  };

  const connectBLE = async () => {
    setBleConnecting(true);
    try {
      await bleClient.current.scanAndConnect();
    } catch (error) {
      Alert.alert('שגיאת חיבור', 'נכשל בחיבור לשעון');
    } finally {
      setBleConnecting(false);
    }
  };

  const disconnectBLE = async () => {
    try {
      await bleClient.current.disconnect();
      setConnectionStatus(prev => ({ 
        ...prev, 
        connected: false, 
        deviceName: '',
        deviceStatus: 'disconnected'
      }));
    } catch (error) {
      Alert.alert('שגיאה', 'נכשל בניתוק מהשעון');
    }
  };

  const getStanceStatus = (): 'stable' | 'unstable' | 'incorrect_angle' => {
    if (biomechanicalMetrics.forearmAngle < 80 || biomechanicalMetrics.forearmAngle > 100) {
      return 'incorrect_angle';
    }
    return biomechanicalMetrics.stabilityIndex > 70 ? 'stable' : 'unstable';
  };

  const handlePostureWarning = (warning: string) => {
    setFeedbackMessage(warning);
    setFeedbackType('warning');
    setFeedbackVisible(true);
  };

  const cleanup = () => {
    if (sessionTimer.current) {
      clearInterval(sessionTimer.current);
    }
    KeepAwake.deactivateKeepAwake();
  };

  // Process phone sensor data when available
  useEffect(() => {
    if (mode === 'phone' && phoneSensors.sensorData) {
      processSensorData(phoneSensors.sensorData);
    }
  }, [phoneSensors.sensorData, mode]);

  const sessionDuration = sessionActive 
    ? TimeUtils.calculateSessionDuration(sessionStartTime.current)
    : 0;

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.surface,
    },
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
    },
    modeSelector: {
      marginTop: theme.spacing.lg,
      marginBottom: theme.spacing.lg,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.lg,
    },
    metricCardContainer: {
      width: '48%',
      marginBottom: theme.spacing.md,
    },
    sessionInfo: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.lg,
      elevation: theme.elevation.card,
    },
    sessionTitle: {
      ...theme.typography.h2,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      textAlign: 'center',
      marginBottom: theme.spacing.sm,
    },
    sessionStats: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },
    sessionStat: {
      alignItems: 'center',
    },
    sessionStatValue: {
      ...theme.typography.display,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.primary,
    },
    sessionStatLabel: {
      ...theme.typography.caption,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.textSecondary,
      marginTop: 4,
    },
    controlsSection: {
      alignItems: 'center',
      marginVertical: theme.spacing.xl,
    },
    mainButton: {
      backgroundColor: isRecording ? theme.colors.error : theme.colors.primary,
      borderRadius: theme.radii.lg,
      paddingVertical: theme.spacing.lg,
      paddingHorizontal: theme.spacing.xl,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 200,
      elevation: theme.elevation.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
    },
    buttonText: {
      ...theme.typography.h2,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onPrimary,
      marginLeft: theme.spacing.sm,
    },
    stopButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceAlt,
      borderWidth: 2,
      borderColor: theme.colors.error,
      marginTop: theme.spacing.md,
    },
    stopButtonText: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.error,
      marginLeft: theme.spacing.sm,
    },
    bottomSection: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: theme.spacing.lg,
      marginBottom: theme.spacing.xl,
    },
    sampleRateContainer: {
      flex: 1,
      marginLeft: theme.spacing.md,
    },
    bleConnectionContainer: {
      marginBottom: theme.spacing.lg,
    },
  });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      <AppHeader title="אימון חי" />
      
      <FeedbackBanner
        message={feedbackMessage}
        type={feedbackType}
        visible={feedbackVisible}
        onHide={() => setFeedbackVisible(false)}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Mode Selection */}
        <View style={styles.modeSelector}>
          <SegmentedTabs
            options={['חיישני טלפון', 'שעון BLE']}
            selectedIndex={mode === 'phone' ? 0 : 1}
            onSelect={(index) => setMode(index === 0 ? 'phone' : 'ble')}
          />
        </View>

        {/* BLE Connection Button */}
        {mode === 'ble' && (
          <View style={styles.bleConnectionContainer}>
            <BleConnectionButton
              connected={connectionStatus.connected}
              connecting={bleConnecting}
              onConnect={connectBLE}
              onDisconnect={disconnectBLE}
              deviceName={connectionStatus.deviceName}
            />
          </View>
        )}

        {/* Metrics Grid - 2x2 Layout */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCardContainer}>
            <MetricCard
              title="עוצמה"
              value={liveMetrics.peakAcceleration.toFixed(1)}
              unit="g"
              status={liveMetrics.peakAcceleration > 8 ? 'good' : 
                     liveMetrics.peakAcceleration > 5 ? 'warning' : 'error'}
            />
          </View>
          
          <View style={styles.metricCardContainer}>
            <MetricCard
              title="סטייה"
              value={liveMetrics.alignmentDeviation.toFixed(1)}
              unit="°"
              status={liveMetrics.alignmentDeviation < 5 ? 'good' : 
                     liveMetrics.alignmentDeviation < 10 ? 'warning' : 'error'}
            />
          </View>
          
          <View style={styles.metricCardContainer}>
            <MetricCard
              title="טוויסט"
              value={liveMetrics.wristTwist.toFixed(1)}
              unit="°"
              status={liveMetrics.wristTwist < 7 ? 'good' : 
                     liveMetrics.wristTwist < 12 ? 'warning' : 'error'}
            />
          </View>
          
          <View style={styles.metricCardContainer}>
            <MetricCard
              title="Follow-through"
              value={liveMetrics.followThroughDuration.toFixed(0)}
              unit="ms"
              status={liveMetrics.followThroughDuration > 120 ? 'good' : 
                     liveMetrics.followThroughDuration > 80 ? 'warning' : 'error'}
            />
          </View>
        </View>

        {/* Active Session Information */}
        {sessionActive && (
          <View style={styles.sessionInfo}>
            <Text style={styles.sessionTitle}>סשן פעיל</Text>
            <View style={styles.sessionStats}>
              <View style={styles.sessionStat}>
                <Text style={styles.sessionStatValue}>{strokeCount.current}</Text>
                <Text style={styles.sessionStatLabel}>מכות</Text>
              </View>
              <View style={styles.sessionStat}>
                <Text style={styles.sessionStatValue}>
                  {TimeUtils.formatDuration(sessionDuration)}
                </Text>
                <Text style={styles.sessionStatLabel}>זמן</Text>
              </View>
              <View style={styles.sessionStat}>
                <Text style={styles.sessionStatValue}>
                  {strokeCount.current > 0 ? (scoreSum.current / strokeCount.current).toFixed(1) : '0.0'}
                </Text>
                <Text style={styles.sessionStatLabel}>ציון ממוצע</Text>
              </View>
            </View>
          </View>
        )}

        {/* Main Control Buttons */}
        <View style={styles.controlsSection}>
          <TouchableOpacity
            style={[
              styles.mainButton,
            ]}
            onPress={toggleRecording}
            disabled={mode === 'ble' && !connectionStatus.connected}>
            {isRecording ? (
              <Pause size={32} color="#FFFFFF" strokeWidth={2.5} />
            ) : sessionActive ? (
              <Play size={32} color="#FFFFFF" strokeWidth={2.5} />
            ) : (
              <Activity size={32} color="#FFFFFF" strokeWidth={2.5} />
            )}
            <Text style={styles.buttonText}>
              {isRecording ? 'השהה' : sessionActive ? 'המשך' : 'התחל אימון'}
            </Text>
          </TouchableOpacity>

          {sessionActive && (
            <TouchableOpacity
              style={styles.stopButton}
              onPress={stopSession}>
              <Square size={24} color="#DC2626" strokeWidth={2.5} />
              <Text style={styles.stopButtonText}>סיים סשן</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Bottom Section: Stance Badge + Sample Rate */}
        <View style={styles.bottomSection}>
          <StanceBadge 
            status={getStanceStatus()} 
            angle={biomechanicalMetrics.forearmAngle}
          />
          
          <View style={styles.sampleRateContainer}>
            <SegmentedTabs
              options={['50Hz', '75Hz', '100Hz']}
              selectedIndex={sampleRateIndex}
              onSelect={setSampleRateIndex}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}