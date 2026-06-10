import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AdminScreen } from '../../../components/admin/AdminScreen';
import { adminApi } from '../../../services/api';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type Range = '24h' | '7d' | '30d';
type Status = 'all' | 'success' | 'failed' | 'pending';

interface WebhookStats {
  total?: number;
  processed?: number;
  failed?: number;
  pending?: number;
  by_provider?: Array<{ name: string; count: number }>;
}

interface KycWebhook {
  id: string;
  provider: string;
  event: string;
  document_type: string | null;
  status: 'success' | 'failed' | 'pending';
  reference: string | null;
  vendor_id: string | null;
  vendor_name: string | null;
  email: string | null;
  created_at: string;
}

const RANGE_OPTIONS: Array<{ value: Range; label: string }> = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
];

const STATUS_OPTIONS: Array<{ value: Status; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Failed' },
  { value: 'pending', label: 'Pending' },
];

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function KycWebhooksScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [range, setRange] = useState<Range>('7d');
  const [status, setStatus] = useState<Status>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [stats, setStats] = useState<WebhookStats>({});
  const [items, setItems] = useState<KycWebhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [statsRes, listRes] = await Promise.all([
        adminApi.getKycWebhookStats({ range, provider: 'all' }),
        adminApi.listKycWebhooks({
          range,
          provider: 'all',
          status,
          search: search || undefined,
          page: 1,
          limit: 30,
        }),
      ]);

      if (statsRes.success && statsRes.data) {
        setStats(statsRes.data as WebhookStats);
      }
      if (listRes.success && Array.isArray(listRes.data)) {
        setItems(listRes.data as KycWebhook[]);
      } else {
        setItems([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range, status, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const emptyMessage = useMemo(() => {
    if (loading) return 'Loading KYC events...';
    return 'No KYC webhook events found for this filter.';
  }, [loading]);

  return (
    <AdminScreen>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} />}
      >
        <Text style={styles.subtitle}>Dojah verification events and KYC processing history</Text>

        <View style={styles.filterRow}>
          {RANGE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.chip, range === opt.value && styles.chipActive]}
              onPress={() => setRange(opt.value)}
            >
              <Text style={[styles.chipText, range === opt.value && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.filterRow}>
          {STATUS_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.chip, status === opt.value && styles.chipActive]}
              onPress={() => setStatus(opt.value)}
            >
              <Text style={[styles.chipText, status === opt.value && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search beautician, email, reference..."
            placeholderTextColor={colors.textTertiary}
            value={searchInput}
            onChangeText={setSearchInput}
            returnKeyType="search"
            onSubmitEditing={() => setSearch(searchInput.trim())}
          />
          <TouchableOpacity onPress={() => setSearch(searchInput.trim())} style={styles.searchBtn}>
            <Text style={styles.searchBtnText}>Go</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsGrid}>
          <StatCard label="Total" value={stats.total ?? 0} />
          <StatCard label="Processed" value={stats.processed ?? 0} color="#047857" />
          <StatCard label="Failed" value={stats.failed ?? 0} color="#B91C1C" />
          <StatCard label="Pending" value={stats.pending ?? 0} color="#B45309" />
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.bookanizerOrange} />
            <Text style={styles.loadingText}>Loading KYC webhooks...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="information-circle-outline" size={24} color={colors.textSecondary} />
            <Text style={styles.emptyText}>{emptyMessage}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.eventText} numberOfLines={2}>
                    {item.event}
                  </Text>
                  <StatusPill status={item.status} />
                </View>
                <Text style={styles.metaText}>
                  {item.provider.toUpperCase()}
                  {item.document_type ? ` • ${item.document_type}` : ''} •{' '}
                  {formatDateTime(item.created_at)}
                </Text>
                <Text style={styles.valueText} numberOfLines={1}>
                  {item.vendor_name || 'Unknown beautician'}
                </Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  {item.email || 'No email'}
                </Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  Ref: {item.reference || '—'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </AdminScreen>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color?: string }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color && { color }]}>{value.toLocaleString()}</Text>
    </View>
  );
}

function StatusPill({ status }: { status: 'success' | 'failed' | 'pending' }) {
  const styles = useThemedStyles(createStyles);
  const tone =
    status === 'success'
      ? styles.success
      : status === 'failed'
        ? styles.failed
        : styles.pending;

  return (
    <View style={[styles.pill, tone]}>
      <Text style={styles.pillText}>{status}</Text>
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl },
    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: spacing.md,
    },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.divider,
    },
    chipActive: { backgroundColor: colors.bookanizerOrange, borderColor: colors.bookanizerOrange },
    chipText: { fontSize: 12, color: colors.textPrimary, fontWeight: '600' },
    chipTextActive: { color: colors.textInverse },
    searchWrap: {
      marginTop: 2,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      backgroundColor: colors.divider,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      gap: 8,
    },
    searchInput: { flex: 1, fontSize: fontSize.md, color: colors.textPrimary, paddingVertical: 8 },
    searchBtn: {
      backgroundColor: colors.bookanizerOrange,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.md,
    },
    searchBtnText: { color: colors.textInverse, fontWeight: '700', fontSize: 12 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
    statCard: {
      flexGrow: 1,
      minWidth: 140,
      backgroundColor: colors.divider,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 12,
    },
    statLabel: { fontSize: 12, color: colors.textSecondary },
    statValue: { fontSize: 22, color: colors.textPrimary, fontWeight: '700', marginTop: 2 },
    loadingWrap: { paddingVertical: 20, alignItems: 'center', gap: 8 },
    loadingText: { color: colors.textSecondary, fontSize: 13 },
    emptyWrap: { paddingVertical: 24, alignItems: 'center', gap: 8 },
    emptyText: { color: colors.textSecondary, fontSize: 13, textAlign: 'center' },
    list: { gap: 10 },
    card: {
      backgroundColor: colors.divider,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 12,
    },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
    eventText: { flex: 1, fontSize: 14, color: colors.textPrimary, fontWeight: '700' },
    metaText: { marginTop: 4, color: colors.textSecondary, fontSize: 12 },
    valueText: { marginTop: 6, fontSize: 15, fontWeight: '700', color: colors.textPrimary },
    pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
    pillText: { fontSize: 11, fontWeight: '700', color: '#fff', textTransform: 'capitalize' },
    success: { backgroundColor: '#059669' },
    failed: { backgroundColor: '#DC2626' },
    pending: { backgroundColor: '#D97706' },
  });
