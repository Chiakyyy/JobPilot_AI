import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export type StatusBadgeVariant =
  | 'saved'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'viewed'
  | 'unviewed'
  | 'neutral'
  | 'info';

interface StatusBadgeProps {
  variant: StatusBadgeVariant;
  label?: string;
  style?: ViewStyle;
}

interface BadgeConfig {
  bg: string;
  border: string;
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
  defaultLabel: string;
}

const BADGE_MAP: Record<StatusBadgeVariant, BadgeConfig> = {
  saved: {
    bg: colors.neutral.surfaceMuted,
    border: colors.neutral.border,
    text: colors.neutral.textSecondary,
    icon: 'bookmark-outline',
    defaultLabel: 'Enregistrée',
  },
  applied: {
    bg: colors.semantic.infoBg,
    border: colors.semantic.infoBorder,
    text: colors.semantic.infoText,
    icon: 'paper-plane-outline',
    defaultLabel: 'Postulé',
  },
  interview: {
    bg: colors.semantic.purpleBg,
    border: colors.semantic.purpleBorder,
    text: colors.semantic.purpleText,
    icon: 'calendar-outline',
    defaultLabel: 'Entretien',
  },
  offer: {
    bg: colors.semantic.successBg,
    border: colors.semantic.successBorder,
    text: colors.semantic.successText,
    icon: 'checkmark-circle-outline',
    defaultLabel: 'Offre',
  },
  rejected: {
    bg: colors.semantic.errorBg,
    border: colors.semantic.errorBorder,
    text: colors.semantic.errorText,
    icon: 'close-circle-outline',
    defaultLabel: 'Refusée',
  },
  viewed: {
    bg: colors.semantic.successBg,
    border: colors.semantic.successBorder,
    text: colors.semantic.successText,
    icon: 'eye-outline',
    defaultLabel: 'Vue par le recruteur',
  },
  unviewed: {
    bg: colors.neutral.surfaceMuted,
    border: colors.neutral.border,
    text: colors.neutral.textMuted,
    icon: 'eye-off-outline',
    defaultLabel: 'Non consultée',
  },
  neutral: {
    bg: colors.neutral.surfaceMuted,
    border: colors.neutral.border,
    text: colors.neutral.textSecondary,
    icon: 'ellipse-outline',
    defaultLabel: '',
  },
  info: {
    bg: colors.brand.primaryLight,
    border: colors.brand.primaryBorder,
    text: colors.brand.primary,
    icon: 'information-circle-outline',
    defaultLabel: '',
  },
};

// Renders a semantic pill badge pairing an icon with text for accessible status display.
export function StatusBadge({ variant, label, style }: StatusBadgeProps) {
  const config = BADGE_MAP[variant];
  const displayLabel = label ?? config.defaultLabel;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bg, borderColor: config.border },
        style,
      ]}
    >
      <Ionicons name={config.icon} size={13} color={config.text} />
      <Text style={[styles.label, { color: config.text }]} numberOfLines={1}>
        {displayLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  label: {
    ...typography.badge,
  },
});
