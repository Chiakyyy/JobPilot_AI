import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
  StatusBadgeVariant,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useApplication, useApplicationMutations } from '@/hooks/useApplications';
import { useCandidateCv, useCvMutations } from '@/hooks/useCv';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';
import { ApplicationStatus } from '@/types/database';

const STATUS_OPTIONS: {
  label: string;
  value: ApplicationStatus;
  variant: StatusBadgeVariant;
}[] = [
  { label: 'Enregistrée', value: 'Saved', variant: 'saved' },
  { label: 'Postulé', value: 'Applied', variant: 'applied' },
  { label: 'Entretien', value: 'Interview', variant: 'interview' },
  { label: 'Offre', value: 'Offer', variant: 'offer' },
  { label: 'Refusée', value: 'Rejected', variant: 'rejected' },
];

// Presents complete application details, dual-role status updates, and recruiter consultation tracking.
export default function ApplicationDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const { data: application, isLoading, isError, error, refetch } = useApplication(id);
  const {
    updateStatus,
    updateNotes,
    deleteApplication,
    markViewed,
    isUpdatingStatus,
    isUpdatingNotes,
    isDeleting,
  } = useApplicationMutations();

  const isOfferPoster = Boolean(
    user?.id && application?.offer?.user_id && application.offer.user_id === user.id
  );
  const isApplicant = Boolean(user?.id && application?.user_id && application.user_id === user.id);

  const { data: candidateCv, isLoading: isCandidateCvLoading } = useCandidateCv(
    isOfferPoster ? application?.user_id : undefined
  );
  const { getSignedCvUrl } = useCvMutations();
  const [isOpeningCandidateCv, setIsOpeningCandidateCv] = useState<boolean>(false);

  const [notes, setNotes] = useState<string>('');
  const [notesSavedNotice, setNotesSavedNotice] = useState<boolean>(false);
  const markedViewedRef = useRef<boolean>(false);

  // Automatically records recruiter consultation when the offer poster opens the application.
  useEffect(() => {
    if (
      isOfferPoster &&
      application?.id &&
      !application.viewed_by_recruiter_at &&
      !markedViewedRef.current
    ) {
      markedViewedRef.current = true;
      markViewed({ applicationId: application.id }).catch((err) => {
        console.error('Failed to mark application as viewed', err);
      });
    }
  }, [isOfferPoster, application?.id, application?.viewed_by_recruiter_at, markViewed]);

  // Syncs local notes state with the loaded application record.
  useEffect(() => {
    if (application?.notes !== undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotes(application.notes || '');
    }
  }, [application?.notes]);

  // Prompts for confirmation before permanently deleting the application.
  const handleDelete = () => {
    if (!id) {
      return;
    }
    Alert.alert(
      'Supprimer la candidature',
      'Êtes-vous sûr de vouloir supprimer cette candidature ? Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteApplication({ id, offerId: application?.offer_id });
              router.replace('/(tabs)/applications');
            } catch (err) {
              console.error('Delete application failed', err);
              Alert.alert('Erreur', 'Impossible de supprimer la candidature.');
            }
          },
        },
      ]
    );
  };

  // Transitions the application status to the selected state.
  const handleStatusChange = async (newStatus: ApplicationStatus) => {
    if (!id || application?.status === newStatus || isUpdatingStatus) {
      return;
    }
    try {
      await updateStatus({ id, newStatus });
    } catch (err) {
      console.error('Status transition failed', err);
      Alert.alert('Erreur', 'Impossible de modifier le statut.');
    }
  };

  // Saves notes for this application.
  const handleSaveNotes = async () => {
    if (!id || isUpdatingNotes) {
      return;
    }
    try {
      await updateNotes({ id, notes });
      setNotesSavedNotice(true);
      setTimeout(() => setNotesSavedNotice(false), 3000);
    } catch (err) {
      console.error('Failed to update notes', err);
      Alert.alert('Erreur', 'Impossible d’enregistrer les notes.');
    }
  };

  // Opens the candidate pdf cv using a short-lived signed url.
  const handleOpenCandidateCv = async () => {
    if (!candidateCv?.file_path || isOpeningCandidateCv) {
      return;
    }
    try {
      setIsOpeningCandidateCv(true);
      const signedUrl = await getSignedCvUrl(candidateCv.file_path);
      await WebBrowser.openBrowserAsync(signedUrl);
    } catch (err) {
      console.error('Failed to open candidate CV', err);
      Alert.alert('Erreur', 'Impossible d’ouvrir le CV du candidat.');
    } finally {
      setIsOpeningCandidateCv(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (isError || !application) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <ErrorRetryCard
          title="Candidature introuvable"
          message={
            error instanceof Error
              ? error.message
              : 'Cette candidature n’existe pas ou a été supprimée.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      </ScreenContainer>
    );
  }

  const currentStatusOption =
    STATUS_OPTIONS.find((s) => s.value === application.status) || STATUS_OPTIONS[1];
  const isViewed = Boolean(application.viewed_by_recruiter_at);
  const viewedFormatted = application.viewed_by_recruiter_at
    ? new Date(application.viewed_by_recruiter_at).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <ScreenContainer keyboardAvoiding edges={['left', 'right']} contentContainerStyle={styles.content}>
      <AppCard style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.headerTextCol}>
            <Text style={styles.companyName}>{application.offer?.company || 'Entreprise'}</Text>
            <Text style={styles.jobTitle}>{application.offer?.title || 'Poste'}</Text>
          </View>
          <StatusBadge variant={currentStatusOption.variant} />
        </View>

        {application.offer?.location ? (
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color={colors.neutral.textSecondary} />
            <Text style={styles.locationText}>{application.offer.location}</Text>
          </View>
        ) : null}

        {application.offer_id ? (
          <SecondaryButton
            title="Voir l’offre associée"
            onPress={() => router.push(`/offers/${application.offer_id}` as never)}
            icon={<Ionicons name="briefcase-outline" size={16} color={colors.brand.primary} />}
          />
        ) : null}
      </AppCard>

      <AppCard style={styles.stepperCard}>
        <Text style={styles.stepperTitle}>Progression</Text>
        <View style={styles.stepperRow}>
          {[
            {
              key: 'Applied',
              label: 'Postulé',
              active:
                application.status === 'Applied' ||
                application.status === 'Interview' ||
                application.status === 'Offer' ||
                application.status === 'Rejected',
            },
            {
              key: 'Interview',
              label: 'Entretien',
              active:
                application.status === 'Interview' ||
                application.status === 'Offer' ||
                application.status === 'Rejected',
            },
            {
              key: 'Outcome',
              label: application.status === 'Rejected' ? 'Refusée' : 'Offre',
              active: application.status === 'Offer' || application.status === 'Rejected',
              isRejected: application.status === 'Rejected',
            },
          ].map((step, index, arr) => (
            <React.Fragment key={step.key}>
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    step.active &&
                      (step.isRejected ? styles.stepCircleRejected : styles.stepCircleActive),
                  ]}
                >
                  <Ionicons
                    name={
                      step.isRejected
                        ? 'close'
                        : step.active
                        ? 'checkmark'
                        : 'ellipse-outline'
                    }
                    size={14}
                    color={
                      step.active ? colors.neutral.textInverse : colors.neutral.textMuted
                    }
                  />
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    step.active &&
                      (step.isRejected ? styles.stepLabelRejected : styles.stepLabelActive),
                  ]}
                >
                  {step.label}
                </Text>
              </View>
              {index < arr.length - 1 ? (
                <View
                  style={[
                    styles.stepConnector,
                    arr[index + 1].active && styles.stepConnectorActive,
                  ]}
                />
              ) : null}
            </React.Fragment>
          ))}
        </View>
      </AppCard>

      <AppCard
        style={{
          ...styles.consultationBanner,
          ...(isViewed ? styles.consultationViewed : styles.consultationUnviewed),
        }}
      >
        <Ionicons
          name={isViewed ? 'eye' : 'eye-off-outline'}
          size={20}
          color={isViewed ? colors.semantic.successText : colors.neutral.textMuted}
        />
        <View style={styles.consultationTextCol}>
          <Text
            style={[
              styles.consultationTitle,
              isViewed && { color: colors.semantic.successText },
            ]}
          >
            {isViewed ? 'Consultée par le recruteur' : 'Pas encore consultée'}
          </Text>
          <Text style={styles.consultationSub}>
            {isViewed && viewedFormatted
              ? `Consultée le ${viewedFormatted}`
              : 'Le recruteur n’a pas encore ouvert cette candidature.'}
          </Text>
        </View>
      </AppCard>

      {isOfferPoster ? (
        <AppCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>CV du candidat</Text>
          {isCandidateCvLoading ? (
            <ActivityIndicator color={colors.brand.primary} />
          ) : candidateCv ? (
            <View style={styles.cvBox}>
              <View style={styles.cvInfoRow}>
                <Ionicons name="document-text" size={20} color={colors.brand.primary} />
                <Text style={styles.cvFileName} numberOfLines={1}>
                  {candidateCv.file_name}
                </Text>
              </View>
              <PrimaryButton
                title="Consulter le CV (PDF)"
                loading={isOpeningCandidateCv}
                onPress={handleOpenCandidateCv}
              />
            </View>
          ) : (
            <Text style={styles.mutedText}>
              Le candidat n’a pas encore importé de CV PDF.
            </Text>
          )}
        </AppCard>
      ) : null}

      <AppCard style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Statut de la candidature</Text>
        <View style={styles.statusGrid}>
          {STATUS_OPTIONS.map((opt) => {
            const isActive = application.status === opt.value;
            return (
              <Pressable
                key={opt.value}
                disabled={isUpdatingStatus}
                onPress={() => {
                  void handleStatusChange(opt.value);
                }}
                style={[
                  styles.statusChip,
                  isActive && styles.statusChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    isActive && styles.statusChipTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Notes de suivi</Text>
        <FormInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Ajoutez vos notes d’entretien, contacts, relances..."
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          style={styles.notesArea}
        />
        {notesSavedNotice ? (
          <Text style={styles.savedNotice}>Notes enregistrées</Text>
        ) : null}
        <SecondaryButton
          title="Enregistrer les notes"
          loading={isUpdatingNotes}
          onPress={handleSaveNotes}
        />
      </AppCard>

      {application.status_history && application.status_history.length > 0 ? (
        <AppCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Historique</Text>
          <View style={styles.timeline}>
            {application.status_history.map((entry, idx, arr) => {
              const cfg = STATUS_OPTIONS.find((s) => s.value === entry.status);
              const dateStr = new Date(entry.changed_at).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });
              const isLast = idx === arr.length - 1;
              return (
                <View key={idx} style={styles.timelineItem}>
                  <View style={styles.timelineRail}>
                    <View
                      style={[
                        styles.timelineDot,
                        entry.status === 'Rejected' && styles.timelineDotRejected,
                        entry.status === 'Offer' && styles.timelineDotOffer,
                      ]}
                    />
                    {!isLast ? <View style={styles.timelineLine} /> : null}
                  </View>
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineStatus}>
                      {cfg ? cfg.label : entry.status}
                    </Text>
                    <Text style={styles.timelineDate}>{dateStr}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </AppCard>
      ) : null}

      {isApplicant ? (
        <SecondaryButton
          title="Supprimer la candidature"
          destructive
          loading={isDeleting}
          onPress={handleDelete}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  headerCard: {
    gap: spacing.sm,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  companyName: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  jobTitle: {
    ...typography.h1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  locationText: {
    ...typography.caption,
  },
  consultationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  consultationViewed: {
    backgroundColor: colors.semantic.successBg,
    borderColor: colors.semantic.successBorder,
  },
  consultationUnviewed: {
    backgroundColor: colors.neutral.surfaceMuted,
    borderColor: colors.neutral.border,
  },
  consultationTextCol: {
    flex: 1,
    gap: 2,
  },
  consultationTitle: {
    ...typography.bodyMedium,
  },
  consultationSub: {
    ...typography.caption,
  },
  sectionCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.h2,
  },
  cvBox: {
    gap: spacing.sm,
  },
  cvInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.neutral.surfaceMuted,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  cvFileName: {
    ...typography.bodyMedium,
    flex: 1,
  },
  mutedText: {
    ...typography.caption,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statusChip: {
    minHeight: TOUCH_TARGET_MIN - 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    backgroundColor: colors.neutral.surface,
    justifyContent: 'center',
  },
  statusChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  statusChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral.textSecondary,
  },
  statusChipTextActive: {
    color: colors.neutral.textInverse,
  },
  notesArea: {
    minHeight: 90,
  },
  savedNotice: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.semantic.successText,
  },
  stepperCard: {
    gap: spacing.md,
  },
  stepperTitle: {
    ...typography.h3,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepItem: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: radii.full,
    backgroundColor: colors.neutral.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  stepCircleRejected: {
    backgroundColor: colors.semantic.errorText,
    borderColor: colors.semantic.errorText,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.neutral.textMuted,
  },
  stepLabelActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  stepLabelRejected: {
    color: colors.semantic.errorText,
    fontWeight: '700',
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: colors.neutral.border,
    marginHorizontal: spacing.xs,
    marginBottom: spacing.lg,
  },
  stepConnectorActive: {
    backgroundColor: colors.brand.primary,
  },
  timeline: {
    gap: 0,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  timelineRail: {
    alignItems: 'center',
    width: 14,
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: radii.full,
    backgroundColor: colors.brand.primary,
    marginTop: 4,
  },
  timelineDotOffer: {
    backgroundColor: colors.semantic.successText,
  },
  timelineDotRejected: {
    backgroundColor: colors.semantic.errorText,
  },
  timelineLine: {
    width: 2,
    height: 24,
    backgroundColor: colors.neutral.border,
    marginVertical: 2,
  },
  timelineContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: spacing.md,
  },
  timelineStatus: {
    ...typography.bodyMedium,
  },
  timelineDate: {
    ...typography.caption,
    fontSize: 12,
  },
});
