import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppCard,
  EmptyState,
  ErrorRetryCard,
  ScreenContainer,
  SkeletonCard,
  StatusBadge,
  StatusBadgeVariant,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useUserCv } from '@/hooks/useCv';
import { useDashboardStats } from '@/hooks/useDashboardStats';
import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';
import { ApplicationStatus } from '@/types/database';

const STATUS_BADGE_MAP: Record<ApplicationStatus, StatusBadgeVariant> = {
  Saved: 'saved',
  Applied: 'applied',
  Interview: 'interview',
  Offer: 'offer',
  Rejected: 'rejected',
};

const PIPELINE_CONFIG: {
  status: ApplicationStatus;
  label: string;
  dotColor: string;
  barColor: string;
}[] = [
  {
    status: 'Applied',
    label: 'Postulé',
    dotColor: colors.semantic.infoText,
    barColor: '#3B82F6',
  },
  {
    status: 'Interview',
    label: 'Entretien',
    dotColor: colors.semantic.purpleText,
    barColor: '#8B5CF6',
  },
  {
    status: 'Offer',
    label: 'Offre',
    dotColor: colors.semantic.successText,
    barColor: '#10B981',
  },
  {
    status: 'Rejected',
    label: 'Refusée',
    dotColor: colors.semantic.errorText,
    barColor: '#EF4444',
  },
];

// Formats the candidate display name and falls back cleanly when blank or purely numeric.
function formatCandidateName(displayName?: string | null, email?: string | null): string {
  const raw = (displayName || '').trim();
  if (raw && !/^\d+$/.test(raw)) {
    return raw;
  }
  const emailPrefix = (email || '').split('@')[0]?.trim() || '';
  if (emailPrefix && !/^\d+$/.test(emailPrefix)) {
    return emailPrefix;
  }
  return 'Candidat';
}

