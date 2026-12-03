import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppCard,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { LoginFormData, loginSchema } from '@/lib/validations/auth';
import { colors, radii, spacing, typography } from '@/theme/tokens';

// Provides the french login screen for candidate authentication.
export default function LoginScreen() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // Executes the login submission with error translation into french.
  const onSubmit = async (values: LoginFormData) => {
    try {
      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes('invalid login credentials') || message.includes('invalid_grant')) {
          setAuthError('Identifiants incorrects. Veuillez vérifier votre e-mail et votre mot de passe.');
        } else if (message.includes('email not confirmed')) {
          setAuthError('Adresse e-mail non confirmée. Veuillez vérifier votre boîte de réception.');
        } else if (message.includes('network') || message.includes('fetch')) {
          setAuthError('Impossible de joindre le serveur. Veuillez vérifier votre connexion internet.');
        } else {
          setAuthError(error.message);
        }
        return;
      }

      if (data.session) {
        router.replace('/(tabs)');
      }
    } catch (err) {
      console.error('Login request failed', err);
      setAuthError('Une erreur inattendue est survenue. Veuillez réessayer.');
    }
  };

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
          <Text style={styles.screenTitle}>Connexion</Text>
          <Text style={styles.subtitle}>
            Accédez à votre espace candidat et vos opportunités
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

        <View style={styles.passwordGroup}>
          <View style={styles.passwordHeader}>
            <Text style={styles.passwordLabel}>Mot de passe</Text>
            <Link href="/(auth)/forgot-password" asChild>
              <Pressable hitSlop={8}>
                <Text style={styles.forgotLink}>Mot de passe oublié ?</Text>
              </Pressable>
            </Link>
          </View>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormInput
                placeholder="••••••••"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password"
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
        </View>

        <PrimaryButton
          title="Se connecter"
          onPress={() => handleSubmit(onSubmit)()}
          loading={isSubmitting}
          style={styles.submitButton}
        />

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Pas encore de compte ?</Text>
          <Link href="/(auth)/register" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.footerLink}>Créer un compte</Text>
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
  passwordGroup: {
    gap: spacing.xs,
  },
  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  passwordLabel: {
    ...typography.bodyMedium,
    fontSize: 14,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand.primary,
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
