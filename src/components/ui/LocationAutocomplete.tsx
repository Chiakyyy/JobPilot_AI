import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LOCATION_SUGGESTIONS } from '@/data/locations';
import { colors, radii, shadows, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';
import { FormInput } from './FormInput';

interface LocationAutocompleteProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
}

// Normalizes text by lowercasing and stripping diacritics for accent-insensitive matching.
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Renders a location input with live accent-insensitive autocomplete suggestions and a clear button.
export function LocationAutocomplete({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder = 'ex. Casablanca, Maroc ou Télétravail',
  error,
}: LocationAutocompleteProps) {
  const [isFocused, setIsFocused] = useState(false);

  const suggestions = useMemo(() => {
    const query = normalizeText(value.trim());
    if (!query) {
      return LOCATION_SUGGESTIONS.slice(0, 6);
    }
    return LOCATION_SUGGESTIONS.filter((loc) =>
      normalizeText(loc).includes(query)
    ).slice(0, 6);
  }, [value]);

  const showDropdown =
    isFocused &&
    suggestions.length > 0 &&
    !(suggestions.length === 1 && normalizeText(suggestions[0]) === normalizeText(value.trim()));

  return (
    <View style={styles.container}>
      <FormInput
        label={label}
        value={value}
        placeholder={placeholder}
        error={error}
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          setTimeout(() => setIsFocused(false), 150);
          onBlur?.();
        }}
        onChangeText={(text) => {
          onChangeText(text);
          if (!isFocused) {
            setIsFocused(true);
          }
        }}
        rightAccessory={
          value.length > 0 ? (
            <Pressable
              onPress={() => onChangeText('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Effacer la localisation"
            >
              <Ionicons name="close-circle" size={18} color={colors.neutral.textMuted} />
            </Pressable>
          ) : (
            <Ionicons name="location-outline" size={18} color={colors.neutral.textMuted} />
          )
        }
      />

      {showDropdown ? (
        <View style={styles.dropdown}>
          {suggestions.map((item) => (
            <Pressable
              key={item}
              onPress={() => {
                onChangeText(item);
                setIsFocused(false);
              }}
              style={({ pressed }) => [
                styles.suggestionRow,
                pressed && styles.suggestionPressed,
              ]}
            >
              <Ionicons name="location-outline" size={15} color={colors.brand.primary} />
              <Text style={styles.suggestionText} numberOfLines={1}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  dropdown: {
    backgroundColor: colors.neutral.surface,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    borderRadius: radii.md,
    overflow: 'hidden',
    ...shadows.md,
  },
  suggestionRow: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutral.surfaceMuted,
  },
  suggestionPressed: {
    backgroundColor: colors.brand.primaryLight,
  },
  suggestionText: {
    ...typography.body,
    fontSize: 14,
    flex: 1,
  },
});
