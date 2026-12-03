import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SKILLS_CATALOG } from '@/data/skillsCatalog';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { FormInput } from './FormInput';

interface SkillTagAutocompleteProps {
  label: string;
  value: string;
  onChange: (commaSeparatedSkills: string) => void;
  error?: string;
}

// Normalizes text by lowercasing and stripping diacritics for flexible skill search.
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Renders removable selected skill pills and a live type-to-filter skill suggestion selector.
export function SkillTagAutocomplete({
  label,
  value,
  onChange,
  error,
}: SkillTagAutocompleteProps) {
  const [query, setQuery] = useState('');

  const selectedSkills = useMemo(() => {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [value]);

  const selectedSet = useMemo(() => {
    return new Set(selectedSkills.map((s) => normalizeText(s)));
  }, [selectedSkills]);

  const suggestions = useMemo(() => {
    const trimmed = normalizeText(query.trim());
    if (!trimmed) {
      return [];
    }
    return SKILLS_CATALOG.filter(
      (skill) =>
        !selectedSet.has(normalizeText(skill)) &&
        normalizeText(skill).includes(trimmed)
    ).slice(0, 8);
  }, [query, selectedSet]);

  const trimmedQuery = query.trim();
  const exactMatchExists =
    trimmedQuery.length > 0 &&
    (selectedSet.has(normalizeText(trimmedQuery)) ||
      suggestions.some((s) => normalizeText(s) === normalizeText(trimmedQuery)));

  // Adds a skill to the comma-separated list and clears the search query.
  const handleAddSkill = (skill: string) => {
    const clean = skill.trim();
    if (!clean || selectedSet.has(normalizeText(clean))) {
      setQuery('');
      return;
    }
    const next = [...selectedSkills, clean].join(', ');
    onChange(next);
    setQuery('');
  };

  // Removes a skill from the comma-separated list.
  const handleRemoveSkill = (skillToRemove: string) => {
    const next = selectedSkills
      .filter((s) => normalizeText(s) !== normalizeText(skillToRemove))
      .join(', ');
    onChange(next);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      {selectedSkills.length > 0 ? (
        <View style={styles.selectedWrap}>
          {selectedSkills.map((skill) => (
            <Pressable
              key={skill}
              onPress={() => handleRemoveSkill(skill)}
              style={({ pressed }) => [styles.selectedPill, pressed && styles.pressed]}
            >
              <Text style={styles.selectedPillText}>{skill}</Text>
              <Ionicons name="close" size={14} color={colors.brand.primary} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <FormInput
        value={query}
        onChangeText={setQuery}
        placeholder="Rechercher une compétence (ex. React Native, Docker...)"
        error={error}
        rightAccessory={
          query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={colors.neutral.textMuted} />
            </Pressable>
          ) : (
            <Ionicons name="search-outline" size={18} color={colors.neutral.textMuted} />
          )
        }
      />

      {trimmedQuery.length > 0 && (suggestions.length > 0 || !exactMatchExists) ? (
        <View style={styles.suggestionsBox}>
          <View style={styles.suggestionsWrap}>
            {suggestions.map((skill) => (
              <Pressable
                key={skill}
                onPress={() => handleAddSkill(skill)}
                style={({ pressed }) => [styles.suggestionPill, pressed && styles.pressed]}
              >
                <Ionicons name="add" size={14} color={colors.neutral.textSecondary} />
                <Text style={styles.suggestionPillText}>{skill}</Text>
              </Pressable>
            ))}

            {!exactMatchExists ? (
              <Pressable
                onPress={() => handleAddSkill(trimmedQuery)}
                style={({ pressed }) => [styles.customPill, pressed && styles.pressed]}
              >
                <Ionicons name="add-circle-outline" size={15} color={colors.brand.primary} />
                <Text style={styles.customPillText}>Ajouter « {trimmedQuery} »</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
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
  },
  selectedWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  selectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.brand.primaryLight,
    borderWidth: 1,
    borderColor: colors.brand.primaryBorder,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  selectedPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  pressed: {
    opacity: 0.8,
  },
  suggestionsBox: {
    backgroundColor: colors.neutral.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    padding: spacing.sm,
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  suggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.neutral.surface,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  suggestionPillText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.neutral.textPrimary,
  },
  customPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.brand.primaryLight,
    borderWidth: 1,
    borderColor: colors.brand.primaryBorder,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  customPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand.primary,
  },
});
