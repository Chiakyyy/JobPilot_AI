import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radii, shadows, spacing } from '@/theme/tokens';

interface AppCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  elevated?: boolean;
  muted?: boolean;
  padded?: boolean;
}

// Renders an elevated surface card with a subtle border and consistent padding.
export function AppCard({
  children,
  style,
  elevated = true,
  muted = false,
  padded = true,
}: AppCardProps) {
  return (
    <View
      style={[
        styles.card,
        elevated && shadows.sm,
        muted && styles.muted,
        padded && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.neutral.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.neutral.border,
  },
  muted: {
    backgroundColor: colors.neutral.surfaceMuted,
  },
  padded: {
    padding: spacing.lg,
  },
});
