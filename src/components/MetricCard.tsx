import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Circle } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface MetricCardProps {
  title: string;
  value: string;
  unit?: string;
  status: 'good' | 'warning' | 'error';
  icon?: React.ComponentType<any>;
}

export function MetricCard({ title, value, unit, status, icon: Icon }: MetricCardProps) {
  const theme = useTheme();
  
  const getStatusColor = () => {
    switch (status) {
      case 'good': return theme.colors.success;
      case 'warning': return theme.colors.warning;
      case 'error': return theme.colors.error;
      default: return theme.colors.primary;
    }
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
      borderRightWidth: 4,
      borderRightColor: getStatusColor(),
      minHeight: 100,
      justifyContent: 'space-between',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.sm,
    },
    title: {
      ...theme.typography.caption,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.textSecondary,
      textAlign: 'right',
      flex: 1,
    },
    statusIcon: {
      marginLeft: theme.spacing.xs,
    },
    valueContainer: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'flex-end',
    },
    value: {
      ...theme.typography.display,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      textAlign: 'right',
    },
    unit: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.textSecondary,
      marginLeft: theme.spacing.xs,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.statusIcon}>
          {Icon ? (
            <Icon size={16} color={getStatusColor()} strokeWidth={2} />
          ) : (
            <Circle size={8} color={getStatusColor()} fill={getStatusColor()} />
          )}
        </View>
        <Text style={styles.title}>{title}</Text>
      </View>
      
      <View style={styles.valueContainer}>
        {unit && <Text style={styles.unit}>{unit}</Text>}
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
}