import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';

interface SegmentedTabsProps {
  options: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

export function SegmentedTabs({ options, selectedIndex, onSelect }: SegmentedTabsProps) {
  const theme = useTheme();
  const translateX = useSharedValue(0);
  
  React.useEffect(() => {
    translateX.value = withTiming(selectedIndex * (100 / options.length), {
      duration: theme.animations.duration.fast,
    });
  }, [selectedIndex, options.length]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: `${translateX.value}%` }],
  }));

  const styles = StyleSheet.create({
    container: {
      backgroundColor: theme.colors.border,
      borderRadius: theme.radii.md,
      padding: 4,
      flexDirection: 'row',
      position: 'relative',
    },
    indicator: {
      position: 'absolute',
      top: 4,
      bottom: 4,
      width: `${100 / options.length}%`,
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.sm,
      elevation: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
    },
    option: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 44,
    },
    optionText: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onSurface,
      textAlign: 'center',
    },
    selectedText: {
      color: theme.colors.primary,
      fontWeight: '700',
    },
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.indicator, animatedStyle]} />
      {options.map((option, index) => (
        <TouchableOpacity
          key={index}
          style={styles.option}
          onPress={() => onSelect(index)}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.optionText,
            selectedIndex === index && styles.selectedText
          ]}>
            {option}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}