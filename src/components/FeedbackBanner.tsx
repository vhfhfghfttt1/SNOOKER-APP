import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSequence,
  runOnJS
} from 'react-native-reanimated';
import { TriangleAlert as AlertTriangle, CircleCheck as CheckCircle, Info } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface FeedbackBannerProps {
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
  visible: boolean;
  onHide?: () => void;
  autoHide?: boolean;
  duration?: number;
}

export function FeedbackBanner({ 
  message, 
  type, 
  visible, 
  onHide,
  autoHide = true,
  duration = 3000 
}: FeedbackBannerProps) {
  const theme = useTheme();
  const translateY = useSharedValue(-100);
  const opacity = useSharedValue(0);

  const getTypeConfig = () => {
    switch (type) {
      case 'success':
        return {
          backgroundColor: theme.colors.success,
          icon: CheckCircle,
          textColor: '#FFFFFF',
        };
      case 'warning':
        return {
          backgroundColor: theme.colors.warning,
          icon: AlertTriangle,
          textColor: '#FFFFFF',
        };
      case 'error':
        return {
          backgroundColor: theme.colors.error,
          icon: AlertTriangle,
          textColor: '#FFFFFF',
        };
      case 'info':
      default:
        return {
          backgroundColor: theme.colors.primary,
          icon: Info,
          textColor: '#FFFFFF',
        };
    }
  };

  const typeConfig = getTypeConfig();
  const Icon = typeConfig.icon;

  useEffect(() => {
    if (visible) {
      translateY.value = withTiming(0, { duration: theme.animations.duration.fast });
      opacity.value = withTiming(1, { duration: theme.animations.duration.fast });
      
      if (autoHide) {
        setTimeout(() => {
          translateY.value = withTiming(-100, { duration: theme.animations.duration.fast });
          opacity.value = withTiming(0, { 
            duration: theme.animations.duration.fast 
          }, () => {
            if (onHide) {
              runOnJS(onHide)();
            }
          });
        }, duration);
      }
    } else {
      translateY.value = withTiming(-100, { duration: theme.animations.duration.fast });
      opacity.value = withTiming(0, { duration: theme.animations.duration.fast });
    }
  }, [visible, autoHide, duration]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const styles = StyleSheet.create({
    container: {
      position: 'absolute',
      top: 0,
      left: theme.spacing.lg,
      right: theme.spacing.lg,
      backgroundColor: typeConfig.backgroundColor,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      elevation: theme.elevation.modal,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      zIndex: 1000,
    },
    icon: {
      marginLeft: theme.spacing.sm,
    },
    message: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: typeConfig.textColor,
      textAlign: 'right',
      flex: 1,
    },
  });

  if (!visible && opacity.value === 0) {
    return null;
  }

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <Icon size={20} color={typeConfig.textColor} strokeWidth={2} style={styles.icon} />
      <Text style={styles.message}>{message}</Text>
    </Animated.View>
  );
}