import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { Pagination } from '../../../components/admin/Pagination';
import { OrgAvatar, OrgButton, Pill } from '../../../components/admin/organizations/OrgUi';
import { CreateOrganizationModal } from '../../../components/admin/organizations/OrgModals';
import { SkeletonBlock } from '../../../components/shared/Skeleton';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { orgAdminApi } from '../../../services/orgAdmin';
import { AdminBranchRequest, OrgSummary, fmtDay } from '../../../types/organizations';

/**
 * Businesses with several branches. Each branch is a beautician account managed
 * by the organization. Mirrors the admin web page /admin/organizations.
 */

const PAGE = 20;
type StatusFilter = 'all' | 'active' | 'suspended';

const openOrg = (id: string, tab?: string) =>
  router.push({ pathname: '/(bookanizer)/organizations/[id]', params: tab ? { id, tab } : { id } });

export default function OrganizationsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin } = useAuth();

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<OrgSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<AdminBranchRequest[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const [r, rq] = await Promise.all([
      orgAdminApi.list({ search: debounced, status, page, limit: PAGE }),
      orgAdminApi.pendingRequests(),
    ]);
    if (r.success && r.data) {
      setRows(r.data.organizations);
      setTotal(r.data.pagination.total);
      setError(null);
    } else {
      setError(r.message || 'Could not load organizations');
    }
    if (rq.success && rq.data) setPending(rq.data);
    setLoading(false);
    setRefreshing(false);
  }, [debounced, status, page]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.bookanizerOrange} />
        }
      >
        <Text style={styles.title}>Organizations</Text>
        <Text style={styles.subtitle}>Businesses with several branches. Each branch is a beautician account managed by the organization.</Text>
        {isSuperAdmin && <OrgButton kind="primary" label="+ Create organization" onPress={() => setCreating(true)} />}

        {pending.length > 0 && (
          <View style={styles.pendingBox}>
            <Text style={styles.pendingTitle}>
              {pending.length} branch {pending.length === 1 ? 'request' : 'requests'} waiting for setup
            </Text>
            {pending.slice(0, 5).map((q) => (
              <TouchableOpacity key={q.request_id} onPress={() => openOrg(q.organization_id, 'requests')}>
                <Text style={styles.pendingRow}>
                  <Text style={{ fontWeight: '700' }}>{q.organization_name}</Text> · {q.branch_name}
                  {q.city ? ` (${q.city})` : ''} <Text style={styles.pendingDate}>· {fmtDay(q.created_at)}</Text>
                </Text>
              </TouchableOpacity>
            ))}
            {pending.length > 5 && <Text style={styles.pendingDate}>and {pending.length - 5} more</Text>}
          </View>
        )}

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={(t) => { setSearch(t); setPage(1); }}
            placeholder="Search by organization name"
            placeholderTextColor={colors.textTertiary}
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>
        <View style={styles.chips}>
          {(['all', 'active', 'suspended'] as StatusFilter[]).map((s) => (
            <TouchableOpacity key={s} onPress={() => { setStatus(s); setPage(1); }} style={[styles.chip, status === s && styles.chipOn]}>
              <Text style={[styles.chipText, status === s && styles.chipTextOn]}>{s === 'all' ? 'All' : s === 'active' ? 'Active' : 'Suspended'}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          [0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.card}>
              <View style={styles.cardTop}>
                <SkeletonBlock width={40} height={40} borderRadius={radius.pill} />
                <View style={{ flex: 1, gap: 6 }}>
                  <SkeletonBlock width="55%" height={16} />
                  <SkeletonBlock width="35%" height={11} />
                </View>
                <SkeletonBlock width={56} height={18} borderRadius={radius.pill} />
              </View>
              <SkeletonBlock width="70%" height={12} />
              <SkeletonBlock width="50%" height={12} />
            </View>
          ))
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <OrgButton small label="Try again" onPress={() => { setLoading(true); load(); }} />
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="business-outline" size={28} color={colors.textTertiary} />
            <Text style={styles.emptyText}>{debounced || status !== 'all' ? 'No organizations match your filters.' : 'No organizations yet.'}</Text>
          </View>
        ) : (
          rows.map((o) => (
            <TouchableOpacity key={o.organization_id} style={styles.card} activeOpacity={0.8} onPress={() => openOrg(o.organization_id)}>
              <View style={styles.cardTop}>
                <OrgAvatar name={o.name} logo={o.logo_url} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{o.name}</Text>
                  <Text style={styles.meta} numberOfLines={1}>{o.category || '—'} · /book/{o.slug}</Text>
                </View>
                <Pill tone={o.status === 'active' ? 'green' : 'red'} label={o.status === 'active' ? 'Active' : 'Suspended'} />
              </View>
              <Text style={styles.meta} numberOfLines={1}>
                {[o.email, o.phone_number].filter(Boolean).join(' · ') || 'No contact details'}
              </Text>
              <View style={styles.statsRow}>
                <Text style={styles.stat}><Text style={styles.statNum}>{o.branch_count}</Text> branches</Text>
                <Text style={styles.stat}><Text style={styles.statNum}>{o.member_count}</Text> logins</Text>
                <Text style={styles.stat} numberOfLines={1}>{[o.city, o.state].filter(Boolean).join(', ') || '—'}</Text>
                <Text style={[styles.stat, { marginLeft: 'auto' }]}>{fmtDay(o.created_at)}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        {!loading && !error && total > PAGE && (
          <Pagination page={page} pageSize={PAGE} total={total} onPageChange={setPage} />
        )}
      </ScrollView>

      <CreateOrganizationModal visible={creating} onClose={() => setCreating(false)} onCreated={(id) => openOrg(id)} />
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
    title: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary },
    subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
    pendingBox: { backgroundColor: colors.warningBg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, padding: spacing.md, gap: spacing.xs },
    pendingTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
    pendingRow: { fontSize: fontSize.sm, color: colors.textPrimary, paddingVertical: 2 },
    pendingDate: { fontSize: fontSize.xs, color: colors.textSecondary },
    searchBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md },
    searchInput: { flex: 1, paddingVertical: spacing.md, fontSize: fontSize.md, color: colors.textPrimary },
    chips: { flexDirection: 'row', gap: spacing.sm },
    chip: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    chipOn: { backgroundColor: colors.bookanizerOrange, borderColor: colors.bookanizerOrange },
    chipText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
    chipTextOn: { color: colors.textInverse, fontWeight: '700' },
    card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
    meta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
    statsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    stat: { fontSize: fontSize.xs, color: colors.textSecondary },
    statNum: { fontWeight: '700', color: colors.textPrimary },
    errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, alignItems: 'flex-start' },
    errorText: { color: colors.danger, fontSize: fontSize.sm },
    empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
    emptyText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center' },
  });
