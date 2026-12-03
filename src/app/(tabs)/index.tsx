import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppCard,
  EmptyState,
  ErrorRetryCard,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
  StatusBadgeVariant,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDashboardStats } from '@/hooks/useDashboardStats';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { ApplicationStatus } from '@/types/database';

const STATUS_BADGE_MAP: Record<ApplicationStatus, StatusBadgeVariant> = {
  Saved: 'saved',
  Applied: 'applied',
  Interview: 'interview',
  Offer: 'offer',
  Rejected: 'rejected',
};

const KPI_CONFIG: {
  status: ApplicationStatus;
  label: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    status: 'Applied',
    label: 'Postulé',
    color: colors.semantic.infoText,
    bg: colors.semantic.infoBg,
    border: colors.semantic.infoBorder,
  },
  {
    status: 'Interview',
    label: 'Entretien',
    color: colors.semantic.purpleText,
    bg: colors.semantic.purpleBg,
    border: colors.semantic.purpleBorder,
  },
  {
    status: 'Offer',
    label: 'Offre',
    color: colors.semantic.successText,
    bg: colors.semantic.successBg,
    border: colors.semantic.successBorder,
  },
  {
    status: 'Rejected',
    label: 'Refusée',
    color: colors.semantic.errorText,
    bg: colors.semantic.errorBg,
    border: colors.semantic.errorBorder,
  },
];

// Presents the candidate overview dashboard with application metrics, recruiter view alerts, and quick actions.
export default function HomeScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { data: stats, isLoading, isError, error, refetch, isRefetching } = useDashboardStats();

  const candidateName = profile?.display_name || user?.email?.split('@')[0] || 'Candidat';

  return (
    <ScreenContainer
      edges={['left', 'right']}
      refreshing={isRefetching}
      onRefresh={() => {
        void refetch();
      }}
      contentContainerStyle={styles.content}
    >
      <AppCard style={styles.welcomeCard}>
        <View style={styles.welcomeHeader}>
          <View style={styles.welcomeTextCol}>
            <Text style={styles.greeting}>Bonjour, {candidateName}</Text>
            <Text style={styles.tagline}>
              Suivez vos opportunités et pilotez l’avancement de vos candidatures.
            </Text>
          </View>
          <View style={styles.welcomeIcon}>
            <Ionicons name="sparkles" size={22} color={colors.brand.primary} />
          </View>
        </View>

        <View style={styles.actionRow}>
          <Link href="/offers/new" asChild>
            <PrimaryButton
              title="+ Ajouter une offre"
              onPress={() => {}}
              style={styles.actionBtn}
            />
          </Link>
          <Link href="/(tabs)/offers" asChild>
            <SecondaryButton
              title="Voir les offres"
              onPress={() => {}}
              style={styles.actionBtn}
            />
          </Link>
        </View>
      </AppCard>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Aperçu des candidatures</Text>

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
          <View style={styles.statsGrid}>
            <View style={styles.statCardHighlight}>
              <Text style={styles.statHighlightValue}>{stats?.total || 0}</Text>
              <Text style={styles.statHighlightLabel}>Total candidatures</Text>
            </View>

            <View style={styles.statRow}>
              {KPI_CONFIG.map((item) => {
                const count = stats?.byStatus[item.status] || 0;
                return (
                  <View
                    key={item.status}
                    style={[
                      styles.statBadgeCard,
                      { backgroundColor: item.bg, borderColor: item.border },
                    ]}
                  >
                    <Text style={[styles.statBadgeValue, { color: item.color }]}>
                      {count}
                    </Text>
                    <Text
                      style={[styles.statBadgeLabel, { color: item.color }]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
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

              return (
                <Pressable
                  key={app.id}
                  onPress={() => router.push(`/applications/${app.id}` as never)}
                  style={({ pressed }) => [pressed && styles.pressedCard]}
                >
                  <AppCard style={styles.recentCard}>
                    <View style={styles.recentCardTop}>
                      <View style={styles.recentCardLeft}>
                        <Text style={styles.recentCompany} numberOfLines={1}>
                          {app.offer?.company || 'Entreprise'}
                        </Text>
                        <Text style={styles.recentTitle} numberOfLines={1}>
                          {app.offer?.title || 'Poste'}
                        </Text>
                      </View>
                      <Text style={styles.recentDate}>{formattedDate}</Text>
                    </View>

                    <View style={styles.recentCardBadges}>
                      <StatusBadge variant={badgeVariant} />
                      {isViewed ? <StatusBadge variant="viewed" /> : null}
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
    gap: spacing.xl,
  },
  welcomeCard: {
    gap: spacing.lg,
  },
  welcomeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  welcomeTextCol: {
    flex: 1,
    gap: spacing.xs,
  },
  welcomeIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: {
    ...typography.h1,
  },
  tagline: {
    ...typography.caption,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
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
  statsGrid: {
    gap: spacing.sm,
  },
  statCardHighlight: {
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statHighlightValue: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.neutral.textInverse,
  },
  statHighlightLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.brand.primaryLight,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBadgeCard: {
    flex: 1,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: 2,
  },
  statBadgeValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  statBadgeLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  recentList: {
    gap: spacing.sm,
  },
  pressedCard: {
    opacity: 0.9,
  },
  recentCard: {
    gap: spacing.sm,
  },
  recentCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  recentCardLeft: {
    flex: 1,
    gap: 2,
  },
  recentCompany: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  recentTitle: {
    ...typography.bodyMedium,
  },
  recentDate: {
    ...typography.caption,
    fontSize: 12,
  },
  recentCardBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
