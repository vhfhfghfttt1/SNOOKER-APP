import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { CircleCheck as CheckCircle, TriangleAlert as AlertTriangle, Info } from 'lucide-react-native';
import { theme, createStyles } from '../theme/theme';

interface FeedbackDisplayProps {
  message: string;
  score: number;
  isVisible: boolean;
}

export function FeedbackDisplay({ message, score, isVisible }: FeedbackDisplayProps) {
  const slideAnimation = useRef(new Animated.Value(0)).current;
  const opacityAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isVisible && message) {
      Animated.parallel([
        Animated.timing(slideAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnimation, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnimation, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isVisible, message]);

  const getFeedbackIcon = () => {
    if (score >= 70) return CheckCircle;
    if (score >= 50) return Info;
    return AlertTriangle;
  };

  const getFeedbackColor = () => {
    if (score >= 70) return theme.colors.success;
    if (score >= 50) return theme.colors.warning;
    return theme.colors.error;
  };

  const getFeedbackBackgroundColor = () => {
    if (score >= 70) return '#F0FDF4';
    if (score >= 50) return '#FFFBEB';
    return '#FEF2F2';
  };

  const FeedbackIcon = getFeedbackIcon();
  const feedbackColor = getFeedbackColor();
  const backgroundColor = getFeedbackBackgroundColor();

  if (!isVisible || !message) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnimation,
          transform: [{
            translateY: slideAnimation.interpolate({
              inputRange: [0, 1],
              outputRange: [50, 0],
            })
          }]
        }
      ]}>
      <View style={[styles.feedbackCard, { backgroundColor, borderColor: feedbackColor }]}>
        <FeedbackIcon size={24} color={feedbackColor} strokeWidth={2.5} />
        <View style={styles.feedbackContent}>
          <Text style={[styles.feedbackScore, { color: feedbackColor }]}>
            {score > 0 ? score.toFixed(0) : ''}
          </Text>
          <Text style={styles.feedbackMessage}>{message}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: theme.spacing.md,
  },
  feedbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    borderWidth: 2,
    ...theme.shadows.md,
  },
  feedbackContent: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  feedbackScore: {
    ...createStyles.text('xl', 'bold'),
    textAlign: 'right',
  },
  feedbackMessage: {
    ...createStyles.text('md', 'regular'),
    marginTop: theme.spacing.xs,
    lineHeight: theme.typography.lineHeights.normal * theme.typography.sizes.md,
  },
});