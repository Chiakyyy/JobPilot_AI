import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppCard,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useCvMutations, useUserCv } from '@/hooks/useCv';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { colors, radii, spacing, typography } from '@/theme/tokens';

// Provides privacy documentation, cv deletion, and complete account erasure controls.
export default function SettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: userCv, isLoading: isCvLoading } = useUserCv();
  const { deleteCv, isDeleting: isDeletingCv } = useCvMutations();

  const [isDeletingAccount, setIsDeletingAccount] = useState<boolean>(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState<boolean>(false);
  const [confirmationInput, setConfirmationInput] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Prompts for confirmation and removes the candidate cv document.
  const handleConfirmDeleteCv = () => {
    Alert.alert(
      'Supprimer mon CV',
      'Êtes-vous sûr de vouloir supprimer définitivement votre CV ? Les recruteurs ne pourront plus le consulter.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            if (!userCv) {
              return;
            }
            try {
              setErrorMessage(null);
              await deleteCv({ id: userCv.id, filePath: userCv.file_path });
              Alert.alert('Succès', 'Votre CV a été supprimé.');
            } catch (err) {
              const message = err instanceof Error ? err.message : 'Échec de la suppression du CV.';
              setErrorMessage(message);
            }
          },
        },
      ]
    );
  };

  // Executes server side account and storage deletion followed by local session cleanup.
  const handleExecuteAccountDeletion = async () => {
    if (confirmationInput.trim().toUpperCase() !== 'SUPPRIMER') {
      return;
    }

    try {
      setIsDeletingAccount(true);
      setErrorMessage(null);

      const { data, error } = await supabase.functions.invoke('delete-account', {
        body: {},
      });

      if (error) {
        throw new Error(error.message || 'Impossible de joindre le serveur pour supprimer votre compte.');
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      setDeleteModalVisible(false);

      // Clear local authentication state and tanstack query cache.
      await supabase.auth.signOut({ scope: 'local' });
      queryClient.clear();
      router.replace('/(auth)/login');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Échec de la suppression du compte.';
      setErrorMessage(message);
      setIsDeletingAccount(false);
    }
  };

  const isConfirmed = confirmationInput.trim().toUpperCase() === 'SUPPRIMER';

  return (
    <>
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <View style={styles.headerBox}>
          <Text style={styles.screenTitle}>Paramètres et confidentialité</Text>
          <Text style={styles.subtitle}>
            Gérez vos données personnelles et exercez vos droits conformément au RGPD
            {user?.email ? ` (${user.email})` : ''}.
          </Text>
        </View>

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        ) : null}

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.brand.primary} />
            <Text style={styles.sectionTitle}>Protection des données (RGPD)</Text>
          </View>
          <Text style={styles.bodyText}>
            • Vos offres, candidatures et CV sont isolés par des politiques de sécurité PostgreSQL (RLS).
          </Text>
          <Text style={styles.bodyText}>
            • Vos documents PDF sont stockés dans un compartiment privé accessible uniquement par liens signés temporaires.
          </Text>
          <Text style={styles.bodyText}>
            • Les analyses IA sont exécutées côté serveur sans exposition de vos clés ou données sensibles.
          </Text>
        </AppCard>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="document-text-outline" size={20} color={colors.brand.primary} />
            <Text style={styles.sectionTitle}>Document CV</Text>
          </View>

          {isCvLoading ? (
            <ActivityIndicator color={colors.brand.primary} />
          ) : userCv ? (
            <View style={styles.cvBox}>
              <Text style={styles.cvName} numberOfLines={1}>
                {userCv.file_name}
              </Text>
              <SecondaryButton
                title="Supprimer mon CV"
                destructive
                loading={isDeletingCv}
                onPress={handleConfirmDeleteCv}
              />
            </View>
          ) : (
            <Text style={styles.mutedText}>Aucun CV enregistré dans votre espace.</Text>
          )}
        </AppCard>

        <AppCard style={styles.dangerCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="warning-outline" size={20} color={colors.semantic.errorText} />
            <Text style={styles.dangerTitle}>Zone de danger</Text>
          </View>
          <Text style={styles.dangerDesc}>
            La suppression de votre compte efface définitivement votre profil, vos offres publiées,
            vos candidatures, votre CV PDF et vos journaux d’utilisation IA. Cette action est irréversible.
          </Text>
          <PrimaryButton
            title="Supprimer mon compte"
            destructive
            onPress={() => {
              setConfirmationInput('');
              setErrorMessage(null);
              setDeleteModalVisible(true);
            }}
          />
        </AppCard>
      </ScreenContainer>

      <Modal visible={deleteModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <AppCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirmer la suppression</Text>
            <Text style={styles.modalDesc}>
              Tapez <Text style={styles.boldWord}>SUPPRIMER</Text> ci-dessous pour effacer
              définitivement votre compte et toutes vos données.
            </Text>

            <FormInput
              value={confirmationInput}
              onChangeText={setConfirmationInput}
              placeholder="SUPPRIMER"
              autoCapitalize="characters"
              editable={!isDeletingAccount}
            />

            <View style={styles.modalActions}>
              <SecondaryButton
                title="Annuler"
                disabled={isDeletingAccount}
                onPress={() => setDeleteModalVisible(false)}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title="Confirmer"
                destructive
                disabled={!isConfirmed}
                loading={isDeletingAccount}
                onPress={handleExecuteAccountDeletion}
                style={styles.modalBtn}
              />
            </View>
          </AppCard>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  headerBox: {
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
  sectionCard: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
  },
  bodyText: {
    ...typography.caption,
    color: colors.neutral.textSecondary,
    lineHeight: 20,
  },
  cvBox: {
    gap: spacing.sm,
  },
  cvName: {
    ...typography.bodyMedium,
  },
  mutedText: {
    ...typography.caption,
  },
  dangerCard: {
    gap: spacing.md,
    borderColor: colors.semantic.errorBorder,
    backgroundColor: colors.semantic.errorBg,
  },
  dangerTitle: {
    ...typography.h3,
    color: colors.semantic.errorText,
  },
  dangerDesc: {
    ...typography.caption,
    color: colors.semantic.errorText,
    lineHeight: 19,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    gap: spacing.md,
  },
  modalTitle: {
    ...typography.h2,
    color: colors.semantic.errorText,
  },
  modalDesc: {
    ...typography.body,
    color: colors.neutral.textSecondary,
  },
  boldWord: {
    fontWeight: '800',
    color: colors.neutral.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});
