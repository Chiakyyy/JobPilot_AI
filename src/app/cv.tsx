import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import {
  AppCard,
  EmptyState,
  ErrorRetryCard,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SkeletonCard,
} from '@/components/ui';
import { useCvMutations, useUserCv } from '@/hooks/useCv';
import { colors, radii, spacing, typography } from '@/theme/tokens';

// Formats byte counts into human readable kilobyte and megabyte strings.
function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

// Provides candidates with private cv upload, signed preview, replacement, and deletion.
export default function CvManagementScreen() {
  const { data: userCv, isLoading, isError, error, refetch } = useUserCv();
  const { uploadCv, deleteCv, getSignedCvUrl, isUploading, isDeleting } = useCvMutations();

  const [isOpeningUrl, setIsOpeningUrl] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Prompts file selection and executes document upload.
  const handleUploadOrReplace = async () => {
    setActionError(null);
    try {
      await uploadCv(userCv?.file_path || null);
    } catch (err) {
      if (err instanceof Error && err.message === 'Sélection de document annulée.') {
        return;
      }
      setActionError(
        err instanceof Error ? err.message : 'Une erreur est survenue lors de l’envoi du CV.'
      );
    }
  };

  // Generates a temporary signed url and presents the document preview.
  const handlePreviewCv = async () => {
    if (!userCv?.file_path || isOpeningUrl) {
      return;
    }
    setActionError(null);
    try {
      setIsOpeningUrl(true);
      const signedUrl = await getSignedCvUrl(userCv.file_path);
      await WebBrowser.openBrowserAsync(signedUrl);
    } catch (err) {
      console.error('Failed to open signed cv url', err);
      setActionError('Impossible d’ouvrir le document en aperçu.');
    } finally {
      setIsOpeningUrl(false);
    }
  };

  // Prompts for confirmation before permanently deleting the stored cv.
  const handleDeleteCv = () => {
    if (!userCv) {
      return;
    }
    Alert.alert(
      'Supprimer mon CV',
      'Êtes-vous sûr de vouloir supprimer votre CV ? Les recruteurs ne pourront plus le consulter.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setActionError(null);
            try {
              await deleteCv({ id: userCv.id, filePath: userCv.file_path });
            } catch (err) {
              console.error('Failed to delete cv', err);
              setActionError('Impossible de supprimer le CV.');
            }
          },
        },
      ]
    );
  };

  const isBusy = isUploading || isDeleting || isOpeningUrl;

  return (
    <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
      <AppCard style={styles.noticeBanner}>
        <Ionicons name="information-circle-outline" size={20} color={colors.brand.primary} />
        <Text style={styles.noticeText}>
          Format PDF avec texte sélectionnable uniquement • 5 Mo maximum • Stockage privé sécurisé
        </Text>
      </AppCard>

      {actionError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
          <Text style={styles.errorBannerText}>{actionError}</Text>
        </View>
      ) : null}

      {isLoading ? (
        <SkeletonCard />
      ) : isError ? (
        <ErrorRetryCard
          message={
            error instanceof Error ? error.message : 'Impossible de charger votre CV.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      ) : !userCv ? (
        <EmptyState
          icon="cloud-upload-outline"
          title="Aucun CV enregistré"
          description="Importez votre CV au format PDF pour postuler plus rapidement et débloquer l’analyse IA."
          actionLabel="Importer mon CV (PDF)"
          onAction={handleUploadOrReplace}
        />
      ) : (
        <AppCard style={styles.cvCard}>
          <View style={styles.cvHeader}>
            <View style={styles.pdfIconBox}>
              <Ionicons name="document-text" size={26} color={colors.brand.primary} />
            </View>
            <View style={styles.cvMeta}>
              <Text style={styles.cvFileName} numberOfLines={2}>
                {userCv.file_name}
              </Text>
              <Text style={styles.cvSub}>
                {formatBytes(userCv.file_size_bytes)} • Mis à jour le{' '}
                {new Date(userCv.updated_at).toLocaleDateString('fr-FR')}
              </Text>
            </View>
          </View>

          <PrimaryButton
            title="Aperçu du document (5 min)"
            loading={isOpeningUrl}
            disabled={isBusy}
            onPress={handlePreviewCv}
            icon={<Ionicons name="eye-outline" size={18} color={colors.neutral.textInverse} />}
          />

          <SecondaryButton
            title="Remplacer le CV"
            loading={isUploading}
            disabled={isBusy}
            onPress={handleUploadOrReplace}
            icon={<Ionicons name="refresh-outline" size={18} color={colors.brand.primary} />}
          />

          <SecondaryButton
            title="Supprimer le CV"
            destructive
            loading={isDeleting}
            disabled={isBusy}
            onPress={handleDeleteCv}
            icon={<Ionicons name="trash-outline" size={18} color={colors.semantic.errorText} />}
          />
        </AppCard>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brand.primaryLight,
    borderColor: colors.brand.primaryBorder,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    color: colors.brand.primaryDark,
    fontWeight: '500',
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
  cvCard: {
    gap: spacing.md,
  },
  cvHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  pdfIconBox: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cvMeta: {
    flex: 1,
    gap: 2,
  },
  cvFileName: {
    ...typography.h3,
  },
  cvSub: {
    ...typography.caption,
    fontSize: 12,
  },
});
