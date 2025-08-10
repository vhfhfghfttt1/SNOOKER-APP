import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CircleCheck as CheckCircle, TriangleAlert as AlertTriangle, Circle as XCircle } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface StanceBadgeProps {
  status: 'stable' | 'unstable' | 'incorrect_angle';
  angle?: number;
}

export function StanceBadge({ status, angle }: StanceBadgeProps) {
  const theme = useTheme();
  
  const getStatusConfig = () => {
    switch (status) {
      case 'stable':
        return {
          text: 'יציב',
          backgroundColor: theme.colors.success,
          textColor: '#FFFFFF',
          icon: CheckCircle,
        };
      case 'unstable':
        return {
          text: 'לא יציב',
          backgroundColor: theme.colors.warning,
          textColor: '#FFFFFF',
          icon: AlertTriangle,
        };
      case 'incorrect_angle':
        return {
          text: angle ? `יד לא ב-90° (${angle.toFixed(0)}°)` : 'יד לא ב-90°',
          backgroundColor: theme.colors.error,
          textColor: '#FFFFFF',
          icon: XCircle,
        };
      default:
        return {
          text: 'לא ידוע',
          backgroundColor: theme.colors.textSecondary,
          textColor: '#FFFFFF',
          icon: AlertTriangle,
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  const styles = StyleSheet.create({
    container: {
      backgroundColor: config.backgroundColor,
      borderRadius: theme.radii.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
    },
    icon: {
      marginLeft: theme.spacing.xs,
    },
    text: {
      ...theme.typography.caption,
      fontFamily: theme.fontFamily.primary,
      color: config.textColor,
      fontWeight: '700',
    },
  });

  return (
    <View style={styles.container}>
      <Icon size={14} color={config.textColor} strokeWidth={2} style={styles.icon} />
      <Text style={styles.text}>{config.text}</Text>
    </View>
  );
}