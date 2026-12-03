import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppCard,
  EmptyState,
  ErrorRetryCard,
  PrimaryButton,
  ScreenContainer,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { useAiQuota, useAnalyzeCvOffer } from '@/hooks/useAiAssistant';
import { useUserCv } from '@/hooks/useCv';
import { useOffer } from '@/hooks/useOffers';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { CvAnalysisResult } from '@/types/database';

// Provides candidate cv to job offer alignment analysis with explicit privacy consent.
export default function AiAnalysisScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ offerId?: string | string[] }>();
  const rawOfferId = searchParams.offerId;
  const offerId = Array.isArray(rawOfferId) ? rawOfferId[0] : rawOfferId;

  // Logs a warning when the offer identifier parameter is missing.
  useEffect(() => {
    if (!offerId) {
      console.warn('AiAnalysisScreen: missing offerId in route parameters');
    }
  }, [offerId]);

  const { data: offer, isLoading: isOfferLoading } = useOffer(offerId);
  const { data: userCv, isLoading: isCvLoading } = useUserCv();
  const { data: quota, isQuotaUiEnabled, refetch: refetchQuota } = useAiQuota();

  const { mutateAsync: analyzeCv, isPending } = useAnalyzeCvOffer();

  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<CvAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initiates the cv to offer analysis workflow.
  const handleRunAnalysis = async () => {
    if (!offerId || !consentAccepted) {
      return;
    }

    setErrorMessage(null);
    try {
      const result = await analyzeCv({ offerId });
      setAnalysisResult(result);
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

  if (!userCv) {
    return (
      <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
        <EmptyState
          icon="document-text-outline"
          title="CV requis pour l’analyse"
          description={`Pour évaluer l’adéquation de votre profil avec le poste de ${offer.title} chez ${offer.company}, vous devez importer votre CV au format PDF.`}
          actionLabel="Gérer mon CV"
          onAction={() => router.push('/cv' as never)}
        />
      </ScreenContainer>
    );
  }

  const isUnlimited = !isQuotaUiEnabled || Boolean(quota?.isUnlimited);
  const remainingQuota = quota?.cvAnalysisRemaining ?? 3;
  const isQuotaExhausted = !isUnlimited && remainingQuota <= 0;

  return (
    <ScreenContainer edges={['left', 'right']} contentContainerStyle={styles.content}>
      <AppCard style={styles.headerCard}>
        <Text style={styles.headerSubtitle}>Analyse d’adéquation</Text>
        <Text style={styles.headerTitle}>{offer.title}</Text>
        <Text style={styles.headerCompany}>{offer.company}</Text>

        <StatusBadge
          variant={isUnlimited ? 'offer' : isQuotaExhausted ? 'rejected' : 'info'}
          label={
            isUnlimited
              ? 'Mode test illimité'
              : `${remainingQuota} / 3 analyses restantes aujourd'hui`
          }
        />
      </AppCard>

      {!analysisResult ? (
        <AppCard style={styles.consentCard}>
          <View style={styles.consentHeader}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.brand.primary} />
            <Text style={styles.consentTitle}>Confidentialité et consentement</Text>
          </View>
          <Text style={styles.consentText}>
            Votre CV PDF et la description de cette offre seront transmis de manière sécurisée à
            notre assistant IA pour comparer vos compétences. Aucun score arbitraire ne sera calculé.
          </Text>

          <View style={styles.switchRow}>
            <Switch
              value={consentAccepted}
              onValueChange={setConsentAccepted}
              trackColor={{ false: colors.neutral.border, true: colors.brand.primary }}
              thumbColor={colors.neutral.surface}
            />
            <Text style={styles.switchLabel}>
              J’accepte l’envoi de mon CV et de l’offre pour cette analyse.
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
            title={isPending ? 'Analyse en cours...' : 'Lancer l’analyse IA'}
            loading={isPending}
            disabled={!consentAccepted || isQuotaExhausted}
            onPress={handleRunAnalysis}
            icon={<Ionicons name="sparkles" size={18} color={colors.neutral.textInverse} />}
          />
        </AppCard>
      ) : (
        <View style={styles.resultsContainer}>
          <AppCard style={styles.overviewCard}>
            <Text style={styles.overviewTitle}>Synthèse de correspondance</Text>
            <View style={styles.overviewRow}>
              <View style={[styles.overviewStat, styles.overviewStatMatched]}>
                <Text style={styles.overviewValueMatched}>
                  {analysisResult.matched_skills.length}
                </Text>
                <Text style={styles.overviewLabelMatched}>Compétences confirmées</Text>
              </View>
              <View style={[styles.overviewStat, styles.overviewStatMissing]}>
                <Text style={styles.overviewValueMissing}>
                  {analysisResult.missing_skills.length}
                </Text>
                <Text style={styles.overviewLabelMissing}>Compétences manquantes</Text>
              </View>
            </View>
          </AppCard>

          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="checkmark-circle" size={19} color={colors.semantic.successText} />
              <Text style={styles.sectionTitle}>Compétences confirmées</Text>
            </View>
            {analysisResult.matched_skills.length === 0 ? (
              <Text style={styles.mutedText}>Aucune compétence correspondante identifiée.</Text>
            ) : (
              <View style={styles.chipsWrap}>
                {analysisResult.matched_skills.map((skill, idx) => (
                  <View key={idx} style={styles.matchedChip}>
                    <Text style={styles.matchedChipText}>{skill}</Text>
                  </View>
                ))}
              </View>
            )}
          </AppCard>

          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="alert-circle" size={19} color={colors.semantic.warningText} />
              <Text style={styles.sectionTitle}>Compétences manquantes</Text>
            </View>
            {analysisResult.missing_skills.length === 0 ? (
              <Text style={styles.mutedText}>Aucune compétence manquante détectée.</Text>
            ) : (
              <View style={styles.chipsWrap}>
                {analysisResult.missing_skills.map((skill, idx) => (
                  <View key={idx} style={styles.missingChip}>
                    <Text style={styles.missingChipText}>{skill}</Text>
                  </View>
                ))}
              </View>
            )}
          </AppCard>

          <AppCard style={{ ...styles.sectionCard, ...styles.strengthsCard }}>
            <Text style={styles.sectionTitle}>Points forts du profil</Text>
            {analysisResult.strengths.map((point, index) => (
              <View key={index} style={styles.bulletItem}>
                <Text style={styles.bulletSymbol}>▸</Text>
                <Text style={styles.bulletText}>{point}</Text>
              </View>
            ))}
          </AppCard>

          <AppCard style={{ ...styles.sectionCard, ...styles.gapsCard }}>
            <Text style={styles.sectionTitle}>Écarts et points de vigilance</Text>
            {analysisResult.gaps_and_risks.map((gap, index) => (
              <View key={index} style={styles.bulletItem}>
                <Text style={styles.bulletWarningSymbol}>▸</Text>
                <Text style={styles.bulletText}>{gap}</Text>
              </View>
            ))}
          </AppCard>

          <AppCard style={{ ...styles.sectionCard, ...styles.actionsCard }}>
            <Text style={styles.sectionTitle}>Actions recommandées</Text>
            {analysisResult.actionable_recommendations.map((action, index) => (
              <View key={index} style={styles.bulletItem}>
                <Text style={styles.bulletActionSymbol}>➔</Text>
                <Text style={styles.bulletText}>{action}</Text>
              </View>
            ))}
          </AppCard>

          <AppCard muted style={styles.disclaimerCard}>
            <Text style={styles.disclaimerTitle}>Limites de l’analyse IA</Text>
            <Text style={styles.disclaimerText}>{analysisResult.disclaimer}</Text>
            <Text style={styles.disclaimerSubtext}>
              JobPilot AI n’attribue délibérément aucun score arbitraire pour favoriser une lecture
              qualitative de vos compétences.
            </Text>
          </AppCard>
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
  overviewCard: {
    gap: spacing.sm,
  },
  overviewTitle: {
    ...typography.h3,
  },
  overviewRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  overviewStat: {
    flex: 1,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  overviewStatMatched: {
    backgroundColor: colors.semantic.successBg,
    borderColor: colors.semantic.successBorder,
  },
  overviewStatMissing: {
    backgroundColor: colors.semantic.warningBg,
    borderColor: colors.semantic.warningBorder,
  },
  overviewValueMatched: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.semantic.successText,
  },
  overviewValueMissing: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.semantic.warningText,
  },
  overviewLabelMatched: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.semantic.successText,
    textAlign: 'center',
  },
  overviewLabelMissing: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.semantic.warningText,
    textAlign: 'center',
  },
  strengthsCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  gapsCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  actionsCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.brand.primary,
  },
  sectionCard: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sectionTitle: {
    ...typography.h2,
  },
  mutedText: {
    ...typography.caption,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  matchedChip: {
    backgroundColor: colors.semantic.successBg,
    borderWidth: 1,
    borderColor: colors.semantic.successBorder,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  matchedChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.semantic.successText,
  },
  missingChip: {
    backgroundColor: colors.semantic.warningBg,
    borderWidth: 1,
    borderColor: colors.semantic.warningBorder,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  missingChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.semantic.warningText,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletSymbol: {
    fontSize: 14,
    color: colors.semantic.successText,
    fontWeight: '700',
  },
  bulletWarningSymbol: {
    fontSize: 14,
    color: colors.semantic.warningText,
    fontWeight: '700',
  },
  bulletActionSymbol: {
    fontSize: 14,
    color: colors.brand.primary,
    fontWeight: '700',
  },
  bulletText: {
    flex: 1,
    ...typography.body,
    color: colors.neutral.textSecondary,
  },
  disclaimerCard: {
    gap: spacing.xs,
  },
  disclaimerTitle: {
    ...typography.bodyMedium,
    fontSize: 13,
  },
  disclaimerText: {
    ...typography.caption,
  },
  disclaimerSubtext: {
    ...typography.caption,
    fontSize: 12,
    color: colors.neutral.textMuted,
  },
});
