import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { adminApi } from '../../services/api';
import { AdminInboxItem } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function iconForType(type: string): string {
  if (type.includes('chat') || type.includes('escalat')) return '💬';
  if (type.includes('kyc')) return '📋';
  if (type.includes('refund')) return '↩️';
  if (type.includes('withdrawal') || type.includes('payout')) return '💸';
  if (type.includes('booking')) return '📅';
  if (type.includes('payment')) return '💳';
  return '🔔';
}

export default function NotificationsInboxScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [items, setItems] = useState<AdminInboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getAdminInbox({
        limit: 100,
        unread_only: filter === 'unread',
      });
      if (res.success && res.data) {
        setItems(res.data.items || []);
        setUnread(res.data.unread || 0);
      } else {
        setError(res.message || 'Failed to load inbox');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handlePress = async (it: AdminInboxItem) => {
    if (!it.read) {
      setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      adminApi.markAdminInboxRead(it.id).catch(() => load());
    }
    if (it.link) {
      // Try to map web-style /admin/... links to the mobile equivalents.
      const mobilePath = it.link
        .replace(/^\/admin\/chat-sessions/, '/(bookanizer)/chats')
        .replace(/^\/admin\/bookings/, '/(bookanizer)/bookings')
        .replace(/^\/admin\/kyc/, '/(bookanizer)/kyc')
        .replace(/^\/admin\/users/, '/(bookanizer)/users')
        .replace(/^\/admin\/vendors/, '/(bookanizer)/beauticians')
        .replace(/^\/admin\/transactions/, '/(bookanizer)/transactions')
        .replace(/^\/admin\/support/, '/(bookanizer)/support')
        .replace(/^\/admin\//, '/(bookanizer)/');
      try {
        router.push(mobilePath as any);
      } catch {
        // Path may not exist on mobile yet — silently ignore.
      }
    }
  };

  const markAll = async () => {
    setItems((prev) => prev.map((it) => ({ ...it, read: true })));
    setUnread(0);
    try {
      await adminApi.markAllAdminInboxRead();
    } catch {
      load();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>Notifications</Text>
          {unread > 0 ? (
            <Text style={styles.subtitle}>{unread} unread</Text>
          ) : (
            <Text style={styles.subtitle}>You&apos;re all caught up</Text>
          )}
        </View>
        {unread > 0 ? (
          <TouchableOpacity onPress={markAll} style={styles.markAllBtn} activeOpacity={0.7}>
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filter pills */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          onPress={() => setFilter('all')}
          style={[styles.filterPill, filter === 'all' && styles.filterPillActive]}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setFilter('unread')}
          style={[styles.filterPill, filter === 'unread' && styles.filterPillActive]}
        >
          <Text style={[styles.filterText, filter === 'unread' && styles.filterTextActive]}>
            Unread {unread > 0 ? `(${unread})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading && items.length === 0 ? (
          <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.xxl }} />
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40 }}>🔔</Text>
            <Text style={styles.emptyTitle}>No notifications</Text>
            <Text style={styles.emptySub}>
              {filter === 'unread'
                ? "You're all caught up!"
                : 'Admin alerts will appear here as they happen.'}
            </Text>
          </View>
        ) : (
          items.map((it) => (
            <TouchableOpacity
              key={it.id}
              onPress={() => handlePress(it)}
              style={[styles.row, !it.read && styles.rowUnread]}
              activeOpacity={0.7}
            >
              <Text style={styles.rowIcon}>{iconForType(it.type)}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.rowTopLine}>
                  <Text style={[styles.rowTitle, !it.read && styles.rowTitleUnread]} numberOfLines={1}>
                    {it.title}
                  </Text>
                  <Text style={styles.rowTime}>{formatRelative(it.created_at)}</Text>
                </View>
                <Text style={[styles.rowBody, !it.read && styles.rowBodyUnread]} numberOfLines={2}>
                  {it.body}
                </Text>
                {it.link ? <Text style={styles.rowOpen}>Open →</Text> : null}
              </View>
              {!it.read ? <View style={styles.unreadDot} /> : null}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerCenter: { flex: 1, minWidth: 0 },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  markAllBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexShrink: 0,
  },
  markAllText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },

  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  filterPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.divider,
  },
  filterPillActive: { backgroundColor: colors.bookanizerOrange },
  filterText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  filterTextActive: { color: colors.textInverse },

  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  errorCard: {
    backgroundColor: colors.dangerBg,
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { fontSize: fontSize.xs, color: colors.danger },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.md },
  emptySub: { fontSize: fontSize.sm, color: colors.textTertiary, marginTop: 4, textAlign: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowUnread: {
    backgroundColor: colors.brandLight,
    borderColor: colors.bookanizerOrange,
  },
  rowIcon: { fontSize: 22, marginTop: 2 },
  rowTopLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  rowTitle: { flex: 1, fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary, minWidth: 0 },
  rowTitleUnread: { fontWeight: '700' },
  rowTime: { fontSize: fontSize.xs, color: colors.textTertiary, flexShrink: 0 },
  rowBody: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },
  rowBodyUnread: { color: colors.textPrimary },
  rowOpen: { fontSize: fontSize.xs, color: colors.bookanizerOrange, fontWeight: '600', marginTop: 4 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.bookanizerOrange,
    marginTop: 8,
  },
});
