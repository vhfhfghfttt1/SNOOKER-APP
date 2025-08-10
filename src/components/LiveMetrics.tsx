import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Activity, Target, TrendingUp, Zap } from 'lucide-react-native';
import { SensorData } from '../domain/types';
import { theme, createStyles } from '../theme/theme';

interface LiveMetricsProps {
  metrics: {
    peakAcceleration: number;
    alignmentDeviation: number;
    wristTwist: number;
    followThroughDuration: number;
    stabilityIndex: number;
    currentScore: number;
  };
  isRecording: boolean;
  sensorData: SensorData | null;
}

export function LiveMetrics({ metrics, isRecording, sensorData }: LiveMetricsProps) {
  const pulseAnimation = useRef(new Animated.Value(1)).current;
  const scoreAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimation, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isRecording]);

  useEffect(() => {
    if (metrics.currentScore > 0) {
      Animated.sequence([
        Animated.timing(scoreAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(2000),
        Animated.timing(scoreAnimation, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [metrics.currentScore]);

  const MetricCard = ({ 
    icon: Icon, 
    title, 
    value, 
    unit, 
    color,
    animated = false 
  }: {
    icon: any;
    title: string;
    value: number;
    unit: string;
    color: string;
    animated?: boolean;
  }) => (
    <Animated.View 
      style={[
        styles.metricCard,
        animated && { transform: [{ scale: pulseAnimation }] }
      ]}>
      <View style={[styles.metricIcon, { backgroundColor: color + '20' }]}>
        <Icon size={20} color={color} strokeWidth={2.5} />
      </View>
      <Text style={styles.metricTitle}>{title}</Text>
      <Text style={[styles.metricValue, { color }]}>
        {value.toFixed(1)}{unit}
      </Text>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>מדדים חיים</Text>
      
      {/* Current Score Display */}
      {metrics.currentScore > 0 && (
        <Animated.View 
          style={[
            styles.scoreDisplay,
            {
              opacity: scoreAnimation,
              transform: [{
                scale: scoreAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.8, 1],
                })
              }]
            }
          ]}>
          <Text style={styles.scoreLabel}>ציון אחרון</Text>
          <Text style={[
            styles.scoreValue,
            { color: metrics.currentScore >= 70 ? theme.colors.success : 
                     metrics.currentScore >= 50 ? theme.colors.warning : 
                     theme.colors.error }
          ]}>
            {metrics.currentScore.toFixed(0)}
          </Text>
        </Animated.View>
      )}

      {/* Metrics Grid */}
      <View style={styles.metricsGrid}>
        <MetricCard
          icon={Zap}
          title="עוצמה"
          value={metrics.peakAcceleration}
          unit="g"
          color={theme.colors.primary}
          animated={isRecording}
        />
        
        <MetricCard
          icon={Target}
          title="יישור"
          value={metrics.alignmentDeviation}
          unit="°"
          color={theme.colors.secondary}
        />
        
        <MetricCard
          icon={Activity}
          title="סיבוב פרק"
          value={metrics.wristTwist}
          unit="°"
          color={theme.colors.warning}
        />
        
        <MetricCard
          icon={TrendingUp}
          title="יציבות"
          value={metrics.stabilityIndex}
          unit="%"
          color={theme.colors.success}
        />
      </View>

      {/* Raw Sensor Data (when recording) */}
      {isRecording && sensorData && (
        <View style={styles.sensorDataContainer}>
          <Text style={styles.sensorDataTitle}>נתוני חיישנים</Text>
          <View style={styles.sensorDataGrid}>
            <View style={styles.sensorDataRow}>
              <Text style={styles.sensorLabel}>תאוצה (g)</Text>
              <Text style={styles.sensorValue}>
                {sensorData.acceleration.x.toFixed(2)} | {sensorData.acceleration.y.toFixed(2)} | {sensorData.acceleration.z.toFixed(2)}
              </Text>
            </View>
            <View style={styles.sensorDataRow}>
              <Text style={styles.sensorLabel}>ג'יירוסקופ (°/s)</Text>
              <Text style={styles.sensorValue}>
                {(sensorData.gyroscope.x * 180 / Math.PI).toFixed(1)} | {(sensorData.gyroscope.y * 180 / Math.PI).toFixed(1)} | {(sensorData.gyroscope.z * 180 / Math.PI).toFixed(1)}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    ...createStyles.text('lg', 'bold'),
    marginBottom: theme.spacing.md,
  },
  scoreDisplay: {
    ...createStyles.card('lg'),
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  scoreLabel: {
    ...createStyles.text('md', 'semibold', theme.colors.textSecondary),
    marginBottom: theme.spacing.sm,
  },
  scoreValue: {
    ...createStyles.text('display', 'bold'),
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  metricCard: {
    width: '48%',
    ...createStyles.card('sm'),
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  metricIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  metricTitle: {
    ...createStyles.text('sm', 'semibold', theme.colors.textSecondary),
    marginBottom: theme.spacing.xs,
  },
  metricValue: {
    ...createStyles.text('lg', 'bold'),
  },
  sensorDataContainer: {
    ...createStyles.card('sm'),
    backgroundColor: '#F8FAFC',
  },
  sensorDataTitle: {
    ...createStyles.text('md', 'semibold'),
    marginBottom: theme.spacing.md,
  },
  sensorDataGrid: {
    gap: theme.spacing.sm,
  },
  sensorDataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sensorLabel: {
    ...createStyles.text('sm', 'semibold', theme.colors.primary),
  },
  sensorValue: {
    ...createStyles.text('xs', 'regular', theme.colors.text),
    fontFamily: 'monospace',
  },
});