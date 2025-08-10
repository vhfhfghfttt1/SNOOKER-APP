import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Activity, Target, TrendingUp, Zap, TriangleAlert as AlertTriangle, CircleCheck as CheckCircle } from 'lucide-react-native';
import { BiomechanicalMetrics } from '../processing/BiomechanicalAnalyzer';
import { theme, createStyles } from '../theme/theme';

interface BiomechanicalDashboardProps {
  metrics: BiomechanicalMetrics;
  isActive: boolean;
  connectionStats: {
    packetLossRate: number;
    batteryLevel: number;
    deviceStatus: string;
  };
}

const { width } = Dimensions.get('window');

export function BiomechanicalDashboard({ 
  metrics, 
  isActive, 
  connectionStats 
}: BiomechanicalDashboardProps) {
  const pulseAnimation = useRef(new Animated.Value(1)).current;
  const angleHistory = useRef<number[]>([]);
  const stabilityHistory = useRef<number[]>([]);
  const speedHistory = useRef<number[]>([]);

  useEffect(() => {
    if (isActive) {
      // אנימציית דופק לאינדיקטור פעיל
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimation, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnimation, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // עדכון היסטוריה
      angleHistory.current.push(metrics.forearmAngle);
      stabilityHistory.current.push(metrics.stabilityIndex);
      speedHistory.current.push(metrics.cueSpeed);

      // שמירה על 20 נקודות אחרונות
      if (angleHistory.current.length > 20) {
        angleHistory.current.shift();
        stabilityHistory.current.shift();
        speedHistory.current.shift();
      }
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isActive, metrics]);

  const getAngleColor = (angle: number): string => {
    if (angle >= 80 && angle <= 100) return theme.colors.success;
    if (angle >= 70 && angle <= 110) return theme.colors.warning;
    return theme.colors.error;
  };

  const getStabilityColor = (stability: number): string => {
    if (stability > 80) return theme.colors.success;
    if (stability > 60) return theme.colors.warning;
    return theme.colors.error;
  };

  const getSpinIcon = (spinType: string) => {
    switch (spinType) {
      case 'topspin': return '↑';
      case 'backspin': return '↓';
      case 'right': return '→';
      case 'left': return '←';
      default: return '○';
    }
  };

  const getSpinColor = (spinType: string): string => {
    switch (spinType) {
      case 'topspin': return theme.colors.success;
      case 'backspin': return theme.colors.primary;
      case 'right': case 'left': return theme.colors.warning;
      default: return theme.colors.textSecondary;
    }
  };

  const chartConfig = {
    backgroundColor: theme.colors.surface,
    backgroundGradientFrom: theme.colors.surface,
    backgroundGradientTo: theme.colors.surface,
    decimalPlaces: 1,
    color: (opacity = 1) => `rgba(30, 64, 175, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(100, 116, 139, ${opacity})`,
    style: {
      borderRadius: theme.borderRadius.md,
    },
    propsForDots: {
      r: '3',
      strokeWidth: '1',
      stroke: theme.colors.primary,
    },
  };

  return (
    <View style={styles.container}>
      {/* סטטוס חיבור */}
      <View style={styles.connectionStatus}>
        <Animated.View 
          style={[
            styles.statusIndicator,
            { 
              backgroundColor: isActive ? theme.colors.success : theme.colors.error,
              transform: [{ scale: isActive ? pulseAnimation : 1 }]
            }
          ]} 
        />
        <Text style={styles.statusText}>
          {isActive ? 'מחובר ופעיל' : 'לא פעיל'}
        </Text>
        
        {isActive && (
          <View style={styles.connectionInfo}>
            <Text style={styles.batteryText}>
              🔋 {connectionStats.batteryLevel}%
            </Text>
            <Text style={styles.packetLossText}>
              📡 {connectionStats.packetLossRate.toFixed(1)}%
            </Text>
          </View>
        )}
      </View>

      {/* מדדים עיקריים */}
      <View style={styles.metricsGrid}>
        {/* זוית זרוע */}
        <View style={[styles.metricCard, { borderLeftColor: getAngleColor(metrics.forearmAngle) }]}>
          <Target size={24} color={getAngleColor(metrics.forearmAngle)} strokeWidth={2} />
          <Text style={styles.metricValue}>{metrics.forearmAngle.toFixed(1)}°</Text>
          <Text style={styles.metricLabel}>זוית זרוע</Text>
          {(metrics.forearmAngle < 70 || metrics.forearmAngle > 110) && (
            <AlertTriangle size={16} color={theme.colors.error} />
          )}
        </View>

        {/* יציבות */}
        <View style={[styles.metricCard, { borderLeftColor: getStabilityColor(metrics.stabilityIndex) }]}>
          <Activity size={24} color={getStabilityColor(metrics.stabilityIndex)} strokeWidth={2} />
          <Text style={styles.metricValue}>{metrics.stabilityIndex.toFixed(0)}%</Text>
          <Text style={styles.metricLabel}>יציבות</Text>
          {metrics.stabilityIndex > 80 && (
            <CheckCircle size={16} color={theme.colors.success} />
          )}
        </View>

        {/* מהירות */}
        <View style={styles.metricCard}>
          <Zap size={24} color={theme.colors.accent} strokeWidth={2} />
          <Text style={styles.metricValue}>{metrics.cueSpeed.toFixed(1)}</Text>
          <Text style={styles.metricLabel}>מהירות (m/s)</Text>
        </View>

        {/* ספין */}
        <View style={[styles.metricCard, { borderLeftColor: getSpinColor(metrics.spinType) }]}>
          <Text style={[styles.spinIcon, { color: getSpinColor(metrics.spinType) }]}>
            {getSpinIcon(metrics.spinType)}
          </Text>
          <Text style={styles.metricValue}>{metrics.spinType}</Text>
          <Text style={styles.metricLabel}>ספין</Text>
        </View>
      </View>

      {/* גרף יציבות בזמן אמת */}
      {stabilityHistory.current.length > 5 && (
        <View style={styles.chartContainer}>
          <Text style={styles.chartTitle}>יציבות בזמן אמת</Text>
          <LineChart
            data={{
              labels: Array.from({ length: stabilityHistory.current.length }, (_, i) => 
                i % 5 === 0 ? `${i}s` : ''
              ),
              datasets: [{
                data: stabilityHistory.current,
                color: (opacity = 1) => `rgba(15, 118, 110, ${opacity})`,
                strokeWidth: 2,
              }],
            }}
            width={width - 40}
            height={120}
            chartConfig={chartConfig}
            bezier
            style={styles.chart}
          />
        </View>
      )}

      {/* אזהרות ופידבק */}
      <View style={styles.feedbackContainer}>
        {metrics.forearmAngle < 70 && (
          <View style={[styles.warningCard, { backgroundColor: '#FEF2F2' }]}>
            <AlertTriangle size={20} color={theme.colors.error} />
            <Text style={styles.warningText}>זוית זרוע נמוכה - הרם את המרפק</Text>
          </View>
        )}
        
        {metrics.forearmAngle > 110 && (
          <View style={[styles.warningCard, { backgroundColor: '#FEF2F2' }]}>
            <AlertTriangle size={20} color={theme.colors.error} />
            <Text style={styles.warningText}>זוית זרוע גבוהה - הנמך את המרפק</Text>
          </View>
        )}

        {metrics.tremor > 50 && (
          <View style={[styles.warningCard, { backgroundColor: '#FFFBEB' }]}>
            <AlertTriangle size={20} color={theme.colors.warning} />
            <Text style={styles.warningText}>רעד גבוה - נסה להירגע ולנשום עמוק</Text>
          </View>
        )}

        {metrics.stabilityIndex > 85 && (
          <View style={[styles.successCard, { backgroundColor: '#F0FDF4' }]}>
            <CheckCircle size={20} color={theme.colors.success} />
            <Text style={styles.successText}>יציבות מעולה! המשך כך</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: theme.spacing.lg,
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.lg,
    ...theme.shadows.sm,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: theme.spacing.sm,
  },
  statusText: {
    ...createStyles.text('md', 'semibold'),
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  connectionInfo: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  batteryText: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
  },
  packetLossText: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
    alignItems: 'center',
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
    ...theme.shadows.sm,
  },
  metricValue: {
    ...createStyles.text('xl', 'bold', theme.colors.text),
    marginTop: theme.spacing.xs,
  },
  metricLabel: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
    marginTop: theme.spacing.xs,
  },
  spinIcon: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  chartContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    ...theme.shadows.sm,
  },
  chartTitle: {
    ...createStyles.text('md', 'semibold'),
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  chart: {
    borderRadius: theme.borderRadius.sm,
  },
  feedbackContainer: {
    gap: theme.spacing.sm,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  warningText: {
    ...createStyles.text('sm', 'semibold', theme.colors.error),
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  successText: {
    ...createStyles.text('sm', 'semibold', theme.colors.success),
    flex: 1,
    marginRight: theme.spacing.sm,
  },
});