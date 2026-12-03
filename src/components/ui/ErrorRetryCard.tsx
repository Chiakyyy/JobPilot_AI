import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { AppCard } from './AppCard';
import { SecondaryButton } from './SecondaryButton';

interface ErrorRetryCardProps {
  title?: string;
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  style?: ViewStyle;
}

// Renders an error state card with a clear message and a retry button.
export function ErrorRetryCard({
  title = 'Une erreur est survenue',
  message,
  onRetry,
  retryLabel = 'Réessayer',
  style,
}: ErrorRetryCardProps) {
  return (
    <AppCard style={[styles.card, style] as unknown as ViewStyle}>
      <View style={styles.iconCircle}>
        <Ionicons name="alert-circle-outline" size={26} color={colors.semantic.errorText} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <SecondaryButton title={retryLabel} onPress={onRetry} style={styles.button} />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    borderColor: colors.semantic.errorBorder,
    backgroundColor: colors.semantic.errorBg,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: colors.neutral.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h3,
    color: colors.semantic.errorText,
    textAlign: 'center',
  },
  message: {
    ...typography.caption,
    color: colors.semantic.errorText,
    textAlign: 'center',
  },
  button: {
    marginTop: spacing.xs,
    minWidth: 140,
  },
});
