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

interface SecondaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

// Renders a tactile secondary outlined button with accessible touch height and loading state.
export function SecondaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  destructive = false,
  icon,
  style,
  textStyle,
}: SecondaryButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        destructive ? styles.destructiveBorder : styles.defaultBorder,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={destructive ? colors.semantic.errorText : colors.brand.primary}
        />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.text,
              destructive && styles.destructiveText,
              isDisabled && styles.disabledText,
              textStyle,
            ]}
          >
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
    backgroundColor: colors.neutral.surface,
    borderWidth: 1,
  },
  defaultBorder: {
    borderColor: colors.neutral.border,
  },
  destructiveBorder: {
    borderColor: colors.semantic.errorBorder,
    backgroundColor: colors.semantic.errorBg,
  },
  disabled: {
    backgroundColor: colors.neutral.surfaceMuted,
    borderColor: colors.neutral.border,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  text: {
    color: colors.neutral.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  destructiveText: {
    color: colors.semantic.errorText,
  },
  disabledText: {
    color: colors.neutral.disabledText,
  },
});
