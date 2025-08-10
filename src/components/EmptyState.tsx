import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FileX, Activity, Settings } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface EmptyStateProps {
  type: 'no_data' | 'no_sessions' | 'no_settings';
  title?: string;
  description?: string;
}

export function EmptyState({ type, title, description }: EmptyStateProps) {
  const theme = useTheme();
  
  const getEmptyStateConfig = () => {
    switch (type) {
      case 'no_data':
        return {
          icon: FileX,
          title: title || 'אין נתונים עדיין',
          description: description || 'התחל אימון כדי לראות נתונים כאן',
        };
      case 'no_sessions':
        return {
          icon: Activity,
          title: title || 'אין סשנים עדיין',
          description: description || 'בצע אימון ראשון כדי לראות היסטוריה',
        };
      case 'no_settings':
        return {
          icon: Settings,
          title: title || 'אין הגדרות זמינות',
          description: description || 'בדוק את ההגדרות מאוחר יותר',
        };
      default:
        return {
          icon: FileX,
          title: 'אין נתונים',
          description: 'נסה שוב מאוחר יותר',
        };
    }
  };

  const config = getEmptyStateConfig();
  const Icon = config.icon;

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.xl * 2,
    },
    iconContainer: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.lg,
    },
    title: {
      ...theme.typography.h1,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      textAlign: 'center',
      marginBottom: theme.spacing.sm,
    },
    description: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      lineHeight: 24,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Icon size={32} color={theme.colors.textSecondary} strokeWidth={1.5} />
      </View>
      <Text style={styles.title}>{config.title}</Text>
      <Text style={styles.description}>{config.description}</Text>
    </View>
  );
}