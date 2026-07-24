import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../../services/api';
import { Subscription, SubscriptionStats } from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { SubscriptionsTable } from '../../../components/admin/SubscriptionsTable';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';

type SubscriptionSort = 'newest' | 'oldest' | 'expiring_soon';
type Segment = '' | 'active_trials' | 'expiring_soon' | 'expired' | 'paid';

const SEGMENT_LABEL: Record<Exclude<Segment, ''>, string> = {
  active_trials: 'Active trials',
  expiring_soon: 'Expiring ≤7 days',
  expired: 'Expired',
  paid: 'Paid subscribers',
};

const SORT_OPTIONS: { label: string; value: SubscriptionSort }[] = [
  { label: 'Newest first', value: 'newest' },
  { label: 'Oldest first', value: 'oldest' },
  { label: 'Expiring soon', value: 'expiring_soon' },
];

const formatExpiry = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

export default function SubscriptionsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  const canExtendTrial = isSuperAdmin || isSupportAdmin;

  const [stats, setStats] = useState<SubscriptionStats | null>(null);
  const [list, setList] = useState<Subscription[] | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SubscriptionSort>('newest');
  const [segment, setSegment] = useState<Segment>('');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, listRes] = await Promise.all([
        adminApi.getSubscriptionStats(),
        adminApi.getAllSubscriptions(segment ? { sort, segment } : { sort }),
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (listRes.success && listRes.data) setList(listRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sort, segment]);

  const selectSegment = (next: Exclude<Segment, ''>) => {
    setSearch('');
    setLoading(true);
    setSegment((current) => (current === next ? '' : next));
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const [extendingVendorId, setExtendingVendorId] = useState<string | null>(null);

  const handleExtendTrial = useCallback(
    (sub: Subscription) => {
      const expiry = formatExpiry(sub.trial_end);
      Alert.alert(
        'Extend trial',
        `Add 30 days to ${sub.vendor_name || 'this vendor'}'s trial?\n\n${
          expiry ? `Current expiry: ${expiry}.` : 'Trial has expired or never had one.'
        }`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add 30 days',
            onPress: async () => {
              setExtendingVendorId(sub.vendor_id);
              try {
                const res = await adminApi.extendVendorTrial(sub.vendor_id, 30);
                if (res.success) {
                  const newEnd = formatExpiry(res.data?.trial_end);
                  Alert.alert('Trial extended', newEnd ? `New expiry: ${newEnd}` : 'Trial updated.');
                  load();
                } else {
                  Alert.alert('Failed', res.message || 'Could not extend trial');
                }
              } catch (err: any) {
                Alert.alert('Failed', err?.response?.data?.message || err?.message || 'Network error');
              } finally {
                setExtendingVendorId(null);
              }
            },
          },
        ],
      );
    },
    [load],
  );

  const filteredList = useMemo(() => {
    if (!list) return null;
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) =>
      [s.vendor_name, s.vendor_email, s.plan_id].some((v) =>
        (v || '').toLowerCase().includes(q)
      )
    );
  }, [list, search]);

  // Typeahead suggestions: unique beauticians matching the query
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suggestions = useMemo(() => {
    if (!list) return [];
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    const seen = new Set<string>();
    const out: Subscription[] = [];
    for (const s of list) {
      const name = (s.vendor_name || '').toLowerCase();
      const email = (s.vendor_email || '').toLowerCase();
      if (!name.includes(q) && !email.includes(q)) continue;
      if (name === q) continue; // already an exact selection
      if (seen.has(s.vendor_id)) continue;
      seen.add(s.vendor_id);
      out.push(s);
      if (out.length >= 6) break;
    }
    return out;
  }, [list, search]);

  const sortLabel =
    SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Newest first';

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.bookanizerOrange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Beautician Subscriptions</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.statsList}>
          {(
            [
              { key: 'active_trials', label: 'Active trials', value: stats?.activeTrials ?? stats?.trialPlan ?? 0, color: colors.bookanizerOrange },
              { key: 'expiring_soon', label: '⚠ Expiring ≤7 days', value: stats?.expiringSoon ?? 0, color: '#D97706' },
              { key: 'expired', label: '🔴 Expired', value: stats?.expired ?? 0, color: '#DC2626' },
              { key: 'paid', label: 'Paid subscribers', value: stats?.paidSubs ?? ((stats?.basicPlan ?? 0) + (stats?.premiumPlan ?? 0)), color: '#059669' },
            ] as Array<{ key: Exclude<Segment, ''>; label: string; value: number; color: string }>
          ).map((card) => (
            <TouchableOpacity
              key={card.key}
              onPress={() => selectSegment(card.key)}
              activeOpacity={0.7}
              style={[styles.kpiCard, segment === card.key && { borderColor: card.color, borderWidth: 2 }]}
            >
              <Text style={styles.kpiLabel}>{card.label}</Text>
              <Text style={[styles.kpiValue, { color: card.color }]}>{card.value}</Text>
              {segment === card.key && <Text style={styles.kpiHint}>Tap again to show all</Text>}
            </TouchableOpacity>
          ))}
          <StatGridCard
            label="Total Revenue"
            value={`₦${Math.round((stats?.totalRevenue ?? 0) / 100).toLocaleString()}`}
            style={styles.fullWidthCard}
          />
        </View>

        {segment !== '' && (
          <View style={styles.viewingRow}>
            <Text style={styles.viewingText}>
              Viewing: <Text style={{ color: colors.bookanizerOrange, fontWeight: '700' }}>{SEGMENT_LABEL[segment]}</Text>
            </Text>
            <TouchableOpacity onPress={() => { setLoading(true); setSegment(''); }} hitSlop={8}>
              <Text style={styles.viewingClear}>Clear ✕</Text>
            </TouchableOpacity>
          </View>
        )}

        <View>
          <View style={styles.searchRow}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              placeholder="Search beautician by name or email"
              placeholderTextColor={colors.textTertiary}
              value={search}
              onChangeText={(v) => {
                setSearch(v);
                setSuggestionsOpen(true);
              }}
              onFocus={() => setSuggestionsOpen(true)}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={() => setSuggestionsOpen(false)}
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setSearch('');
                  setSuggestionsOpen(false);
                }}
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          {suggestionsOpen && suggestions.length > 0 && (
            <View style={styles.suggestionsBox}>
              {suggestions.map((s) => (
                <TouchableOpacity
                  key={s.vendor_id}
                  style={styles.suggestionItem}
                  onPress={() => {
                    setSearch(s.vendor_name || '');
                    setSuggestionsOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.suggestionAvatar}>
                    <Text style={styles.suggestionAvatarText}>
                      {(s.vendor_name || '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.suggestionName} numberOfLines={1}>
                      {s.vendor_name || '—'}
                    </Text>
                    <Text style={styles.suggestionEmail} numberOfLines={1}>
                      {s.vendor_email || ''}
                    </Text>
                  </View>
                  <Text style={styles.suggestionPlan}>{s.plan_id}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <TouchableOpacity
          style={styles.sortRow}
          onPress={() => setSortMenuOpen(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="options-outline" size={18} color={colors.textPrimary} />
          <Text style={styles.sortLabel}>
            Sort by: <Text style={styles.sortValue}>{sortLabel}</Text>
          </Text>
          <Ionicons
            name="chevron-down"
            size={18}
            color={colors.textPrimary}
            style={{ marginLeft: 'auto' }}
          />
        </TouchableOpacity>

        <View style={{ marginTop: spacing.md }}>
          <SubscriptionsTable
            data={filteredList}
            loading={loading}
            pageSize={5}
            onExtendTrial={canExtendTrial ? handleExtendTrial : undefined}
            extendingVendorId={extendingVendorId}
          />
        </View>
      </ScrollView>

      <Modal
        visible={sortMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setSortMenuOpen(false)}>
          <Pressable style={styles.menu} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.menuTitle}>Sort by</Text>
            {SORT_OPTIONS.map((opt) => {
              const active = opt.value === sort;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={styles.menuItem}
                  onPress={() => {
                    setSort(opt.value);
                    setSortMenuOpen(false);
                    setLoading(true);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.menuItemText,
                      active && { color: colors.bookanizerOrange, fontWeight: '700' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {active ? (
                    <Ionicons name="checkmark" size={18} color={colors.bookanizerOrange} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  statsList: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  kpiCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 80,
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '500',
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 26,
    fontWeight: '800',
  },
  kpiHint: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    marginTop: 2,
  },
  viewingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    marginBottom: spacing.md,
  },
  viewingText: { fontSize: fontSize.sm, color: colors.textSecondary },
  viewingClear: { fontSize: fontSize.sm, color: colors.danger, fontWeight: '600' },
  fullWidthCard: {
    flex: undefined,
    minHeight: 80,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    padding: 0,
  },
  suggestionsBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.xs,
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  suggestionAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.bookanizerOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionAvatarText: { color: '#fff', fontSize: fontSize.xs, fontWeight: '700' },
  suggestionName: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  suggestionEmail: { fontSize: fontSize.xs, color: colors.textSecondary },
  suggestionPlan: {
    fontSize: fontSize.xs,
    color: colors.bookanizerOrange,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginTop: spacing.sm,
  },
  sortLabel: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500', flex: 1 },
  sortValue: { color: colors.textPrimary, fontWeight: '600' },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  menuOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    width: '85%',
    maxWidth: 360,
  },
  menuTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  menuItemText: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
  },
});
