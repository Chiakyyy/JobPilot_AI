import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppCard,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { ForgotPasswordFormData, forgotPasswordSchema } from '@/lib/validations/auth';
import { colors, radii, spacing, typography } from '@/theme/tokens';

// Provides the password reset request screen.
export default function ForgotPasswordScreen() {
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  // Requests a password recovery email without leaking account existence.
  const onSubmit = async (values: ForgotPasswordFormData) => {
    try {
      setErrorMessage(null);
      const { error } = await supabase.auth.resetPasswordForEmail(values.email);

      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes('network') || message.includes('fetch')) {
          setErrorMessage('Impossible de joindre le serveur. Vérifiez votre connexion internet.');
          return;
        }
      }

      setIsSuccess(true);
    } catch (err) {
      console.error('Password reset request error', err);
      setErrorMessage('Une erreur inattendue est survenue. Veuillez réessayer.');
    }
  };

  return (
    <ScreenContainer keyboardAvoiding contentContainerStyle={styles.scrollContent}>
      <View style={styles.brandHeader}>
        <View style={styles.emblem}>
          <Ionicons name="key-outline" size={26} color={colors.neutral.textInverse} />
        </View>
        <Text style={styles.brandTitle}>JobPilot AI</Text>
      </View>

      <AppCard style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.screenTitle}>Mot de passe oublié</Text>
          <Text style={styles.subtitle}>
            Recevez les instructions de réinitialisation par e-mail
          </Text>
        </View>

        {isSuccess ? (
          <View style={styles.successBox}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={28} color={colors.semantic.successText} />
            </View>
            <Text style={styles.successTitle}>E-mail envoyé</Text>
            <Text style={styles.successDescription}>
              Si cette adresse est enregistrée, vous recevrez un e-mail avec les instructions pour
              réinitialiser votre mot de passe d’ici quelques instants.
            </Text>
            <Link href="/(auth)/login" asChild>
              <SecondaryButton title="Retour à la connexion" onPress={() => {}} style={styles.backBtn} />
            </Link>
          </View>
        ) : (
          <>
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Adresse e-mail"
                  placeholder="nom@exemple.fr"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  editable={!isSubmitting}
                  error={errors.email?.message}
                />
              )}
            />

            <PrimaryButton
              title="Envoyer les instructions"
              onPress={() => handleSubmit(onSubmit)()}
              loading={isSubmitting}
            />

            <View style={styles.footerRow}>
              <Link href="/(auth)/login" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.backLink}>Retour à la connexion</Text>
                </Pressable>
              </Link>
            </View>
          </>
        )}
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  emblem: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  brandTitle: {
    ...typography.display,
    color: colors.brand.primary,
  },
  card: {
    gap: spacing.lg,
  },
  cardHeader: {
    gap: spacing.xs,
  },
  screenTitle: {
    ...typography.h1,
  },
  subtitle: {
    ...typography.caption,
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
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.semantic.errorText,
    fontWeight: '500',
  },
  successBox: {
    alignItems: 'center',
    gap: spacing.md,
  },
  successIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.full,
    backgroundColor: colors.semantic.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    ...typography.h2,
    color: colors.semantic.successText,
  },
  successDescription: {
    ...typography.body,
    color: colors.neutral.textSecondary,
    textAlign: 'center',
  },
  backBtn: {
    width: '100%',
  },
  footerRow: {
    alignItems: 'center',
  },
  backLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand.primary,
  },
});
