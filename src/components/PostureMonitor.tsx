import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Target, TriangleAlert as AlertTriangle, CircleCheck as CheckCircle, Activity } from 'lucide-react-native';
import { BiomechanicalMetrics } from '../processing/BiomechanicalAnalyzer';
import { theme, createStyles } from '../theme/theme';

interface PostureMonitorProps {
  metrics: BiomechanicalMetrics;
  isActive: boolean;
  onPostureWarning: (warning: string) => void;
}

export function PostureMonitor({ metrics, isActive, onPostureWarning }: PostureMonitorProps) {
  const warningAnimation = useRef(new Animated.Value(0)).current;
  const lastWarningTime = useRef(0);

  useEffect(() => {
    checkPostureWarnings();
  }, [metrics]);

  const checkPostureWarnings = () => {
    const now = Date.now();
    if (now - lastWarningTime.current < 3000) return; // 3 second cooldown

    let warning = '';

    // Check forearm angle (optimal: 90° ± 10°)
    if (metrics.forearmAngle < 80) {
      warning = `זוית זרוע נמוכה: ${metrics.forearmAngle.toFixed(0)}° — הרם את המרפק`;
    } else if (metrics.forearmAngle > 100) {
      warning = `זוית זרוע גבוהה: ${metrics.forearmAngle.toFixed(0)}° — הנמך את המרפק`;
    }

    // Check stability during setup
    if (metrics.postureStability < 60 && isActive) {
      warning = `עמידה לא יציבה: ${metrics.postureStability.toFixed(0)}% — התייצב לפני המכה`;
    }

    // Check for excessive tremor
    if (metrics.tremor > 70) {
      warning = `רעד גבוה: ${metrics.tremor.toFixed(0)}% — נשום עמוק והירגע`;
    }

    if (warning && onPostureWarning) {
      onPostureWarning(warning);
      lastWarningTime.current = now;
      
      // Trigger warning animation
      Animated.sequence([
        Animated.timing(warningAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(2000),
        Animated.timing(warningAnimation, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  };

  const getAngleStatus = () => {
    if (metrics.forearmAngle >= 80 && metrics.forearmAngle <= 100) {
      return { icon: CheckCircle, color: theme.colors.success, text: 'זוית מושלמת' };
    } else if (metrics.forearmAngle >= 70 && metrics.forearmAngle <= 110) {
      return { icon: AlertTriangle, color: theme.colors.warning, text: 'זוית סבירה' };
    } else {
      return { icon: AlertTriangle, color: theme.colors.error, text: 'זוית לא תקינה' };
    }
  };

  const getStabilityStatus = () => {
    if (metrics.stabilityIndex > 80) {
      return { icon: CheckCircle, color: theme.colors.success, text: 'יציבות מעולה' };
    } else if (metrics.stabilityIndex > 60) {
      return { icon: Activity, color: theme.colors.warning, text: 'יציבות בינונית' };
    } else {
      return { icon: AlertTriangle, color: theme.colors.error, text: 'חוסר יציבות' };
    }
  };

  const angleStatus = getAngleStatus();
  const stabilityStatus = getStabilityStatus();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>מוניטור עמידה</Text>
      
      <View style={styles.metricsRow}>
        {/* Forearm Angle */}
        <View style={[styles.metricCard, { borderLeftColor: angleStatus.color }]}>
          <angleStatus.icon size={20} color={angleStatus.color} strokeWidth={2} />
          <Text style={[styles.metricValue, { color: angleStatus.color }]}>
            {metrics.forearmAngle.toFixed(0)}°
          </Text>
          <Text style={styles.metricLabel}>זוית זרוע</Text>
          <Text style={[styles.statusText, { color: angleStatus.color }]}>
            {angleStatus.text}
          </Text>
        </View>

        {/* Stability */}
        <View style={[styles.metricCard, { borderLeftColor: stabilityStatus.color }]}>
          <stabilityStatus.icon size={20} color={stabilityStatus.color} strokeWidth={2} />
          <Text style={[styles.metricValue, { color: stabilityStatus.color }]}>
            {metrics.stabilityIndex.toFixed(0)}%
          </Text>
          <Text style={styles.metricLabel}>יציבות</Text>
          <Text style={[styles.statusText, { color: stabilityStatus.color }]}>
            {stabilityStatus.text}
          </Text>
        </View>
      </View>

      {/* Posture Stability Bar */}
      <View style={styles.stabilityContainer}>
        <Text style={styles.stabilityLabel}>יציבות עמידה</Text>
        <View style={styles.stabilityBar}>
          <View 
            style={[
              styles.stabilityFill,
              { 
                width: `${metrics.postureStability}%`,
                backgroundColor: metrics.postureStability > 80 ? theme.colors.success : 
                               metrics.postureStability > 60 ? theme.colors.warning : 
                               theme.colors.error,
              }
            ]} 
          />
        </View>
        <Text style={styles.stabilityValue}>{metrics.postureStability.toFixed(0)}%</Text>
      </View>

      {/* Tremor Indicator */}
      {metrics.tremor > 30 && (
        <Animated.View 
          style={[
            styles.tremorWarning,
            {
              opacity: warningAnimation,
              transform: [{
                scale: warningAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.9, 1],
                })
              }]
            }
          ]}>
          <AlertTriangle size={16} color={theme.colors.warning} strokeWidth={2} />
          <Text style={styles.tremorText}>
            רעד: {metrics.tremor.toFixed(0)}% — נסה להירגע
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...createStyles.card('md'),
    marginBottom: theme.spacing.lg,
  },
  title: {
    ...createStyles.text('md', 'bold'),
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    alignItems: 'center',
    borderLeftWidth: 3,
  },
  metricValue: {
    ...createStyles.text('lg', 'bold'),
    marginTop: theme.spacing.xs,
  },
  metricLabel: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
    marginTop: theme.spacing.xs,
  },
  statusText: {
    ...createStyles.text('xs', 'semibold'),
    marginTop: theme.spacing.xs,
  },
  stabilityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  stabilityLabel: {
    ...createStyles.text('sm', 'semibold', theme.colors.textSecondary),
    width: 80,
  },
  stabilityBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginHorizontal: theme.spacing.sm,
    overflow: 'hidden',
  },
  stabilityFill: {
    height: '100%',
    borderRadius: 4,
  },
  stabilityValue: {
    ...createStyles.text('sm', 'semibold'),
    width: 40,
    textAlign: 'left',
  },
  tremorWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tremorText: {
    ...createStyles.text('sm', 'semibold', theme.colors.warning),
    marginRight: theme.spacing.sm,
    flex: 1,
  },
});