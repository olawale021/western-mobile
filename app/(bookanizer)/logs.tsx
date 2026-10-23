import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { adminApi } from '../../services/api';
import { LogEntry, LogStats } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const CATEGORIES = [
  'all',
  'auth',
  'booking',
  'payment',
  'rewards',
  'kyc',
  'webhook',
  'admin',
  'system',
] as const;

const categoryTone = (colors: AppColors): Record<string, { bg: string; color: string }> => ({
  auth: { bg: colors.infoBg, color: colors.info },
  booking: { bg: colors.infoBg, color: colors.info },
  payment: { bg: colors.successBg, color: colors.success },
  rewards: { bg: colors.brandLight, color: colors.bookanizerOrange },
  kyc: { bg: colors.warningBg, color: colors.warning },
  webhook: { bg: colors.infoBg, color: colors.info },
  admin: { bg: colors.brandLight, color: colors.bookanizerOrange },
  system: { bg: colors.dangerBg, color: colors.danger },
});

function getCategory(eventType: string): string {
  if (
    eventType.startsWith('client_') ||
    eventType.startsWith('vendor_login') ||
    eventType.startsWith('vendor_signup') ||
    eventType.startsWith('vendor_otp') ||
    eventType.includes('signin') ||
    eventType.startsWith('password_reset') ||
    eventType === 'otp_sent' ||
    eventType === 'rate_limit_exceeded' ||
    eventType.startsWith('signup_')
  )
    return 'auth';
  if (
    eventType.startsWith('points_') ||
    eventType === 'admin_rewards_settings_updated' ||
    eventType === 'admin_points_backfill'
  )
    return 'rewards';
  if (eventType.startsWith('booking_')) return 'booking';
  if (
    eventType.startsWith('payment_') ||
    eventType.startsWith('transfer_') ||
    eventType.startsWith('refund_')
  )
    return 'payment';
  if (eventType.startsWith('kyc_')) return 'kyc';
  if (eventType.includes('webhook')) return 'webhook';
  if (
    eventType.startsWith('admin_') ||
    eventType.startsWith('vendor_verified') ||
    eventType.startsWith('vendor_status')
  )
    return 'admin';
  return 'system';
}

