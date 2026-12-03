import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { colors, radii, spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

// Renders a tactile primary action button with accessible touch height and loading state.
export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  destructive = false,
  icon,
  style,
  textStyle,
}: PrimaryButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        destructive ? styles.destructive : styles.primary,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.neutral.textInverse} />
      ) : (
        <>
          {icon}
          <Text style={[styles.text, isDisabled && styles.disabledText, textStyle]}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  primary: {
    backgroundColor: colors.brand.primary,
  },
  destructive: {
    backgroundColor: colors.semantic.errorText,
  },
  disabled: {
    backgroundColor: colors.neutral.disabledBg,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  text: {
    color: colors.neutral.textInverse,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledText: {
    color: colors.neutral.disabledText,
  },
});
