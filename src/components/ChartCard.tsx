import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { useTheme } from '../hooks/useTheme';

interface ChartCardProps {
  title: string;
  data: number[];
  labels?: string[];
  color?: string;
  showGrid?: boolean;
}

const { width } = Dimensions.get('window');

export function ChartCard({ 
  title, 
  data, 
  labels = [], 
  color,
  showGrid = true 
}: ChartCardProps) {
  const theme = useTheme();
  
  const chartColor = color || theme.colors.primary;
  
  const chartData = {
    labels: labels.length > 0 ? labels : data.map((_, i) => `${i + 1}`),
    datasets: [{
      data: data.length > 0 ? data : [0],
      color: (opacity = 1) => `${chartColor}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
      strokeWidth: 3,
    }],
  };

  const chartConfig = {
    backgroundColor: theme.colors.surfaceAlt,
    backgroundGradientFrom: theme.colors.surfaceAlt,
    backgroundGradientTo: theme.colors.surfaceAlt,
    decimalPlaces: 1,
    color: (opacity = 1) => `${chartColor}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
    labelColor: (opacity = 1) => `${theme.colors.textSecondary}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
    style: {
      borderRadius: theme.radii.md,
    },
    propsForDots: {
      r: '4',
      strokeWidth: '2',
      stroke: chartColor,
    },
    propsForBackgroundLines: {
      strokeDasharray: showGrid ? '5,5' : '0,0',
      stroke: theme.colors.border,
      strokeWidth: 1,
    },
  };

  const styles = StyleSheet.create({
    container: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      elevation: theme.elevation.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      marginBottom: theme.spacing.md,
    },
    title: {
      ...theme.typography.h2,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      textAlign: 'right',
      marginBottom: theme.spacing.md,
    },
    chartContainer: {
      alignItems: 'center',
      borderRadius: theme.radii.sm,
      overflow: 'hidden',
    },
  });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.chartContainer}>
        <LineChart
          data={chartData}
          width={width - (theme.spacing.lg * 2) - (theme.spacing.md * 2)}
          height={180}
          chartConfig={chartConfig}
          bezier
          style={{
            borderRadius: theme.radii.sm,
          }}
          withHorizontalLabels={true}
          withVerticalLabels={true}
          withDots={true}
          withShadow={false}
          withInnerLines={showGrid}
          withOuterLines={false}
        />
      </View>
    </View>
  );
}