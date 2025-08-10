import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { ArrowRight, Moon, Sun } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface AppHeaderProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  showThemeToggle?: boolean;
  onThemeToggle?: () => void;
}

export function AppHeader({ 
  title, 
  showBack = false, 
  onBack, 
  showThemeToggle = false, 
  onThemeToggle 
}: AppHeaderProps) {
  const theme = useTheme();
  
  const styles = StyleSheet.create({
    container: {
      backgroundColor: theme.colors.surface,
      paddingTop: StatusBar.currentHeight || 44,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
      elevation: theme.elevation.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
    },
    leftSection: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    backButton: {
      padding: theme.spacing.sm,
      marginRight: theme.spacing.sm,
      borderRadius: theme.radii.sm,
    },
    title: {
      ...theme.typography.h1,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      textAlign: 'right',
      flex: 1,
    },
    themeButton: {
      padding: theme.spacing.sm,
      borderRadius: theme.radii.sm,
    },
  });

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle={theme.isDark ? 'light-content' : 'dark-content'} 
        backgroundColor={theme.colors.surface} 
      />
      <View style={styles.content}>
        <View style={styles.leftSection}>
          {showBack && (
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={onBack}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ArrowRight size={24} color={theme.colors.onSurface} strokeWidth={2} />
            </TouchableOpacity>
          )}
          <Text style={styles.title}>{title}</Text>
        </View>
        
        {showThemeToggle && (
          <TouchableOpacity 
            style={styles.themeButton} 
            onPress={onThemeToggle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {theme.isDark ? (
              <Sun size={24} color={theme.colors.onSurface} strokeWidth={2} />
            ) : (
              <Moon size={24} color={theme.colors.onSurface} strokeWidth={2} />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}