import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppCard,
  EmptyState,
  ErrorRetryCard,
  ScreenContainer,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
  StatusBadgeVariant,
} from '@/components/ui';
import { useApplications } from '@/hooks/useApplications';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';
import { Application, ApplicationStatus } from '@/types/database';

interface FilterOption {
  label: string;
  value: string;
}

const STATUS_FILTERS: FilterOption[] = [
  { label: 'Toutes', value: 'All' },
  { label: 'Enregistrée', value: 'Saved' },
  { label: 'Postulé', value: 'Applied' },
  { label: 'Entretien', value: 'Interview' },
  { label: 'Offre', value: 'Offer' },
  { label: 'Refusée', value: 'Rejected' },
];

const STATUS_BADGE_MAP: Record<ApplicationStatus, StatusBadgeVariant> = {
  Saved: 'saved',
  Applied: 'applied',
  Interview: 'interview',
  Offer: 'offer',
  Rejected: 'rejected',
};

// Presents candidate applications with status filters, progression cards, and consultation badges.
export default function ApplicationsScreen() {
  const router = useRouter();
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [page, setPage] = useState<number>(0);
  const pageSize = 15;

  const { data, isLoading, isError, error, refetch, isRefetching } = useApplications({
    status: selectedStatus,
    page,
    pageSize,
  });

  const applications = data?.data || [];
  const totalCount = data?.count || 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  // Navigates to the detailed view of a selected application.
  const handleSelectApplication = (id: string) => {
    router.push(`/applications/${id}` as never);
  };

  // Renders an individual application card with recruiter consultation status.
  const renderItem = ({ item }: { item: Application }) => {
    const badgeVariant = STATUS_BADGE_MAP[item.status] || 'applied';
    const formattedDate = new Date(item.applied_at).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const isViewed = Boolean(item.viewed_by_recruiter_at);
    const viewedDate = item.viewed_by_recruiter_at
      ? new Date(item.viewed_by_recruiter_at).toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'short',
        })
      : null;

    return (
      <Pressable
        onPress={() => handleSelectApplication(item.id)}
        style={({ pressed }) => [pressed && styles.pressedCard]}
      >
        <AppCard style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={styles.cardTitleCol}>
              <Text style={styles.companyName} numberOfLines={1}>
                {item.offer?.company || 'Entreprise'}
              </Text>
              <Text style={styles.jobTitle} numberOfLines={2}>
                {item.offer?.title || 'Poste sans titre'}
              </Text>
            </View>
            <StatusBadge variant={badgeVariant} />
          </View>

          <View style={styles.badgeRow}>
            {isViewed ? (
              <StatusBadge
                variant="viewed"
                label={`Vue par le recruteur${viewedDate ? ` (${viewedDate})` : ''}`}
              />
            ) : (
              <StatusBadge variant="unviewed" label="Non consultée" />
            )}

            {item.offer?.location ? (
              <View style={styles.locationChip}>
                <Ionicons name="location-outline" size={12} color={colors.neutral.textSecondary} />
                <Text style={styles.locationText} numberOfLines={1}>
                  {item.offer.location}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.cardFooter}>
            <Text style={styles.dateText}>Postulé le {formattedDate}</Text>
            <Text style={styles.chevronText}>Détails →</Text>
          </View>
        </AppCard>
      </Pressable>
    );
  };

  return (
    <ScreenContainer scrollable={false} edges={['left', 'right']} contentContainerStyle={styles.container}>
      <View style={styles.filterSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {STATUS_FILTERS.map((filter) => {
            const isSelected = selectedStatus === filter.value;
            return (
              <Pressable
                key={filter.value}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => {
                  setSelectedStatus(filter.value);
                  setPage(0);
                }}
              >
                <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.skeletonList}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : isError ? (
        <ErrorRetryCard
          title="Erreur de chargement"
          message={
            error instanceof Error
              ? error.message
              : 'Impossible de récupérer les candidatures.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      ) : applications.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="Aucune candidature"
          description={
            selectedStatus === 'All'
              ? 'Vous n’avez pas encore postulé à une offre d’emploi.'
              : 'Aucune candidature ne correspond au statut sélectionné.'
          }
          actionLabel="Explorer les offres"
          onAction={() => router.push('/(tabs)/offers')}
        />
      ) : (
        <FlatList
          data={applications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.brand.primary}
              colors={[colors.brand.primary]}
            />
          }
          ListFooterComponent={
            totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <SecondaryButton
                  title="Précédent"
                  disabled={page === 0}
                  onPress={() => setPage((p) => Math.max(0, p - 1))}
                  style={styles.pageBtn}
                />
                <Text style={styles.pageIndicator}>
                  Page {page + 1} / {totalPages}
                </Text>
                <SecondaryButton
                  title="Suivant"
                  disabled={page + 1 >= totalPages}
                  onPress={() => setPage((p) => p + 1)}
                  style={styles.pageBtn}
                />
              </View>
            ) : undefined
          }
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  filterSection: {
    marginHorizontal: -spacing.lg,
  },
  filterScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: TOUCH_TARGET_MIN - 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.neutral.surface,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral.textSecondary,
  },
  filterChipTextActive: {
    color: colors.neutral.textInverse,
  },
  skeletonList: {
    gap: spacing.md,
  },
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  pressedCard: {
    opacity: 0.9,
  },
  card: {
    gap: spacing.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  cardTitleCol: {
    flex: 1,
    gap: 2,
  },
  companyName: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  jobTitle: {
    ...typography.h3,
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
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.neutral.surfaceMuted,
    paddingTop: spacing.sm,
  },
  dateText: {
    ...typography.caption,
    fontSize: 12,
  },
  chevronText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  pageBtn: {
    minWidth: 100,
  },
  pageIndicator: {
    ...typography.caption,
    fontWeight: '600',
  },
});
