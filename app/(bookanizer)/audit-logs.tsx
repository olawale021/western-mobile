import React, { useCallback, useEffect, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { adminApi } from '../../services/api';
import { AuditLogEntry, AuditLogStats } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const ACTOR_TYPES = ['all', 'client', 'vendor', 'team_member', 'guest'] as const;

const ACTOR_LABELS: Record<string, string> = {
  all: 'All',
  client: 'Clients',
  vendor: 'Beauticians',
  team_member: 'Team',
  guest: 'Guests',
};

const actorTone = (colors: AppColors): Record<string, { bg: string; color: string }> => ({
  client: { bg: colors.infoBg, color: colors.info },
  vendor: { bg: colors.brandLight, color: colors.bookanizerOrange },
  team_member: { bg: colors.successBg, color: colors.success },
  guest: { bg: colors.background, color: colors.textSecondary },
});

function formatEventType(eventType: string): string {
  if (eventType === 'api_mutation') return 'API Action';
  return eventType
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bVendor\b/g, 'Beautician'); // stored as vendor_*, shown as Beautician
}

function formatEntityType(entityType: string): string {
  return (entityType === 'vendor' ? 'beautician' : entityType).replace(/_/g, ' ');
}

function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function actorName(log: AuditLogEntry): string {
  if (typeof log.details?.actor_name === 'string' && log.details.actor_name.trim()) {
    return log.details.actor_name;
  }
  return log.actor_type === 'guest' ? 'Guest' : 'Unknown';
}

function actorEmail(log: AuditLogEntry): string | null {
  const email = log.details?.actor_email || log.details?.email;
  return typeof email === 'string' && email.trim() ? email : null;
}

const PAGE_LIMIT = 25;

export default function AuditLogsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [stats, setStats] = useState<AuditLogStats>({
    total: 0,
    client: 0,
    vendor: 0,
    team_member: 0,
    guest: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [actorType, setActorType] = useState<string>('all');
  const [status, setStatus] = useState<'all' | 'success' | 'failed'>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const loadStats = useCallback(async () => {
    try {
      const res = await adminApi.getAuditLogStats();
      if (res.success && res.data) setStats(res.data);
    } catch {
      // stats are non-critical
    }
  }, []);

  const loadLogs = useCallback(
    async (targetPage: number, append: boolean) => {
      setError(null);
      try {
        const res = await adminApi.getAuditLogs({
          page: targetPage,
          limit: PAGE_LIMIT,
          actor_type: actorType !== 'all' ? actorType : undefined,
          status: status !== 'all' ? status : undefined,
          search: debouncedSearch || undefined,
        });

        if (res.success && res.data) {
          setTotal(res.data.total);
          setLogs((prev) => (append ? [...prev, ...res.data!.logs] : res.data!.logs));
        }
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || 'Network error');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [actorType, status, debouncedSearch]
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
        <Text style={styles.title}>Audit Logs</Text>
        <Text style={styles.subtitle}>
          Every action performed by clients and beauticians — who, what, and when
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.gridRow}>
          <StatGridCard label="Total Actions" value={stats.total} />
          <StatGridCard label="Clients" value={stats.client} />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard label="Beauticians" value={stats.vendor} accent="yellow" />
          <StatGridCard label="Team" value={stats.team_member} accent="green" />
        </View>

        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by name, email, or action..."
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {ACTOR_TYPES.map((type) => {
            const active = actorType === type;
            return (
              <TouchableOpacity
                key={type}
                onPress={() => setActorType(type)}
                style={[styles.chip, active && styles.chipActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {ACTOR_LABELS[type]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(['all', 'success', 'failed'] as const).map((s) => {
            const active = status === s;
            return (
              <TouchableOpacity
                key={s}
                onPress={() => setStatus(s)}
                style={[styles.chip, active && styles.chipActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {s === 'all' ? 'All statuses' : s.charAt(0).toUpperCase() + s.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.card}>
          {loading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : logs.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No actions found</Text>
            </View>
          ) : (
            logs.map((log, i) => {
              const tone = actorTone(colors)[log.actor_type || ''] || actorTone(colors).guest;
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
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor:
                              log.details?.status === 'failed' ? colors.danger : colors.success,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {actorName(log)}
                      {actorEmail(log) ? ` · ${actorEmail(log)}` : ''}
                    </Text>
                    {log.details?.status === 'failed' && log.details?.reason ? (
                      <Text style={styles.rowReason} numberOfLines={1}>
                        {log.details.reason}
                      </Text>
                    ) : null}
                    <Text style={styles.rowTime}>{formatDateTime(log.created_at)}</Text>
                  </View>
                  <View style={[styles.catPill, { backgroundColor: tone.bg }]}>
                    <Text style={[styles.catPillText, { color: tone.color }]}>
                      {ACTOR_LABELS[log.actor_type || 'guest'] || log.actor_type}
                    </Text>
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
                  <DetailField label="Date & Time" value={formatDateTime(selected.created_at)} />
                  <DetailField
                    label="Status"
                    value={
                      selected.details?.status === 'failed'
                        ? `Failed${selected.details?.status_code ? ` (${selected.details.status_code})` : ''}`
                        : 'Success'
                    }
                  />
                  {selected.details?.status === 'failed' && selected.details?.reason ? (
                    <DetailField label="Reason" value={selected.details.reason} />
                  ) : null}
                  <DetailField label="Actor" value={actorName(selected)} />
                  {actorEmail(selected) ? (
                    <DetailField label="Actor Email" value={actorEmail(selected)!} />
                  ) : null}
                  <DetailField
                    label="Actor Type"
                    value={ACTOR_LABELS[selected.actor_type || ''] || selected.actor_type || '—'}
                  />
                  <DetailField label="IP Address" value={selected.ip_address || '—'} />
                  <DetailField
                    label="Target"
                    value={
                      selected.entity_type
                        ? `${formatEntityType(selected.entity_type)}${selected.entity_id ? ` · ${selected.entity_id}` : ''}`
                        : '—'
                    }
                  />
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
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  rowSub: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  rowReason: { fontSize: fontSize.xs, color: colors.danger, marginTop: 2 },
  rowTime: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 2 },
  catPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  catPillText: { fontSize: fontSize.xs, fontWeight: '600' },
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
