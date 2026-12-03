import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppCard,
  ErrorRetryCard,
  FormInput,
  LocationAutocomplete,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SelectDropdown,
  SkeletonCard,
  SkillTagAutocomplete,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useUserCv } from '@/hooks/useCv';
import { supabase } from '@/lib/supabase';
import { ProfileFormData, profileSchema } from '@/lib/validations/auth';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';
import { Profile } from '@/types/database';

const EXPERIENCE_LEVEL_OPTIONS = [
  'Étudiant / Stage',
  'Junior (0 – 2 ans)',
  'Confirmé (2 – 5 ans)',
  'Senior (5 – 8 ans)',
  'Expert / Lead (8+ ans)',
];

// Provides the candidate profile screen with editing, quick navigation, and logout capabilities.
export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut, refreshProfile } = useAuth();
  const { data: userCv } = useUserCv();

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      display_name: '',
      target_role: '',
      location: '',
      skills: '',
      experience_level: '',
      education_summary: '',
      experience_summary: '',
    },
  });

  const currentDisplayName = useWatch({ control, name: 'display_name' });
  const currentRole = useWatch({ control, name: 'target_role' });
  const currentSkills = useWatch({ control, name: 'skills' });

  // Fetches profile details from the database for the active user.
  const fetchProfileDetails = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setLoadError(null);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error) {
        setLoadError('Impossible de charger les données du profil.');
        return;
      }

      if (!data) {
        const { data: createdRecord } = await supabase
          .from('profiles')
          .upsert({ id: user.id })
          .select('*')
          .maybeSingle();

        if (createdRecord) {
          const profileRecord = createdRecord as Profile;
          reset({
            display_name: profileRecord.display_name || '',
            target_role: profileRecord.target_role || '',
            location: profileRecord.location || '',
            skills: (profileRecord.skills || []).join(', '),
            experience_level: profileRecord.experience_level || '',
            education_summary: profileRecord.education_summary || '',
            experience_summary: profileRecord.experience_summary || '',
          });
        }
      } else {
        const profileRecord = data as Profile;
        reset({
          display_name: profileRecord.display_name || '',
          target_role: profileRecord.target_role || '',
          location: profileRecord.location || '',
          skills: (profileRecord.skills || []).join(', '),
          experience_level: profileRecord.experience_level || '',
          education_summary: profileRecord.education_summary || '',
          experience_summary: profileRecord.experience_summary || '',
        });
      }
    } catch (err) {
      console.error('Failed to load profile', err);
      setLoadError('Erreur lors de la récupération du profil.');
    } finally {
      setLoading(false);
    }
  }, [user, reset]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchProfileDetails();
  }, [fetchProfileDetails]);

  // Saves updated profile fields to supabase.
  const onSubmit = async (values: ProfileFormData) => {
    if (!user?.id) {
      return;
    }
    try {
      setSaveSuccess(false);
      setSaveError(null);

      const skillsArray = values.skills
        ? values.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
        : [];

      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          display_name: values.display_name || null,
          target_role: values.target_role || null,
          location: values.location || null,
          skills: skillsArray,
          experience_level: values.experience_level || null,
          education_summary: values.education_summary || null,
          experience_summary: values.experience_summary || null,
          updated_at: new Date().toISOString(),
        });

      if (error) {
        setSaveError('Impossible d’enregistrer les modifications.');
        return;
      }

      await refreshProfile();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Save profile error', err);
      setSaveError('Une erreur inattendue est survenue.');
    }
  };

  // Prompts for confirmation before signing out.
  const handleSignOut = () => {
    Alert.alert(
      'Déconnexion',
      'Voulez-vous vraiment vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Se déconnecter',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsLoggingOut(true);
              await signOut();
              router.replace('/(auth)/login');
            } catch (err) {
              console.error('Sign out error', err);
              setIsLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (loadError) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <ErrorRetryCard
          message={loadError}
          onRetry={() => {
            void fetchProfileDetails();
          }}
        />
      </ScreenContainer>
    );
  }

  const initials = (currentDisplayName || user?.email || 'C').trim().charAt(0).toUpperCase();
  const parsedSkills = currentSkills
    ? currentSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    : [];

  return (
    <ScreenContainer keyboardAvoiding edges={['left', 'right']} contentContainerStyle={styles.content}>
      <AppCard style={styles.headerCard}>
        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.headerMeta}>
            <Text style={styles.displayName} numberOfLines={1}>
              {currentDisplayName || user?.email?.split('@')[0] || 'Candidat'}
            </Text>
            <Text style={styles.emailText} numberOfLines={1}>
              {user?.email}
            </Text>
            {currentRole ? (
              <Text style={styles.roleText} numberOfLines={1}>
                {currentRole}
              </Text>
            ) : null}
          </View>
        </View>

        {parsedSkills.length > 0 ? (
          <View style={styles.skillsRow}>
            {parsedSkills.slice(0, 6).map((skill, idx) => (
              <View key={idx} style={styles.skillChip}>
                <Text style={styles.skillChipText}>{skill}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </AppCard>

      <AppCard padded={false} style={styles.navCard}>
        <Pressable
          style={({ pressed }) => [styles.navRow, pressed && styles.pressedRow]}
          onPress={() => router.push('/cv')}
        >
          <View style={styles.navIconBox}>
            <Ionicons name="document-text-outline" size={20} color={colors.brand.primary} />
          </View>
          <View style={styles.navTextCol}>
            <Text style={styles.navTitle}>Gérer mon CV (PDF)</Text>
            <Text style={styles.navSub} numberOfLines={1}>
              {userCv ? userCv.file_name : 'Aucun CV importé'}
            </Text>
          </View>
          <StatusBadge
            variant={userCv ? 'offer' : 'neutral'}
            label={userCv ? 'Importé' : 'Manquant'}
          />
          <Ionicons name="chevron-forward" size={18} color={colors.neutral.textMuted} />
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          style={({ pressed }) => [styles.navRow, pressed && styles.pressedRow]}
          onPress={() => router.push('/settings')}
        >
          <View style={styles.navIconBox}>
            <Ionicons name="settings-outline" size={20} color={colors.brand.primary} />
          </View>
          <View style={styles.navTextCol}>
            <Text style={styles.navTitle}>Paramètres et confidentialité</Text>
            <Text style={styles.navSub}>Données personnelles et suppression du compte</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.neutral.textMuted} />
        </Pressable>
      </AppCard>

      <AppCard style={styles.formCard}>
        <Text style={styles.sectionTitle}>Informations du profil</Text>

        {saveError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
            <Text style={styles.errorBannerText}>{saveError}</Text>
          </View>
        ) : null}

        {saveSuccess ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color={colors.semantic.successText} />
            <Text style={styles.successBannerText}>Profil mis à jour avec succès.</Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="display_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Nom complet"
              placeholder="ex. Alex Martin"
              onBlur={onBlur}
              onChangeText={(text) => onChange(text.replace(/[0-9]/g, ''))}
              value={value || ''}
              error={errors.display_name?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="target_role"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Poste recherché"
              placeholder="ex. Développeur Mobile React Native"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              error={errors.target_role?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="location"
          render={({ field: { onChange, onBlur, value } }) => (
            <LocationAutocomplete
              label="Localisation"
              placeholder="ex. Casablanca, Maroc ou Télétravail"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              error={errors.location?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="experience_level"
          render={({ field: { onChange, value } }) => (
            <SelectDropdown
              label="Niveau d’expérience"
              placeholder="Sélectionner votre niveau"
              options={EXPERIENCE_LEVEL_OPTIONS}
              value={value || ''}
              onSelect={onChange}
              error={errors.experience_level?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="skills"
          render={({ field: { onChange, value } }) => (
            <SkillTagAutocomplete
              label="Compétences"
              value={value || ''}
              onChange={onChange}
              error={errors.skills?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="education_summary"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Formation"
              placeholder="Diplômes, écoles, certifications..."
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={styles.textArea}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              error={errors.education_summary?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="experience_summary"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Résumé d’expérience"
              placeholder="Expériences clés, projets marquants..."
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={styles.textArea}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value || ''}
              error={errors.experience_summary?.message}
            />
          )}
        />

        <PrimaryButton
          title="Enregistrer le profil"
          loading={isSubmitting}
          onPress={() => handleSubmit(onSubmit)()}
        />
      </AppCard>

      <SecondaryButton
        title="Se déconnecter"
        destructive
        loading={isLoggingOut}
        onPress={handleSignOut}
        icon={<Ionicons name="log-out-outline" size={18} color={colors.semantic.errorText} />}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  headerCard: {
    gap: spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.neutral.textInverse,
  },
  headerMeta: {
    flex: 1,
    gap: 2,
  },
  displayName: {
    ...typography.h2,
  },
  emailText: {
    ...typography.caption,
  },
  roleText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  skillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  skillChip: {
    backgroundColor: colors.brand.primaryLight,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  skillChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  navCard: {
    overflow: 'hidden',
  },
  navRow: {
    minHeight: TOUCH_TARGET_MIN + 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  pressedRow: {
    backgroundColor: colors.neutral.surfaceMuted,
  },
  navIconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextCol: {
    flex: 1,
    gap: 2,
  },
  navTitle: {
    ...typography.bodyMedium,
  },
  navSub: {
    ...typography.caption,
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: colors.neutral.border,
  },
  formCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.h2,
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
  textArea: {
    minHeight: 84,
  },
});
