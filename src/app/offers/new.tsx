import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppCard,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components/ui';
import { useOfferMutations } from '@/hooks/useOffers';
import { OfferFormData, offerSchema } from '@/lib/validations/offer';
import { colors, radii, spacing, typography } from '@/theme/tokens';

// Provides the form interface to record a new job offer.
export default function NewOfferScreen() {
  const router = useRouter();
  const { createOffer, isCreating } = useOfferMutations();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OfferFormData>({
    resolver: zodResolver(offerSchema),
    defaultValues: {
      title: '',
      company: '',
      location: '',
      url: '',
      description: '',
      notes: '',
    },
  });

  // Submits the offer form and navigates to the newly created record.
  const onSubmit = async (values: OfferFormData) => {
    try {
      setErrorMessage(null);
      const created = await createOffer({
        title: values.title,
        company: values.company,
        location: values.location || null,
        url: values.url || null,
        description: values.description || null,
        notes: values.notes || null,
      });

      router.replace(`/offers/${created.id}` as never);
    } catch (err) {
      console.error('Failed to create offer', err);
      setErrorMessage(
        err instanceof Error ? err.message : 'Une erreur est survenue lors de l’enregistrement.'
      );
    }
  };

  return (
    <ScreenContainer keyboardAvoiding edges={['left', 'right']} contentContainerStyle={styles.content}>
      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <AppCard style={styles.formCard}>
        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Titre du poste *"
              placeholder="ex. Développeur Full Stack React Native"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              editable={!isCreating}
              error={errors.title?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="company"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Entreprise *"
              placeholder="ex. TechCorp Solutions"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              editable={!isCreating}
              error={errors.company?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="location"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Localisation"
              placeholder="ex. Paris, France / Télétravail"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              editable={!isCreating}
              error={errors.location?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="url"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Lien de l’offre"
              placeholder="https://..."
              keyboardType="url"
              autoCapitalize="none"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              editable={!isCreating}
              error={errors.url?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Description du poste"
              placeholder="Compétences requises, missions..."
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              style={styles.textArea}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              editable={!isCreating}
              error={errors.description?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="notes"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Notes personnelles"
              placeholder="Contacts, salaire estimé, impressions..."
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={styles.notesArea}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              editable={!isCreating}
              error={errors.notes?.message}
            />
          )}
        />

        <PrimaryButton
          title="Enregistrer l’offre"
          onPress={() => handleSubmit(onSubmit)()}
          loading={isCreating}
          style={styles.submitBtn}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.semantic.errorBg,
    borderWidth: 1,
    borderColor: colors.semantic.errorBorder,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: {
    flex: 1,
    ...typography.caption,
    color: colors.semantic.errorText,
    fontWeight: '500',
  },
  formCard: {
    gap: spacing.md,
  },
  textArea: {
    minHeight: 110,
  },
  notesArea: {
    minHeight: 80,
  },
  submitBtn: {
    marginTop: spacing.xs,
  },
});