function formatEventType(eventType: string): string {
  return eventType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTime(dateString: string): string {
  return new Date(dateString).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function pickString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  return null;
}

function isBookingRelatedLog(log: LogEntry): boolean {
  return (
    log.entity_type === 'booking' ||
    log.entity_type === 'payment' ||
    log.event_type.startsWith('booking_') ||
    log.event_type.startsWith('refund_') ||
    log.event_type.startsWith('payment_')
  );
}

function getClientEmail(log: LogEntry): string | null {
  const d = log.details;
  if (!d) return null;
  const direct = pickString(d.client_email) || pickString(d.customer_email);
  if (direct) return direct;
  if (log.entity_type === 'client') return pickString(d.email);
  if (isBookingRelatedLog(log)) return pickString(d.email);
  return null;
}

function getVendorEmail(log: LogEntry): string | null {
  const d = log.details;
  if (!d) return null;
  const direct = pickString(d.vendor_email);
  if (direct) return direct;
  if (log.entity_type === 'vendor') return pickString(d.email);
  return null;
}

function getLogEmail(log: LogEntry): string | null {
  const d = log.details;
  if (!d) return null;
  return (
    getClientEmail(log) ||
    getVendorEmail(log) ||
    pickString(d.email) ||
    pickString(d.target_email) ||
    pickString(d.recipient_email)
  );
}

function getEmailFieldLabel(entityType: string | null): string {
  if (entityType === 'client') return 'Client Email';
  if (entityType === 'vendor') return 'Vendor Email';
  if (entityType === 'admin') return 'Admin Email';
  return 'Email';
}

function getLogSummary(log: LogEntry): string {
  const clientEmail = getClientEmail(log);
  const vendorEmail = getVendorEmail(log);
  if (clientEmail && vendorEmail) return `${clientEmail} · ${vendorEmail}`;
  if (clientEmail) return clientEmail;
  if (vendorEmail) return vendorEmail;
  if (typeof log.details?.description === 'string' && log.details.description.trim()) {
    return log.details.description;
  }
  return '—';
}

const PAGE_LIMIT = 25;

type LoginLogStatus = 'all' | 'success' | 'failed' | 'rate_limited' | 'password_reset' | 'otp';

function mapLoginLogToEntry(log: Record<string, any>): LogEntry {
  return {
    log_id: log.log_id,
    event_type: log.event_type,
    entity_id: null,
    entity_type: null,
    created_at: log.created_at,
    details: {
      email: log.email,
      ip: log.ip,
      status: log.status,
      reason: log.reason,
      description: log.reason,
      ...(log.device ? { device: log.device } : {}),
      ...(log.flags?.length ? { flags: log.flags } : {}),
    },
  };
}

export default function LogsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const params = useLocalSearchParams<{
    status?: string;
    search?: string;
    category?: string;
    title?: string;
  }>();

  const initialLoginStatus = useMemo(() => {
    const value = params.status;
    if (
      value === 'success' ||
      value === 'failed' ||
      value === 'rate_limited' ||
      value === 'password_reset' ||
      value === 'otp' ||
      value === 'all'
    ) {
      return value as LoginLogStatus;
    }
    return null;
  }, [params.status]);

  const screenTitle =
    typeof params.title === 'string' && params.title.trim()
      ? params.title.trim()
      : 'Activity Logs';

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<LogStats>({
    total: 0,
    auth: 0,
    booking: 0,
    payment: 0,
    kyc: 0,
    webhook: 0,
    admin: 0,
    system: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState<string>(
    typeof params.category === 'string' && params.category ? params.category : 'all'
  );
  const [search, setSearch] = useState(
    typeof params.search === 'string' ? params.search : ''
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    typeof params.search === 'string' ? params.search.trim() : ''
  );
  const [loginStatus] = useState<LoginLogStatus | null>(initialLoginStatus);
  const [selected, setSelected] = useState<LogEntry | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (typeof params.search === 'string') {
      setSearch(params.search);
      setDebouncedSearch(params.search.trim());
    }
    if (typeof params.category === 'string' && params.category) {
      setCategory(params.category);
    }
  }, [params.search, params.category]);

  const loadStats = useCallback(async () => {
    try {
      const res = await adminApi.getLogStats();
      if (res.success && res.data) setStats(res.data);
    } catch {
      // stats are non-critical
    }
  }, []);

  const loadLogs = useCallback(
    async (targetPage: number, append: boolean) => {
      setError(null);
      try {
        const res = loginStatus
          ? await adminApi.getLoginLogs({
              page: targetPage,
              limit: PAGE_LIMIT,
              status: loginStatus,
              search: debouncedSearch || undefined,
            })
          : await adminApi.getLogs({
              page: targetPage,
              limit: PAGE_LIMIT,
              category: category !== 'all' ? category : undefined,
              search: debouncedSearch || undefined,
            });

        if (res.success && res.data) {
          setTotal(res.data.total);
          const rows = loginStatus
            ? res.data.logs.map((log) => mapLoginLogToEntry(log as Record<string, any>))
            : res.data.logs;
          setLogs((prev) => (append ? [...prev, ...rows] : rows));
        }
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || 'Network error');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [category, debouncedSearch, loginStatus]
  );

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    setLoading(true);
    setPage(1);
    loadLogs(1, false);
  }, [loadLogs]);

  const onRefresh = () => {
    setRefreshing(true);
    setPage(1);
    loadStats();
    loadLogs(1, false);
  };

  const loadMore = () => {
    if (loadingMore || logs.length >= total) return;
    setLoadingMore(true);
    const next = page + 1;
    setPage(next);
    loadLogs(next, true);
  };

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.bookanizerOrange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{screenTitle}</Text>
        <Text style={styles.subtitle}>
          {loginStatus
            ? 'Security and authentication events'
            : 'Monitor all system events and user activity'}
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {!loginStatus && (
          <>
            <View style={styles.gridRow}>
              <StatGridCard label="Total Events" value={stats.total} />
              <StatGridCard label="Auth" value={stats.auth} />
            </View>
            <View style={styles.gridRow}>
              <StatGridCard label="Booking" value={stats.booking} accent="green" />
              <StatGridCard label="Payment" value={stats.payment} accent="yellow" />
            </View>
          </>
        )}

        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search events..."
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        {!loginStatus && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.chip, active && styles.chipActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.card}>
          {loading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : logs.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No events found</Text>
            </View>
          ) : (
            logs.map((log, i) => {
              const cat = getCategory(log.event_type);
              const tone = categoryTone(colors)[cat] || categoryTone(colors).system;
              // A submission's "success" only means it was received — the real
              // outcome arrives in a later event. Amber for submissions, blue
              // for raw webhook arrivals, so green always means a real success.
              const failed = log.details?.status === 'failed';
              const dotColor = failed
                ? colors.danger
                : log.event_type.endsWith('_submission')
                  ? colors.warning
                  : log.event_type.endsWith('_received')
                    ? colors.info
                    : colors.success;
              return (
                <TouchableOpacity
                  key={log.log_id}
                  style={[styles.row, i < logs.length - 1 && styles.rowBorder]}
                  onPress={() => setSelected(log)}
                  activeOpacity={0.7}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowTop}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {formatEventType(log.event_type)}
                      </Text>
                      <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
                    </View>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {getLogSummary(log)}
                    </Text>
                    <Text style={styles.rowTime}>{formatTime(log.created_at)}</Text>
                  </View>
                  <View style={[styles.catPill, { backgroundColor: tone.bg }]}>
                    <Text style={[styles.catPillText, { color: tone.color }]}>{cat}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {!loading && logs.length < total && (
          <TouchableOpacity
            style={styles.loadMoreBtn}
            onPress={loadMore}
            disabled={loadingMore}
            activeOpacity={0.8}
          >
            {loadingMore ? (
              <ActivityIndicator color={colors.bookanizerOrange} size="small" />
            ) : (
              <Text style={styles.loadMoreText}>
                Load more ({logs.length} of {total})
              </Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>

      <Modal
        visible={!!selected}
        transparent
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelected(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {selected && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{formatEventType(selected.event_type)}</Text>
                  <TouchableOpacity onPress={() => setSelected(null)} hitSlop={8}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 420 }}>
                  <DetailField label="Event" value={selected.event_type} />
                  <DetailField label="When" value={formatTime(selected.created_at)} />
                  {getClientEmail(selected) ? (
                    <DetailField label="Client Email" value={getClientEmail(selected)!} />
                  ) : null}
                  {getVendorEmail(selected) ? (
                    <DetailField label="Vendor Email" value={getVendorEmail(selected)!} />
                  ) : null}
                  {!getClientEmail(selected) &&
                  !getVendorEmail(selected) &&
                  getLogEmail(selected) ? (
                    <DetailField
                      label={getEmailFieldLabel(selected.entity_type)}
                      value={getLogEmail(selected)!}
                    />
                  ) : null}
                  <DetailField label="Entity Type" value={selected.entity_type || '—'} />
                  <DetailField label="Entity ID" value={selected.entity_id || '—'} />
                  <Text style={styles.detailFieldLabel}>Details</Text>
                  <View style={styles.jsonBox}>
                    <Text style={styles.jsonText}>
                      {selected.details
                        ? JSON.stringify(selected.details, null, 2)
                        : 'No details'}
                    </Text>
                  </View>
                </ScrollView>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const DetailField: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.detailField}>
      <Text style={styles.detailFieldLabel}>{label}</Text>
      <Text style={styles.detailFieldValue}>{value}</Text>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: -spacing.sm,
  },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: fontSize.md, color: colors.textPrimary, padding: 0 },
  chipRow: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.bookanizerOrange, borderColor: colors.bookanizerOrange },
  chipText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500' },
  chipTextActive: { color: colors.textInverse, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowName: { fontSize: fontSize.md, fontWeight: '600', color: colors.textPrimary, flexShrink: 1 },
  rowSub: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  rowTime: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  catPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  catPillText: { fontSize: fontSize.xs, fontWeight: '600', textTransform: 'capitalize' },
  emptyBox: { padding: spacing.xxl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  loadMoreBtn: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
  },
  loadMoreText: { color: colors.bookanizerOrange, fontSize: fontSize.sm, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  detailField: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  detailFieldLabel: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    marginTop: spacing.sm,
  },
  detailFieldValue: { fontSize: fontSize.sm, color: colors.textPrimary, marginTop: 2 },
  jsonBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  jsonText: { fontSize: fontSize.xs, color: colors.textSecondary, fontFamily: 'Courier' },
});