// Extracts two-letter company initials for monogram avatars.
function getCompanyInitials(company?: string | null): string {
  const cleaned = (company || 'E').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

// Presents the executive career command center dashboard with hero metrics, pipeline bar, and recent applications.
export default function HomeScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { data: userCv } = useUserCv();
  const { data: stats, isLoading, isError, error, refetch, isRefetching } = useDashboardStats();

  const candidateName = formatCandidateName(profile?.display_name, user?.email);
  const totalCount = stats?.total || 0;
  const interviewCount = stats?.byStatus.Interview || 0;
  const viewedCount = (stats?.recentApplications || []).filter((a) =>
    Boolean(a.viewed_by_recruiter_at)
  ).length;

  const pipelineTotal = PIPELINE_CONFIG.reduce(
    (sum, item) => sum + (stats?.byStatus[item.status] || 0),
    0
  );

  return (
    <ScreenContainer
      edges={['left', 'right']}
      refreshing={isRefetching}
      onRefresh={() => {
        void refetch();
      }}
      contentContainerStyle={styles.content}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroGreetingCol}>
            <Text style={styles.heroEyebrow}>Tableau de bord</Text>
            <Text style={styles.heroGreeting} numberOfLines={1}>
              Bonjour, {candidateName}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/cv')}
            style={({ pressed }) => [
              styles.cvPill,
              userCv ? styles.cvPillActive : styles.cvPillMissing,
              pressed && styles.pressedItem,
            ]}
          >
            <Text
              style={[
                styles.cvPillText,
                userCv ? styles.cvPillTextActive : styles.cvPillTextMissing,
              ]}
            >
              {userCv ? 'CV actif ✓' : 'Ajouter un CV →'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.heroMetricsBar}>
          <View style={styles.heroMetricItem}>
            <Text style={styles.heroMetricValue}>{totalCount}</Text>
            <Text style={styles.heroMetricLabel}>Total</Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricItem}>
            <Text style={styles.heroMetricValue}>{interviewCount}</Text>
            <Text style={styles.heroMetricLabel}>En entretien</Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricItem}>
            <Text style={styles.heroMetricValue}>{viewedCount}</Text>
            <Text style={styles.heroMetricLabel}>Vues recruteur</Text>
          </View>
        </View>
      </View>

      <View style={styles.quickActionsRow}>
        <Link href="/offers/new" asChild>
          <Pressable style={({ pressed }) => [styles.quickTileWrapper, pressed && styles.pressedItem]}>
            <AppCard style={styles.quickTile}>
              <View style={[styles.quickIconBox, styles.quickIconIndigo]}>
                <Ionicons name="add-circle" size={22} color={colors.brand.primary} />
              </View>
              <Text style={styles.quickTileTitle}>Nouvelle offre</Text>
              <Text style={styles.quickTileSub} numberOfLines={1}>
                Ajouter une offre
              </Text>
            </AppCard>
          </Pressable>
        </Link>

        <Link href="/(tabs)/offers" asChild>
          <Pressable style={({ pressed }) => [styles.quickTileWrapper, pressed && styles.pressedItem]}>
            <AppCard style={styles.quickTile}>
              <View style={[styles.quickIconBox, styles.quickIconEmerald]}>
                <Ionicons name="compass" size={22} color={colors.semantic.successText} />
              </View>
              <Text style={styles.quickTileTitle}>Explorer les offres</Text>
              <Text style={styles.quickTileSub} numberOfLines={1}>
                Analyser & postuler
              </Text>
            </AppCard>
          </Pressable>
        </Link>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Avancement du pipeline</Text>

        {isLoading ? (
          <SkeletonCard />
        ) : isError ? (
          <ErrorRetryCard
            message={
              error instanceof Error
                ? error.message
                : 'Erreur lors du calcul des statistiques.'
            }
            onRetry={() => {
              void refetch();
            }}
          />
        ) : (
          <AppCard style={styles.pipelineCard}>
            <View style={styles.progressTrack}>
              {pipelineTotal === 0 ? (
                <View style={styles.progressEmpty} />
              ) : (
                PIPELINE_CONFIG.map((item) => {
                  const count = stats?.byStatus[item.status] || 0;
                  if (count === 0) {
                    return null;
                  }
                  return (
                    <View
                      key={item.status}
                      style={[
                        styles.progressSegment,
                        { flex: count, backgroundColor: item.barColor },
                      ]}
                    />
                  );
                })
              )}
            </View>

            <View style={styles.pipelineGrid}>
              {PIPELINE_CONFIG.map((item) => {
                const count = stats?.byStatus[item.status] || 0;
                return (
                  <Pressable
                    key={item.status}
                    onPress={() => router.push('/(tabs)/applications')}
                    style={({ pressed }) => [
                      styles.pipelineTile,
                      pressed && styles.pressedItem,
                    ]}
                  >
                    <View style={styles.pipelineTileTop}>
                      <View style={[styles.statusDot, { backgroundColor: item.dotColor }]} />
                      <Text style={styles.pipelineTileLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={colors.neutral.textMuted}
                      />
                    </View>
                    <Text style={styles.pipelineTileCount}>{count}</Text>
                  </Pressable>
                );
              })}
            </View>
          </AppCard>
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Dernières candidatures</Text>
          <Link href="/(tabs)/applications" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.seeAllText}>Tout voir →</Text>
            </Pressable>
          </Link>
        </View>

        {!isLoading &&
        (!stats?.recentApplications || stats.recentApplications.length === 0) ? (
          <EmptyState
            icon="document-text-outline"
            title="Aucune candidature enregistrée"
            description="Ajoutez une offre d’emploi et convertissez-la en candidature pour activer votre tableau de bord."
            actionLabel="Ajouter une offre"
            onAction={() => router.push('/offers/new')}
          />
        ) : (
          <View style={styles.recentList}>
            {stats?.recentApplications.map((app) => {
              const badgeVariant = STATUS_BADGE_MAP[app.status] || 'applied';
              const formattedDate = new Date(app.updated_at).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
              });
              const isViewed = Boolean(app.viewed_by_recruiter_at);
              const initials = getCompanyInitials(app.offer?.company);

              return (
                <Pressable
                  key={app.id}
                  onPress={() => router.push(`/applications/${app.id}` as never)}
                  style={({ pressed }) => [pressed && styles.pressedItem]}
                >
                  <AppCard style={styles.recentCard}>
                    <View style={styles.recentRow}>
                      <View style={styles.monogramAvatar}>
                        <Text style={styles.monogramText}>{initials}</Text>
                      </View>

                      <View style={styles.recentBody}>
                        <View style={styles.recentTopLine}>
                          <Text style={styles.recentTitle} numberOfLines={1}>
                            {app.offer?.title || 'Poste'}
                          </Text>
                          <Text style={styles.recentDate}>{formattedDate}</Text>
                        </View>
                        <Text style={styles.recentCompany} numberOfLines={1}>
                          {app.offer?.company || 'Entreprise'}
                        </Text>
                        <View style={styles.recentBadges}>
                          <StatusBadge variant={badgeVariant} />
                          {isViewed ? <StatusBadge variant="viewed" /> : null}
                        </View>
                      </View>
                    </View>
                  </AppCard>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  heroCard: {
    backgroundColor: '#1E1B4B',
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.lg,
    ...shadows.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroGreetingCol: {
    flex: 1,
    gap: 2,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '600',
    color: '#A5B4FC',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  heroGreeting: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cvPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  cvPillActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  cvPillMissing: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderColor: 'rgba(251, 191, 36, 0.5)',
  },
  cvPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cvPillTextActive: {
    color: '#6EE7B7',
  },
  cvPillTextMissing: {
    color: '#FCD34D',
  },
  heroMetricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  heroMetricItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroMetricValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroMetricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#C7D2FE',
  },
  heroMetricDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickTileWrapper: {
    flex: 1,
  },
  quickTile: {
    gap: spacing.xs,
  },
  quickIconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  quickIconIndigo: {
    backgroundColor: colors.brand.primaryLight,
  },
  quickIconEmerald: {
    backgroundColor: colors.semantic.successBg,
  },
  quickTileTitle: {
    ...typography.h3,
    fontSize: 15,
  },
  quickTileSub: {
    ...typography.caption,
    fontSize: 12,
  },
  section: {
    gap: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...typography.h2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  pipelineCard: {
    gap: spacing.md,
  },
  progressTrack: {
    height: 10,
    borderRadius: radii.full,
    backgroundColor: colors.neutral.surfaceMuted,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  progressEmpty: {
    flex: 1,
    backgroundColor: colors.neutral.surfaceMuted,
  },
  progressSegment: {
    height: '100%',
  },
  pipelineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pipelineTile: {
    width: '48.5%',
    backgroundColor: colors.neutral.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pipelineTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
  pipelineTileLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral.textSecondary,
  },
  pipelineTileCount: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.neutral.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  recentList: {
    gap: spacing.sm,
  },
  pressedItem: {
    opacity: 0.9,
  },
  recentCard: {
    padding: spacing.md,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  monogramAvatar: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.brand.primaryLight,
    borderWidth: 1,
    borderColor: colors.brand.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.brand.primary,
  },
  recentBody: {
    flex: 1,
    gap: 3,
  },
  recentTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  recentTitle: {
    ...typography.bodyMedium,
    flex: 1,
  },
  recentDate: {
    ...typography.caption,
    fontSize: 12,
  },
  recentCompany: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  recentBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
});
