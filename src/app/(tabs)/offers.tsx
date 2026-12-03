import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppCard,
  EmptyState,
  ErrorRetryCard,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useOffers } from '@/hooks/useOffers';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme/tokens';
import { JobOffer } from '@/types/database';

// Presents the searchable and paginated job offers catalog in the shared marketplace.
export default function OffersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [search, setSearch] = useState<string>('');
  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [page, setPage] = useState<number>(0);
  const pageSize = 15;

  const { data, isLoading, isError, error, refetch, isRefetching } = useOffers({
    search,
    filter,
    page,
    pageSize,
  });

  const offers = data?.data || [];
  const totalCount = data?.count || 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  // Navigates to the detailed view of a selected offer.
  const handleSelectOffer = (id: string) => {
    router.push(`/offers/${id}` as never);
  };

  // Renders an individual job offer card item with company monogram and creator attribution.
  const renderItem = ({ item }: { item: JobOffer }) => {
    const formattedDate = new Date(item.created_at).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const isMine = item.user_id === user?.id;
    const monogram = (item.company || 'E').trim().charAt(0).toUpperCase();

    return (
      <Pressable
        onPress={() => handleSelectOffer(item.id)}
        style={({ pressed }) => [pressed && styles.pressedCard]}
      >
        <AppCard style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.monogram}>
              <Text style={styles.monogramText}>{monogram}</Text>
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.companyName} numberOfLines={1}>
                {item.company}
              </Text>
              <Text style={styles.jobTitle} numberOfLines={2}>
                {item.title}
              </Text>
            </View>
            <Text style={styles.dateText}>{formattedDate}</Text>
          </View>

          <View style={styles.metaRow}>
            {item.location ? (
              <View style={styles.locationChip}>
                <Ionicons name="location-outline" size={13} color={colors.neutral.textSecondary} />
                <Text style={styles.locationText} numberOfLines={1}>
                  {item.location}
                </Text>
              </View>
            ) : null}

            <StatusBadge
              variant={isMine ? 'info' : 'neutral'}
              label={
                isMine
                  ? 'Publiée par vous'
                  : `Publiée par ${item.poster?.display_name || 'un recruteur'}`
              }
            />
          </View>

          {item.description ? (
            <Text style={styles.snippetText} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
        </AppCard>
      </Pressable>
    );
  };

  return (
    <ScreenContainer scrollable={false} edges={['left', 'right']} contentContainerStyle={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.segmentContainer}>
          <Pressable
            style={[styles.segmentButton, filter === 'all' && styles.segmentButtonActive]}
            onPress={() => {
              setFilter('all');
              setPage(0);
            }}
          >
            <Text style={[styles.segmentText, filter === 'all' && styles.segmentTextActive]}>
              Toutes les offres
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segmentButton, filter === 'mine' && styles.segmentButtonActive]}
            onPress={() => {
              setFilter('mine');
              setPage(0);
            }}
          >
            <Text style={[styles.segmentText, filter === 'mine' && styles.segmentTextActive]}>
              Mes offres
            </Text>
          </Pressable>
        </View>

        <FormInput
          placeholder="Rechercher par titre ou entreprise..."
          value={search}
          onChangeText={(text) => {
            setSearch(text);
            setPage(0);
          }}
          clearButtonMode="while-editing"
          rightAccessory={
            <Ionicons name="search-outline" size={18} color={colors.neutral.textMuted} />
          }
        />

        <Link href="/offers/new" asChild>
          <PrimaryButton title="+ Publier une offre" onPress={() => {}} />
        </Link>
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
            error instanceof Error ? error.message : 'Impossible de récupérer les offres.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      ) : offers.length === 0 ? (
        <EmptyState
          icon="briefcase-outline"
          title={
            filter === 'mine' ? 'Aucune offre publiée par vous' : 'Aucune offre enregistrée'
          }
          description={
            search.trim()
              ? 'Aucun résultat ne correspond à votre recherche.'
              : filter === 'mine'
              ? 'Vous n’avez pas encore publié d’offre d’emploi sur la plateforme.'
              : 'Commencez à explorer les opportunités ou publiez une première annonce.'
          }
          actionLabel="+ Publier une offre"
          onAction={() => router.push('/offers/new')}
        />
      ) : (
        <FlatList
          data={offers}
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
  topBar: {
    gap: spacing.sm,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: colors.neutral.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.xs,
    borderWidth: 1,
    borderColor: colors.neutral.border,
  },
  segmentButton: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN - 6,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  segmentButtonActive: {
    backgroundColor: colors.neutral.surface,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral.textSecondary,
  },
  segmentTextActive: {
    color: colors.brand.primary,
    fontWeight: '700',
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  monogram: {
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
    fontSize: 18,
    fontWeight: '800',
    color: colors.brand.primary,
  },
  cardHeaderText: {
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
  dateText: {
    fontSize: 12,
    color: colors.neutral.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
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
  snippetText: {
    ...typography.caption,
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
