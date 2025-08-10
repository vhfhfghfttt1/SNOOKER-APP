import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Share } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface ExportButtonProps {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  text?: string;
}

export function ExportButton({ 
  onPress, 
  loading = false, 
  disabled = false, 
  text = 'ייצא נתונים' 
}: ExportButtonProps) {
  const theme = useTheme();

  const styles = StyleSheet.create({
    button: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      elevation: theme.elevation.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      minHeight: 48,
      opacity: disabled ? 0.6 : 1,
    },
    text: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onPrimary,
      fontWeight: '700',
      marginLeft: theme.spacing.sm,
    },
  });

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.onPrimary} />
      ) : (
        <Share size={20} color={theme.colors.onPrimary} strokeWidth={2} />
      )}
      <Text style={styles.text}>{loading ? 'מייצא...' : text}</Text>
    </TouchableOpacity>
  );
}