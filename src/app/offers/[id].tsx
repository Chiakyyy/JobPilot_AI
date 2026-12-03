import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import {
  useApplicationByOffer,
  useApplicationMutations,
  useOfferApplicants,
} from '@/hooks/useApplications';
import { useOffer, useOfferMutations } from '@/hooks/useOffers';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { ApplicationStatus } from '@/types/database';

const STATUS_BADGE_MAP: Record<ApplicationStatus, StatusBadgeVariant> = {
  Saved: 'saved',
  Applied: 'applied',
  Interview: 'interview',
  Offer: 'offer',
  Rejected: 'rejected',
};

// Displays complete details, creator actions, and received applicants for a job offer.
export default function OfferDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const searchParams = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(searchParams.id) ? searchParams.id[0] : searchParams.id;
  const { user } = useAuth();

  const { data: offer, isLoading, isError, error, refetch } = useOffer(id);
  const normalizedOfferId = offer?.id || id;
  const isOwner = Boolean(user?.id && offer?.user_id === user.id);

  const { data: existingApp, isLoading: isAppLoading } = useApplicationByOffer(
    !isOwner ? id : undefined
  );
  const { data: applicants, isLoading: isApplicantsLoading } = useOfferApplicants(
    isOwner ? id : undefined
  );

  const { deleteOffer, updateOffer, isDeleting, isUpdating } = useOfferMutations();
  const { createApplication, isCreating } = useApplicationMutations();

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editCompany, setEditCompany] = useState<string>('');
  const [editLocation, setEditLocation] = useState<string>('');
  const [editUrl, setEditUrl] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');

  // Initializes form fields and opens the edit modal dialog.
  const handleStartEdit = () => {
    if (!offer) {
      return;
    }
    setEditTitle(offer.title);
    setEditCompany(offer.company);
    setEditLocation(offer.location || '');
    setEditUrl(offer.url || '');
    setEditDescription(offer.description || '');
    setEditNotes(offer.notes || '');
    setIsEditing(true);
  };

  // Persists edited offer properties to the database.
  const handleSaveEdit = async () => {
    if (!id || !editTitle.trim() || !editCompany.trim()) {
      Alert.alert('Champs requis', 'Veuillez renseigner au minimum le titre et l’entreprise.');
      return;
    }
    try {
      await updateOffer({
        id,
        input: {
          title: editTitle.trim(),
          company: editCompany.trim(),
          location: editLocation.trim() || null,
          url: editUrl.trim() || null,
          description: editDescription.trim() || null,
          notes: editNotes.trim() || null,
        },
      });
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update offer', err);
      Alert.alert('Erreur', 'Impossible de modifier l’offre.');
    }
  };

  // Prompts for confirmation before deleting a job offer record.
  const handleDelete = () => {
    if (!id) {
      return;
    }
    Alert.alert(
      'Supprimer l’offre',
      'Êtes-vous sûr de vouloir supprimer cette offre ? Les candidatures liées seront également supprimées.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteOffer(id);
              router.replace('/(tabs)/offers');
            } catch (err) {
              console.error('Delete offer failed', err);
              Alert.alert('Erreur', 'Impossible de supprimer l’offre.');
            }
          },
        },
      ]
    );
  };

  // Creates a new application or navigates to an existing application.
  const handleApplicationAction = async () => {
    if (!id) {
      return;
    }
    if (existingApp?.id) {
      router.push(`/applications/${existingApp.id}` as never);
      return;
    }

    try {
      const created = await createApplication({
        offer_id: id,
        status: 'Applied',
      });
      router.push(`/applications/${created.id}` as never);
    } catch (err) {
      console.error('Failed to create application from offer', err);
      Alert.alert('Erreur', 'Impossible de postuler à cette offre.');
    }
  };

  // Opens the external offer url in a web browser view.
  const handleOpenUrl = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch (err) {
      console.error('Failed to open url', err);
    }
  };

  if (isLoading || (!isOwner && isAppLoading)) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (isError || !offer) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <ErrorRetryCard
          title="Offre introuvable"
          message={
            error instanceof Error
              ? error.message
              : 'Cette offre n’existe pas ou a été supprimée.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      </ScreenContainer>
    );
  }

  const formattedDate = new Date(offer.created_at).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const monogram = (offer.company || 'E').trim().charAt(0).toUpperCase();

  return (
    <>
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <AppCard style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={styles.monogram}>
              <Text style={styles.monogramText}>{monogram}</Text>
            </View>
            <View style={styles.headerMeta}>
              <Text style={styles.companyName}>{offer.company}</Text>
              <Text style={styles.jobTitle}>{offer.title}</Text>
            </View>
          </View>

          <View style={styles.badgeRow}>
            <StatusBadge
              variant={isOwner ? 'info' : 'neutral'}
              label={
                isOwner
                  ? 'Votre publication'
                  : `Publiée par ${offer.poster?.display_name || 'un recruteur'}`
              }
            />
            {offer.location ? (
              <View style={styles.locationChip}>
                <Ionicons name="location-outline" size={13} color={colors.neutral.textSecondary} />
                <Text style={styles.locationText}>{offer.location}</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.dateText}>Ajoutée le {formattedDate}</Text>

          {offer.url ? (
            <SecondaryButton
              title="Ouvrir l’annonce en ligne"
              onPress={() => {
                void handleOpenUrl(offer.url!);
              }}
              icon={<Ionicons name="open-outline" size={16} color={colors.brand.primary} />}
            />
          ) : null}

          {isOwner ? (
            <View style={styles.ownerActionsRow}>
              <SecondaryButton
                title="Modifier l’offre"
                onPress={handleStartEdit}
                style={styles.ownerBtn}
              />
              <SecondaryButton
                title="Supprimer"
                destructive
                loading={isDeleting}
                onPress={handleDelete}
                style={styles.ownerBtn}
              />
            </View>
          ) : null}
        </AppCard>

        {isOwner ? (
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Candidatures reçues</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{applicants?.length || 0}</Text>
              </View>
            </View>

            {isApplicantsLoading ? (
              <ActivityIndicator color={colors.brand.primary} style={styles.loaderSpacing} />
            ) : !applicants || applicants.length === 0 ? (
              <View style={styles.emptyApplicantsBox}>
                <Text style={styles.emptyApplicantsText}>
                  Aucune candidature reçue pour le moment.
                </Text>
              </View>
            ) : (
              <View style={styles.applicantsList}>
                {applicants.map((app) => {
                  const badgeVariant = STATUS_BADGE_MAP[app.status] || 'applied';
                  return (
                    <Pressable
                      key={app.id}
                      style={({ pressed }) => [
                        styles.applicantItem,
                        pressed && styles.pressedCard,
                      ]}
                      onPress={() => router.push(`/applications/${app.id}` as never)}
                    >
                      <View style={styles.applicantHeader}>
                        <Text style={styles.applicantName}>
                          {app.applicant?.display_name || 'Candidat'}
                        </Text>
                        <StatusBadge variant={badgeVariant} />
                      </View>

                      {app.applicant?.target_role ? (
                        <Text style={styles.applicantRole}>{app.applicant.target_role}</Text>
                      ) : null}
                      {app.applicant?.experience_level ? (
                        <Text style={styles.applicantExp}>
                          Expérience : {app.applicant.experience_level}
                        </Text>
                      ) : null}

                      {app.applicant?.skills && app.applicant.skills.length > 0 ? (
                        <View style={styles.skillsRow}>
                          {app.applicant.skills.slice(0, 4).map((skill, sIdx) => (
                            <View key={sIdx} style={styles.skillChip}>
                              <Text style={styles.skillChipText}>{skill}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      <Text style={styles.applicantAppliedDate}>
                        Postulé le {new Date(app.applied_at).toLocaleDateString('fr-FR')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </AppCard>
        ) : (
          <AppCard style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Votre candidature</Text>
            <PrimaryButton
              title={existingApp?.id ? 'Voir ma candidature' : 'Postuler à cette offre'}
              loading={isCreating}
              onPress={handleApplicationAction}
            />
          </AppCard>
        )}

        <AppCard style={styles.sectionCard}>
          <View style={styles.aiHeader}>
            <Ionicons name="sparkles" size={18} color={colors.brand.primary} />
            <Text style={styles.sectionTitle}>Assistance intelligente</Text>
          </View>

          <View style={styles.featureItem}>
            <Text style={styles.featureTitle}>Analyser CV et offre</Text>
            <Text style={styles.featureDesc}>
              Évaluez l’adéquation du profil et identifiez les compétences recherchées.
            </Text>
            <SecondaryButton
              title="Lancer l’analyse IA"
              onPress={() => {
                if (normalizedOfferId) {
                  router.push({
                    pathname: '/ai/analysis',
                    params: { offerId: normalizedOfferId },
                  } as never);
                }
              }}
              icon={<Ionicons name="analytics-outline" size={17} color={colors.brand.primary} />}
            />
          </View>

          <View style={styles.featureItem}>
            <Text style={styles.featureTitle}>Préparer l’entretien</Text>
            <Text style={styles.featureDesc}>
              Générez des questions types et des suggestions de réponses ciblées.
            </Text>
            <SecondaryButton
              title="Préparer mon entretien"
              onPress={() => {
                if (normalizedOfferId) {
                  router.push({
                    pathname: '/ai/interview',
                    params: { offerId: normalizedOfferId },
                  } as never);
                }
              }}
              icon={<Ionicons name="chatbubbles-outline" size={17} color={colors.brand.primary} />}
            />
          </View>
        </AppCard>

        {offer.description ? (
          <AppCard style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Description du poste</Text>
            <Text style={styles.bodyText}>{offer.description}</Text>
          </AppCard>
        ) : null}

        {offer.notes ? (
          <AppCard style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <Text style={styles.bodyText}>{offer.notes}</Text>
          </AppCard>
        ) : null}
      </ScreenContainer>

      <View style={[styles.stickyBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        {!isOwner ? (
          <PrimaryButton
            title={existingApp?.id ? 'Voir ma candidature' : 'Postuler'}
            loading={isCreating}
            onPress={handleApplicationAction}
            style={styles.stickyPrimaryBtn}
          />
        ) : null}

        <SecondaryButton
          title="Analyser"
          onPress={() => {
            if (normalizedOfferId) {
              router.push({
                pathname: '/ai/analysis',
                params: { offerId: normalizedOfferId },
              } as never);
            }
          }}
          icon={<Ionicons name="sparkles" size={16} color={colors.brand.primary} />}
          style={styles.stickyAiBtn}
        />

        <SecondaryButton
          title="Entretien"
          onPress={() => {
            if (normalizedOfferId) {
              router.push({
                pathname: '/ai/interview',
                params: { offerId: normalizedOfferId },
              } as never);
            }
          }}
          icon={<Ionicons name="chatbubbles-outline" size={16} color={colors.brand.primary} />}
          style={styles.stickyAiBtn}
        />
      </View>

      <Modal visible={isEditing} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Modifier l’offre</Text>

            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalScrollContent}>
              <FormInput
                label="Titre du poste *"
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Ex. Développeur React Native"
              />
              <FormInput
                label="Entreprise *"
                value={editCompany}
                onChangeText={setEditCompany}
                placeholder="Ex. TechCorp"
              />
              <FormInput
                label="Localisation"
                value={editLocation}
                onChangeText={setEditLocation}
                placeholder="Ex. Paris / Télétravail"
              />
              <FormInput
                label="Lien de l’annonce"
                value={editUrl}
                onChangeText={setEditUrl}
                placeholder="https://..."
                autoCapitalize="none"
              />
              <FormInput
                label="Description"
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder="Description du poste..."
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={styles.textArea}
              />
              <FormInput
                label="Notes"
                value={editNotes}
                onChangeText={setEditNotes}
                placeholder="Notes personnelles..."
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={styles.notesArea}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <SecondaryButton
                title="Annuler"
                onPress={() => setIsEditing(false)}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title="Enregistrer"
                loading={isUpdating}
                onPress={handleSaveEdit}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: 110,
  },
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.neutral.surface,
    borderTopWidth: 1,
    borderTopColor: colors.neutral.border,
  },
  stickyPrimaryBtn: {
    flex: 1.4,
  },
  stickyAiBtn: {
    flex: 1,
  },
  headerCard: {
    gap: spacing.md,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  monogram: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.brand.primaryLight,
    borderWidth: 1,
    borderColor: colors.brand.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.brand.primary,
  },
  headerMeta: {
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
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    alignItems: 'center',
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.neutral.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
  },
  locationText: {
    fontSize: 12,
    color: colors.neutral.textSecondary,
    fontWeight: '500',
  },
  dateText: {
    ...typography.caption,
    fontSize: 12,
  },
  ownerActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  ownerBtn: {
    flex: 1,
  },
  sectionCard: {
    gap: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.h2,
  },
  countBadge: {
    backgroundColor: colors.brand.primaryLight,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  loaderSpacing: {
    marginVertical: spacing.md,
  },
  emptyApplicantsBox: {
    backgroundColor: colors.neutral.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.lg,
    alignItems: 'center',
  },
  emptyApplicantsText: {
    ...typography.caption,
    textAlign: 'center',
  },
  applicantsList: {
    gap: spacing.sm,
  },
  applicantItem: {
    borderWidth: 1,
    borderColor: colors.neutral.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
    backgroundColor: colors.neutral.surface,
  },
  pressedCard: {
    opacity: 0.9,
  },
  applicantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  applicantName: {
    ...typography.bodyMedium,
    flex: 1,
  },
  applicantRole: {
    ...typography.caption,
    color: colors.neutral.textPrimary,
  },
  applicantExp: {
    ...typography.caption,
    fontSize: 12,
  },
  skillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  skillChip: {
    backgroundColor: colors.neutral.surfaceMuted,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  skillChipText: {
    fontSize: 11,
    color: colors.neutral.textSecondary,
    fontWeight: '600',
  },
  applicantAppliedDate: {
    ...typography.caption,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  featureItem: {
    backgroundColor: colors.neutral.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  featureTitle: {
    ...typography.h3,
  },
  featureDesc: {
    ...typography.caption,
  },
  bodyText: {
    ...typography.body,
    color: colors.neutral.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.neutral.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    maxHeight: '88%',
    gap: spacing.md,
  },
  modalTitle: {
    ...typography.h2,
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalScrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  textArea: {
    minHeight: 90,
  },
  notesArea: {
    minHeight: 70,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});
