import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { VictoryChart, VictoryLine, VictoryArea, VictoryAxis } from 'victory-native';
import { theme, createStyles } from '../theme/theme';

interface MiniTrendChartProps {
  scores: number[];
  title: string;
}

const { width } = Dimensions.get('window');

export function MiniTrendChart({ scores, title }: MiniTrendChartProps) {
  if (scores.length < 2) return null;

  const chartData = scores.map((score, index) => ({
    x: index + 1,
    y: score,
  }));

  const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const trend = scores.length > 1 ? scores[scores.length - 1] - scores[0] : 0;
  const trendColor = trend > 0 ? theme.colors.success : trend < 0 ? theme.colors.error : theme.colors.textSecondary;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.stats}>
          <Text style={styles.average}>ממוצע: {averageScore.toFixed(1)}</Text>
          <Text style={[styles.trend, { color: trendColor }]}>
            מגמה: {trend > 0 ? '+' : ''}{trend.toFixed(1)}
          </Text>
        </View>
      </View>
      
      <VictoryChart
        width={width - 40}
        height={120}
        padding={{ top: 10, bottom: 20, right: 20, left: 40 }}>
        
        <VictoryAxis 
          dependentAxis
          tickCount={3}
          style={{
            tickLabels: { fontSize: 10, fill: theme.colors.textSecondary },
            grid: { stroke: '#E2E8F0', strokeWidth: 1 },
          }}
        />
        
        <VictoryArea
          data={chartData}
          style={{
            data: { 
              fill: theme.colors.primary + '30', 
              stroke: theme.colors.primary, 
              strokeWidth: 2 
            }
          }}
          animate={{ duration: 500 }}
        />
        
        <VictoryLine
          data={chartData}
          style={{
            data: { stroke: theme.colors.primary, strokeWidth: 3 }
          }}
          animate={{ duration: 500 }}
        />
      </VictoryChart>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...createStyles.card('md'),
    marginBottom: theme.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  title: {
    ...createStyles.text('md', 'bold'),
  },
  stats: {
    alignItems: 'flex-end',
  },
  average: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
  },
  trend: {
    ...createStyles.text('sm', 'semibold'),
    marginTop: 2,
  },
});