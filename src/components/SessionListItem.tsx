import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Calendar, Clock, TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface SessionListItemProps {
  date: string;
  duration: string;
  score: number;
  strokes: number;
  trend: 'up' | 'down' | 'neutral';
  onPress?: () => void;
}

export function SessionListItem({ 
  date, 
  duration, 
  score, 
  strokes, 
  trend, 
  onPress 
}: SessionListItemProps) {
  const theme = useTheme();
  
  const getTrendIcon = () => {
    switch (trend) {
      case 'up':
        return <TrendingUp size={16} color={theme.colors.success} strokeWidth={2} />;
      case 'down':
        return <TrendingDown size={16} color={theme.colors.error} strokeWidth={2} />;
      case 'neutral':
      default:
        return <Minus size={16} color={theme.colors.textSecondary} strokeWidth={2} />;
    }
  };

  const styles = StyleSheet.create({
    container: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.sm,
      elevation: theme.elevation.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.sm,
    },
    dateContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    dateText: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      marginLeft: theme.spacing.xs,
    },
    trendContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    statItem: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statValue: {
      ...theme.typography.h2,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.primary,
      marginLeft: theme.spacing.xs,
    },
    statLabel: {
      ...theme.typography.caption,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.textSecondary,
      marginLeft: theme.spacing.xs,
    },
    scoreContainer: {
      alignItems: 'flex-end',
    },
    scoreValue: {
      ...theme.typography.display,
      fontFamily: theme.fontFamily.primary,
      color: score >= 80 ? theme.colors.success : 
             score >= 60 ? theme.colors.warning : 
             theme.colors.error,
    },
    scoreLabel: {
      ...theme.typography.caption,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.textSecondary,
    },
  });

  const Component = onPress ? TouchableOpacity : View;

  return (
    <Component style={styles.container} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.dateContainer}>
          <Calendar size={16} color={theme.colors.textSecondary} strokeWidth={2} />
          <Text style={styles.dateText}>{date}</Text>
        </View>
        <View style={styles.trendContainer}>
          {getTrendIcon()}
        </View>
      </View>
      
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Clock size={16} color={theme.colors.textSecondary} strokeWidth={2} />
          <Text style={styles.statValue}>{duration}</Text>
          <Text style={styles.statLabel}>דקות</Text>
        </View>
        
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{strokes}</Text>
          <Text style={styles.statLabel}>מכות</Text>
        </View>
        
        <View style={styles.scoreContainer}>
          <Text style={styles.scoreValue}>{score.toFixed(1)}</Text>
          <Text style={styles.scoreLabel}>ציון</Text>
        </View>
      </View>
    </Component>
  );
}