import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii, shadows, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';

interface SelectDropdownProps {
  label: string;
  value: string;
  options: string[];
  placeholder?: string;
  error?: string;
  onSelect: (value: string) => void;
}

// Renders an accessible modal dropdown selector that works inside scroll views without clipping.
export function SelectDropdown({
  label,
  value,
  options,
  placeholder = 'Sélectionner une option',
  error,
  onSelect,
}: SelectDropdownProps) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setVisible(true)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.trigger,
          Boolean(error) && styles.errorBorder,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[styles.triggerText, !value && styles.placeholderText]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.neutral.textMuted} />
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal
        visible={visible}
        animationType="fade"
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setVisible(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label}</Text>
              <Pressable onPress={() => setVisible(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.neutral.textMuted} />
              </Pressable>
            </View>

            <ScrollView style={styles.optionsList} showsVerticalScrollIndicator={false}>
              {options.map((option) => {
                const isSelected = value === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => {
                      onSelect(option);
                      setVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      isSelected && styles.optionRowSelected,
                      pressed && styles.optionRowPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                    {isSelected ? (
                      <Ionicons name="checkmark" size={20} color={colors.brand.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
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
  },
  trigger: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.neutral.surface,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  errorBorder: {
    borderColor: colors.semantic.errorText,
  },
  pressed: {
    opacity: 0.85,
  },
  triggerText: {
    flex: 1,
    fontSize: 15,
    color: colors.neutral.textPrimary,
  },
  placeholderText: {
    color: colors.neutral.textMuted,
  },
  errorText: {
    fontSize: 12,
    color: colors.semantic.errorText,
    fontWeight: '500',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.neutral.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    maxHeight: '70%',
    gap: spacing.md,
    ...shadows.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    ...typography.h3,
  },
  optionsList: {
    flexGrow: 0,
  },
  optionRow: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  optionRowSelected: {
    backgroundColor: colors.brand.primaryLight,
  },
  optionRowPressed: {
    backgroundColor: colors.neutral.surfaceMuted,
  },
  optionText: {
    fontSize: 15,
    color: colors.neutral.textPrimary,
    fontWeight: '500',
  },
  optionTextSelected: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
});
