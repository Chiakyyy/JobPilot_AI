import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';

interface FormInputProps extends TextInputProps {
  label?: string;
  helperText?: string;
  error?: string;
  rightAccessory?: React.ReactNode;
  containerStyle?: ViewStyle;
}

// Renders a labeled text input with focus highlight, optional right accessory, and inline error text.
export function FormInput({
  label,
  helperText,
  error,
  rightAccessory,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: FormInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrapper,
          isFocused && styles.focusedBorder,
          Boolean(error) && styles.errorBorder,
        ]}
      >
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={colors.neutral.textMuted}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {rightAccessory ? <View style={styles.accessory}>{rightAccessory}</View> : null}
      </View>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    ...typography.bodyMedium,
    fontSize: 14,
    color: colors.neutral.textPrimary,
  },
  inputWrapper: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.neutral.surface,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
  },
  focusedBorder: {
    borderColor: colors.neutral.borderFocus,
    borderWidth: 1.5,
  },
  errorBorder: {
    borderColor: colors.semantic.errorText,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.neutral.textPrimary,
    paddingVertical: spacing.sm,
  },
  accessory: {
    marginLeft: spacing.sm,
  },
  errorText: {
    fontSize: 12,
    color: colors.semantic.errorText,
    fontWeight: '500',
  },
  helperText: {
    fontSize: 12,
    color: colors.neutral.textMuted,
  },
});
