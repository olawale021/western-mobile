import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { SupportInboxStats } from '../../types/global';
import { useAuth } from '../../contexts/AuthContext';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const greetingFor = (now = new Date()) => {
  const h = now.getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export default function SupportHomeScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { admin } = useAuth();
  const [stats, setStats] = useState<SupportInboxStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getSupportInboxStats();
      if (res.success && res.data) setStats(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const firstName = admin?.name?.split(' ')[0] ?? 'Admin';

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
        <Text style={styles.greeting}>
          {greetingFor()}, {firstName}
        </Text>
        <Text style={styles.subtitle}>Here's your support overview</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.gridRow}>
          <StatGridCard
            label="Open Chats"
            value={stats?.open_chats ?? 0}
            accent="yellow"
            subline={
              (stats?.escalated_chats ?? 0) > 0
                ? `${stats?.escalated_chats} Escalated`
                : undefined
            }
            sublineTone="negative"
          />
          <StatGridCard label="Open Tickets" value={stats?.open_tickets ?? 0} accent="red" />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard label="Assigned to Me" value={stats?.my_assigned ?? 0} />
          <StatGridCard
            label="Resolved Today"
            value={stats?.resolved_today ?? 0}
            accent="green"
          />
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(bookanizer)/chats')}
          activeOpacity={0.8}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#FFF1EA' }]}>
            <Ionicons name="chatbubbles" size={24} color={colors.bookanizerOrange} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Chat Sessions</Text>
            <Text style={styles.actionSubtitle}>
              Live chat conversations with users
            </Text>
          </View>
          {(stats?.open_chats ?? 0) > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{stats?.open_chats}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(bookanizer)/tickets')}
          activeOpacity={0.8}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#FFF1EA' }]}>
            <Ionicons name="mail" size={24} color={colors.bookanizerOrange} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Email Tickets</Text>
            <Text style={styles.actionSubtitle}>Email-based support requests</Text>
          </View>
          {(stats?.open_tickets ?? 0) > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{stats?.open_tickets}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  greeting: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: spacing.lg,
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  actionSubtitle: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  badge: {
    backgroundColor: colors.danger,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
});
