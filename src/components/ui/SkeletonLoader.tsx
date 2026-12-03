import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radii, spacing } from '@/theme/tokens';

interface SkeletonLoaderProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

// Renders an animated placeholder block for loading states.
export function SkeletonLoader({
  width = '100%',
  height = 16,
  borderRadius = radii.sm,
  style,
}: SkeletonLoaderProps) {
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        { width, height, borderRadius, opacity },
        style,
      ]}
    />
  );
}

// Renders a multi-line card skeleton placeholder for list and dashboard loading states.
export function SkeletonCard({ style }: { style?: ViewStyle }) {
  return (
    <View style={[styles.card, style]}>
      <SkeletonLoader width="60%" height={18} />
      <SkeletonLoader width="40%" height={14} />
      <SkeletonLoader width="90%" height={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.neutral.surfaceMuted,
  },
  card: {
    backgroundColor: colors.neutral.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
