import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../services/api';
import {
  AdminNotification,
  NotificationStats,
  ScheduledNotification,
} from '../../types/global';
import { useAuth } from '../../contexts/AuthContext';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { NotificationsTable } from '../../components/admin/NotificationsTable';
import {
  SendNotificationModal,
  NotificationPrefill,
  NotificationSentAlert,
} from '../../components/admin/SendNotificationModal';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const PAGE_SIZE = 5;

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { isSuperAdmin } = useAuth();

  const [list, setList] = useState<AdminNotification[] | null>(null);
  const [stats, setStats] = useState<NotificationStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [composeVisible, setComposeVisible] = useState(false);
  const [prefill, setPrefill] = useState<NotificationPrefill | null>(null);
  const [successBanner, setSuccessBanner] = useState<NotificationSentAlert | null>(null);

  // Scheduled notifications
  const [scheduledList, setScheduledList] = useState<ScheduledNotification[]>([]);
  const [scheduledLoading, setScheduledLoading] = useState(false);
  const [showScheduled, setShowScheduled] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset page on search change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getNotificationHistory({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
      });

      if (res.success && res.data) {
        setList(res.data.notifications);
        setStats(res.data.stats);
        setTotal(res.data.pagination?.total ?? 0);
      } else {
        setError(res.message || 'Failed to load notifications');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  const loadScheduled = useCallback(async () => {
    setScheduledLoading(true);
    try {
      const res = await adminApi.listScheduledNotifications({ limit: 20 });
      if (res.success && res.data) {
        setScheduledList(res.data.notifications || []);
      }
    } catch {
      // ignore — show empty
    } finally {
      setScheduledLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSuperAdmin) loadScheduled();
  }, [isSuperAdmin, loadScheduled]);

  const handleCancelScheduled = (sched: ScheduledNotification) => {
    Alert.alert(
      'Cancel scheduled notification?',
      `"${sched.title}" will not fire.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel it',
          style: 'destructive',
          onPress: async () => {
            const res = await adminApi.cancelScheduledNotification(sched.id);
            if (res.success) {
              loadScheduled();
            } else {
              Alert.alert('Error', res.message || 'Failed to cancel');
            }
          },
        },
      ]
    );
  };

  const handleEditScheduled = (sched: ScheduledNotification) => {
    setPrefill({
      title: sched.title,
      body: sched.body,
      target: sched.target,
      platform:
        sched.platform === 'ios' || sched.platform === 'android' ? sched.platform : 'all',
      screen: sched.screen || undefined,
      vendor_id: sched.vendor_id || undefined,
      scheduled_id: sched.id,
      next_run_at: sched.next_run_at,
      repeat_cron: sched.repeat_cron,
      repeat_timezone: sched.repeat_timezone,
    });
    setComposeVisible(true);
  };

  const onRefresh = () => {
    setRefreshing(true);
    load();
    if (isSuperAdmin) loadScheduled();
  };

  const openCompose = () => {
    setPrefill(null);
    setComposeVisible(true);
  };

  useEffect(() => {
    if (!successBanner) return;
    const timer = setTimeout(() => setSuccessBanner(null), 6000);
    return () => clearTimeout(timer);
  }, [successBanner]);

  // Reuse a past notification — pre-fill the compose form from a history row.
  const onReuse = (n: AdminNotification) => {

    setPrefill({
      title: n.title,
      body: n.body || n.message,
      target: (n.target as string) || n.target_type,
      platform:
        n.platform === 'ios' || n.platform === 'android' ? n.platform : 'all',
      screen: n.screen as string | undefined,
      vendor_id: n.vendor_id ?? undefined,
      vendor_name: n.vendor_name ?? undefined,
    });
    setComposeVisible(true);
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
        <Text style={styles.title}>Push Notifications</Text>

        {successBanner && (
          <View style={styles.successBanner}>
            <View style={styles.successBannerIcon}>
              <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            </View>
            <View style={styles.successBannerCopy}>
              <Text style={styles.successBannerTitle}>{successBanner.title}</Text>
              <Text style={styles.successBannerMessage}>{successBanner.message}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setSuccessBanner(null)}
              hitSlop={8}
              accessibilityLabel="Dismiss success message"
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={{ gap: spacing.md }}>
          <StatGridCard
            label="Total Sent"
            value={stats?.totalSent ?? 0}
            style={styles.fullWidthCard}
          />
          <StatGridCard
            label="Sent Today"
            value={stats?.sentToday ?? 0}
            accent="yellow"
            style={styles.fullWidthCard}
          />
          <StatGridCard
            label="Total Active Tokens"
            value={stats?.totalTokens ?? 0}
            accent="green"
            style={styles.fullWidthCard}
          />
          <View style={styles.tokenBreakdown}>
            <View style={styles.tokenStat}>
              <View style={[styles.tokenDot, { backgroundColor: colors.textPrimary }]} />
              <Text style={styles.tokenLabel}>iOS</Text>
              <Text style={styles.tokenValue}>{stats?.iosTokens ?? 0}</Text>
            </View>
            <View style={styles.tokenStat}>
              <View style={[styles.tokenDot, { backgroundColor: colors.success }]} />
              <Text style={styles.tokenLabel}>Android</Text>
              <Text style={styles.tokenValue}>{stats?.androidTokens ?? 0}</Text>
            </View>
            <View style={styles.tokenStat}>
              <View style={[styles.tokenDot, { backgroundColor: colors.info }]} />
              <Text style={styles.tokenLabel}>Web</Text>
              <Text style={styles.tokenValue}>{stats?.webTokens ?? 0}</Text>
            </View>
          </View>
        </View>

        {/* Permission banner */}
        {!isSuperAdmin && (
          <View style={styles.permissionBanner}>
            <Ionicons name="information-circle" size={18} color={colors.bookanizerOrange} />
            <Text style={styles.permissionText}>
              Only super admins can send notifications. Contact a super admin if you need to
              send one.
            </Text>
          </View>
        )}

        {/* Send button (super admin only) */}
        {isSuperAdmin && (
          <TouchableOpacity style={styles.sendBtn} activeOpacity={0.8} onPress={openCompose}>
            <Ionicons name="send" size={16} color={colors.textInverse} />
            <Text style={styles.sendBtnText}>Send Notification</Text>
          </TouchableOpacity>
        )}

        {/* Scheduled notifications — super admin only, collapsed by default */}
        {isSuperAdmin && (
          <View style={styles.scheduledSection}>
            <TouchableOpacity
              style={styles.scheduledHeader}
              onPress={() => setShowScheduled((s) => !s)}
              activeOpacity={0.7}
            >
              <View style={styles.scheduledHeaderLeft}>
                <Ionicons name="time-outline" size={18} color={colors.textPrimary} />
                <Text style={styles.scheduledTitle}>Scheduled</Text>
                {scheduledList.length > 0 && (
                  <View style={styles.scheduledBadge}>
                    <Text style={styles.scheduledBadgeText}>{scheduledList.length}</Text>
                  </View>
                )}
              </View>
              <Ionicons
                name={showScheduled ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {showScheduled && (
              <View style={styles.scheduledBody}>
                {scheduledLoading ? (
                  <Text style={styles.scheduledEmpty}>Loading…</Text>
                ) : scheduledList.length === 0 ? (
                  <Text style={styles.scheduledEmpty}>
                    No scheduled notifications. Tap “Send Notification” and choose “Schedule for later”.
                  </Text>
                ) : (
                  scheduledList.map((s) => (
                    <View key={s.id} style={styles.scheduledRow}>
                      <View style={styles.scheduledRowMain}>
                        <View style={styles.scheduledRowHeader}>
                          <Text style={styles.scheduledRowTitle} numberOfLines={1}>
                            {s.title}
                          </Text>
                          <View
                            style={[
                              styles.statusPill,
                              s.status === 'active'
                                ? styles.statusActive
                                : s.status === 'pending'
                                  ? styles.statusPending
                                  : s.status === 'failed'
                                    ? styles.statusFailed
                                    : styles.statusOther,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                s.status === 'active'
                                  ? styles.statusActiveText
                                  : s.status === 'pending'
                                    ? styles.statusPendingText
                                    : s.status === 'failed'
                                      ? styles.statusFailedText
                                      : styles.statusOtherText,
                              ]}
                            >
                              {s.status}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.scheduledRowBody} numberOfLines={1}>
                          {s.body}
                        </Text>
                        <Text style={styles.scheduledRowMeta}>
                          {s.repeat_cron
                            ? `cron: ${s.repeat_cron} · next ${new Date(s.next_run_at).toLocaleString()}`
                            : `at ${new Date(s.next_run_at).toLocaleString()}`}
                        </Text>
                        {s.last_error ? (
                          <Text style={styles.scheduledRowError}>Last error: {s.last_error}</Text>
                        ) : null}
                      </View>
                      <View style={styles.scheduledActions}>
                        <TouchableOpacity
                          onPress={() => handleEditScheduled(s)}
                          style={styles.scheduledActionBtn}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.scheduledActionEdit}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleCancelScheduled(s)}
                          style={styles.scheduledActionBtn}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.scheduledActionCancel}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>
        )}

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search notifications by title"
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

        {/* History table */}
        <View style={styles.section}>
          <NotificationsTable
            data={list}
            loading={loading}
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPageChange={setPage}
            onReuse={isSuperAdmin ? onReuse : undefined}
          />
        </View>
      </ScrollView>

      {composeVisible && (
        <SendNotificationModal
          visible
          onClose={() => setComposeVisible(false)}
          onSent={(alert) => {
            setComposeVisible(false);
            setPage(1);
            load();
            loadScheduled();
            if (alert) setSuccessBanner(alert);
          }}
          initial={prefill}
        />
      )}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  successBannerIcon: {
    marginTop: 2,
  },
  successBannerCopy: {
    flex: 1,
    gap: 4,
  },
  successBannerTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  successBannerMessage: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  fullWidthCard: { flex: undefined, minHeight: 80 },
  tokenBreakdown: {
    flexDirection: 'row',
    gap: spacing.md,
    flexWrap: 'wrap',
    paddingHorizontal: spacing.xs,
  },
  tokenStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tokenDot: { width: 8, height: 8, borderRadius: 4 },
  tokenLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
  tokenValue: { fontSize: fontSize.xs, color: colors.textPrimary, fontWeight: '700' },
  section: { marginTop: spacing.sm },
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.brandLight,
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  permissionText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bookanizerOrange,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  sendBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.md,
    fontWeight: '700',
  },

  // Scheduled section
  scheduledSection: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  scheduledHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  scheduledHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scheduledTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scheduledBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: colors.bookanizerOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduledBadgeText: {
    color: colors.textInverse,
    fontSize: 11,
    fontWeight: '700',
  },
  scheduledBody: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  scheduledEmpty: {
    padding: spacing.lg,
    textAlign: 'center',
    fontSize: fontSize.sm,
    color: colors.textTertiary,
  },
  scheduledRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  scheduledRowMain: {
    flex: 1,
    gap: 2,
  },
  scheduledRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scheduledRowTitle: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scheduledRowBody: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  scheduledRowMeta: {
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 2,
  },
  scheduledRowError: {
    fontSize: 11,
    color: colors.danger,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: colors.successBg,
  },
  statusPending: {
    backgroundColor: colors.infoBg,
  },
  statusFailed: {
    backgroundColor: colors.dangerBg,
  },
  statusOther: {
    backgroundColor: colors.divider,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statusActiveText: { color: colors.success },
  statusPendingText: { color: colors.info },
  statusFailedText: { color: colors.danger },
  statusOtherText: { color: colors.textSecondary },
  scheduledActions: {
    gap: 6,
  },
  scheduledActionBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  scheduledActionEdit: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.bookanizerOrange,
  },
  scheduledActionCancel: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.danger,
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
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
});
