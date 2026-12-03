import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
import { RegisterFormData, registerSchema } from '@/lib/validations/auth';
import { colors, radii, spacing, typography } from '@/theme/tokens';

// Provides the registration screen and email confirmation state.
export default function RegisterScreen() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resendSuccess, setResendSuccess] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  // Counts down the cooldown timer for the resend button.
  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Registers a new candidate user through supabase auth.
  const onSubmit = async (values: RegisterFormData) => {
    try {
      setAuthError(null);
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
      });

      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes('already registered') || message.includes('user already exists')) {
          setAuthError('Un compte est déjà associé à cette adresse e-mail.');
        } else if (message.includes('password') && message.includes('weak')) {
          setAuthError('Le mot de passe choisi est trop faible.');
        } else {
          setAuthError(error.message);
        }
        return;
      }

      if (data.session) {
        router.replace('/(tabs)');
      } else {
        setRegisteredEmail(values.email);
        setResendCooldown(60);
      }
    } catch (err) {
      console.error('Registration failed', err);
      setAuthError('Une erreur inattendue est survenue. Veuillez réessayer.');
    }
  };

  // Requests a fresh confirmation email if the previous one expired.
  const handleResend = async () => {
    if (!registeredEmail || resendCooldown > 0) {
      return;
    }
    try {
      setAuthError(null);
      setResendSuccess(false);
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: registeredEmail,
      });
      if (error) {
        setAuthError('Impossible de renvoyer le courriel pour le moment.');
      } else {
        setResendSuccess(true);
        setResendCooldown(60);
      }
    } catch (err) {
      console.error('Failed to resend confirmation email', err);
      setAuthError('Erreur lors de l’envoi de l’e-mail de confirmation.');
    }
  };

  if (registeredEmail) {
    return (
      <ScreenContainer contentContainerStyle={styles.scrollContent}>
        <AppCard style={styles.card}>
          <View style={styles.confirmHeader}>
            <View style={styles.confirmIcon}>
              <Ionicons name="mail-unread-outline" size={28} color={colors.brand.primary} />
            </View>
            <Text style={styles.screenTitle}>Vérifiez votre boîte e-mail</Text>
            <Text style={styles.confirmDescription}>
              Un e-mail de confirmation a été envoyé à l’adresse :
            </Text>
            <Text style={styles.highlightEmail}>{registeredEmail}</Text>
            <Text style={styles.confirmHint}>
              Cliquez sur le lien contenu dans le message pour activer votre compte et accéder à vos offres.
            </Text>
          </View>

          {resendSuccess ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={18} color={colors.semantic.successText} />
              <Text style={styles.successBannerText}>
                Un nouvel e-mail de confirmation vient de vous être envoyé.
              </Text>
            </View>
          ) : null}

          {authError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
              <Text style={styles.errorBannerText}>{authError}</Text>
            </View>
          ) : null}

          <PrimaryButton
            title={
              resendCooldown > 0
                ? `Renvoyer l’e-mail (${resendCooldown}s)`
                : 'Renvoyer l’e-mail de confirmation'
            }
            disabled={resendCooldown > 0}
            onPress={handleResend}
          />

          <Link href="/(auth)/login" asChild>
            <SecondaryButton title="Retour à la connexion" onPress={() => {}} />
          </Link>
        </AppCard>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer keyboardAvoiding contentContainerStyle={styles.scrollContent}>
      <View style={styles.brandHeader}>
        <View style={styles.emblem}>
          <Ionicons name="briefcase" size={28} color={colors.neutral.textInverse} />
        </View>
        <Text style={styles.brandTitle}>JobPilot AI</Text>
        <Text style={styles.brandSubtitle}>
          Votre copilote carrière intelligent
        </Text>
      </View>

      <AppCard style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.screenTitle}>Créer un compte</Text>
          <Text style={styles.subtitle}>
            Centralisez vos candidatures et préparez vos entretiens
          </Text>
        </View>

        {authError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
            <Text style={styles.errorBannerText}>{authError}</Text>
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

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Mot de passe"
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              editable={!isSubmitting}
              error={errors.password?.message}
              rightAccessory={
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.neutral.textMuted}
                  />
                </Pressable>
              }
            />
          )}
        />

        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Confirmer le mot de passe"
              placeholder="••••••••"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              editable={!isSubmitting}
              error={errors.confirmPassword?.message}
              rightAccessory={
                <Pressable
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? 'Masquer la confirmation'
                      : 'Afficher la confirmation'
                  }
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.neutral.textMuted}
                  />
                </Pressable>
              }
            />
          )}
        />

        <PrimaryButton
          title="S’inscrire"
          onPress={() => handleSubmit(onSubmit)()}
          loading={isSubmitting}
          style={styles.submitButton}
        />

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Déjà inscrit ?</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.footerLink}>Se connecter</Text>
            </Pressable>
          </Link>
        </View>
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
  brandSubtitle: {
    ...typography.caption,
    marginTop: spacing.xs,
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
  confirmHeader: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDescription: {
    ...typography.body,
    color: colors.neutral.textSecondary,
    textAlign: 'center',
  },
  highlightEmail: {
    ...typography.bodyMedium,
    color: colors.brand.primary,
    textAlign: 'center',
  },
  confirmHint: {
    ...typography.caption,
    textAlign: 'center',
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
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.semantic.successBg,
    borderWidth: 1,
    borderColor: colors.semantic.successBorder,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  successBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.semantic.successText,
    fontWeight: '500',
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerText: {
    ...typography.caption,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand.primary,
  },
});
