import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppCard,
  ErrorRetryCard,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
  StatusBadgeVariant,
} from '@/components/ui';
import { useAiQuota, useGenerateInterviewPrep } from '@/hooks/useAiAssistant';
import { useUserCv } from '@/hooks/useCv';
import { useOffer } from '@/hooks/useOffers';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';
import { InterviewPrepResult, InterviewQuestion } from '@/types/database';

const DIFFICULTY_VARIANT: Record<InterviewQuestion['difficulty'], StatusBadgeVariant> = {
  Facile: 'offer',
  Moyen: 'info',
  Difficile: 'rejected',
};

// Generates targeted interview preparation questions based on the job offer and candidate cv.
export default function AiInterviewScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ offerId?: string | string[] }>();
  const rawOfferId = searchParams.offerId;
  const offerId = Array.isArray(rawOfferId) ? rawOfferId[0] : rawOfferId;

  // Logs a warning when the offer identifier parameter is missing.
  useEffect(() => {
    if (!offerId) {
      console.warn('AiInterviewScreen: missing offerId in route parameters');
    }
  }, [offerId]);

  const { data: offer, isLoading: isOfferLoading } = useOffer(offerId);
  const { data: userCv, isLoading: isCvLoading } = useUserCv();
  const { data: quota, isQuotaUiEnabled, refetch: refetchQuota } = useAiQuota();

  const { mutateAsync: generatePrep, isPending } = useGenerateInterviewPrep();

  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [includeCv, setIncludeCv] = useState<boolean>(Boolean(userCv));
  const [prepResult, setPrepResult] = useState<InterviewPrepResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<'all' | 'RH' | 'Technique'>('all');
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});

  // Toggles the expansion state of a question card.
  const toggleCardExpansion = (index: number) => {
    setExpandedCards((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  // Toggles expansion for all question cards at once.
  const handleToggleAllCards = (shouldExpand: boolean) => {
    if (!prepResult) return;
    const nextState: Record<number, boolean> = {};
    prepResult.questions.forEach((_, idx) => {
      nextState[idx] = shouldExpand;
    });
    setExpandedCards(nextState);
  };

  // Initiates the interview preparation generation workflow.
  const handleGenerateQuestions = async () => {
    if (!offerId || !consentAccepted) {
      return;
    }

    setErrorMessage(null);
    try {
      const result = await generatePrep({
        offerId,
        includeCv: Boolean(includeCv && userCv),
      });
      setPrepResult(result);
      void refetchQuota();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Une erreur inattendue est survenue.';
      setErrorMessage(message);
    }
  };

  if (!offerId) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <ErrorRetryCard
          title="Identifiant manquant"
          message="Aucun identifiant d’offre d’emploi n’a été fourni."
          retryLabel="Retour"
          onRetry={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  if (isOfferLoading || isCvLoading) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </ScreenContainer>
    );
  }

  if (!offer) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <ErrorRetryCard
          title="Offre introuvable"
          message="L’offre demandée n’existe pas ou a été supprimée."
          retryLabel="Retour"
          onRetry={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const isUnlimited = !isQuotaUiEnabled || Boolean(quota?.isUnlimited);
  const remainingQuota = quota?.interviewPrepRemaining ?? 5;
  const isQuotaExhausted = !isUnlimited && remainingQuota <= 0;

  const filteredQuestions = (prepResult?.questions || []).filter((q) =>
    filterCategory === 'all' ? true : q.category === filterCategory
  );
  const hrCount = (prepResult?.questions || []).filter((q) => q.category === 'RH').length;
  const techCount = (prepResult?.questions || []).filter((q) => q.category === 'Technique').length;

  return (
    <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
      <AppCard style={styles.headerCard}>
        <Text style={styles.headerSubtitle}>Préparation d’entretien</Text>
        <Text style={styles.headerTitle}>{offer.title}</Text>
        <Text style={styles.headerCompany}>{offer.company}</Text>

        <StatusBadge
          variant={isUnlimited ? 'offer' : isQuotaExhausted ? 'rejected' : 'info'}
          label={
            isUnlimited
              ? 'Mode test illimité'
              : `${remainingQuota} / 5 préparations restantes aujourd'hui`
          }
        />
      </AppCard>

      {!prepResult ? (
        <AppCard style={styles.consentCard}>
          <View style={styles.consentHeader}>
            <Ionicons name="chatbubbles-outline" size={20} color={colors.brand.primary} />
            <Text style={styles.consentTitle}>Paramètres de génération</Text>
          </View>
          <Text style={styles.consentText}>
            Générez une série complète de 5 à 8 questions RH et 15 à 20 questions techniques
            ciblées pour ce poste, accompagnées de conseils de réponse.
          </Text>

          {userCv ? (
            <View style={styles.switchRow}>
              <Switch
                value={includeCv}
                onValueChange={setIncludeCv}
                trackColor={{ false: colors.neutral.border, true: colors.brand.primary }}
                thumbColor={colors.neutral.surface}
              />
              <Text style={styles.switchLabel}>
                Personnaliser avec mon CV PDF ({userCv.file_name})
              </Text>
            </View>
          ) : null}

          <View style={styles.switchRow}>
            <Switch
              value={consentAccepted}
              onValueChange={setConsentAccepted}
              trackColor={{ false: colors.neutral.border, true: colors.brand.primary }}
              thumbColor={colors.neutral.surface}
            />
            <Text style={styles.switchLabel}>
              J’accepte l’envoi de l’offre{includeCv && userCv ? ' et de mon CV' : ''} à l’assistant IA.
            </Text>
          </View>

          {isQuotaExhausted ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
              <Text style={styles.errorBannerText}>
                Limite quotidienne atteinte — réessayez demain
              </Text>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.semantic.errorText} />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          <PrimaryButton
            title={isPending ? 'Génération en cours...' : 'Générer mes questions'}
            loading={isPending}
            disabled={!consentAccepted || isQuotaExhausted}
            onPress={handleGenerateQuestions}
            icon={<Ionicons name="sparkles" size={18} color={colors.neutral.textInverse} />}
          />
        </AppCard>
      ) : (
        <View style={styles.resultsContainer}>
          <View style={styles.filterRow}>
            {(
              [
                { key: 'all', label: `Toutes (${prepResult.questions.length})` },
                { key: 'RH', label: `RH (${hrCount})` },
                { key: 'Technique', label: `Technique (${techCount})` },
              ] as const
            ).map((tab) => {
              const isSelected = filterCategory === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setFilterCategory(tab.key)}
                  style={[styles.filterChip, isSelected && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.expandActions}>
            <SecondaryButton
              title="Tout déplier"
              onPress={() => handleToggleAllCards(true)}
              style={styles.expandBtn}
            />
            <SecondaryButton
              title="Tout replier"
              onPress={() => handleToggleAllCards(false)}
              style={styles.expandBtn}
            />
          </View>

          {filteredQuestions.map((item, idx) => {
            const isExpanded = Boolean(expandedCards[idx]);
            const diffVariant = DIFFICULTY_VARIANT[item.difficulty] || 'info';

            return (
              <Pressable key={idx} onPress={() => toggleCardExpansion(idx)}>
                <AppCard style={styles.questionCard}>
                  <View style={styles.questionTop}>
                    <View style={styles.questionBadges}>
                      <View style={styles.numberBadge}>
                        <Text style={styles.numberBadgeText}>{idx + 1}</Text>
                      </View>
                      <StatusBadge
                        variant={item.category === 'RH' ? 'interview' : 'info'}
                        label={item.category}
                      />
                      <StatusBadge variant={diffVariant} label={item.difficulty} />
                    </View>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.neutral.textMuted}
                    />
                  </View>

                  <Text style={styles.questionText}>{item.question}</Text>

                  {isExpanded ? (
                    <View style={styles.expandedBody}>
                      <Text style={styles.rationaleTitle}>Pourquoi cette question</Text>
                      <Text style={styles.rationaleText}>{item.rationale}</Text>

                      <Text style={styles.guidelinesTitle}>Pistes de réponse</Text>
                      {item.answer_guidelines.map((guide, gIdx) => (
                        <View key={gIdx} style={styles.bulletItem}>
                          <Text style={styles.bulletSymbol}>▸</Text>
                          <Text style={styles.bulletText}>{guide}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </AppCard>
              </Pressable>
            );
          })}

          {prepResult.disclaimer ? (
            <AppCard muted style={styles.disclaimerCard}>
              <Text style={styles.disclaimerText}>{prepResult.disclaimer}</Text>
            </AppCard>
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  headerCard: {
    gap: spacing.xs,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerTitle: {
    ...typography.h1,
  },
  headerCompany: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  consentCard: {
    gap: spacing.md,
  },
  consentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  consentTitle: {
    ...typography.h3,
  },
  consentText: {
    ...typography.caption,
    lineHeight: 20,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  switchLabel: {
    flex: 1,
    ...typography.caption,
    color: colors.neutral.textPrimary,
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
  resultsContainer: {
    gap: spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  filterChip: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN - 8,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    backgroundColor: colors.neutral.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  filterChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.neutral.textSecondary,
  },
  filterChipTextActive: {
    color: colors.neutral.textInverse,
  },
  expandActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  expandBtn: {
    flex: 1,
  },
  questionCard: {
    gap: spacing.sm,
  },
  questionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  questionBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  numberBadge: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    backgroundColor: colors.brand.primaryLight,
    borderWidth: 1,
    borderColor: colors.brand.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.brand.primary,
  },
  questionText: {
    ...typography.bodyMedium,
  },
  expandedBody: {
    borderTopWidth: 1,
    borderTopColor: colors.neutral.surfaceMuted,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  rationaleTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  rationaleText: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  guidelinesTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.neutral.textPrimary,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletSymbol: {
    fontSize: 13,
    color: colors.brand.primary,
    fontWeight: '700',
  },
  bulletText: {
    flex: 1,
    ...typography.caption,
    color: colors.neutral.textSecondary,
  },
  disclaimerCard: {
    gap: spacing.xs,
  },
  disclaimerText: {
    ...typography.caption,
    fontSize: 12,
  },
});
