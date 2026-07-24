import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { adminApi } from '../../services/api';
import {
  AdminTransaction,
  BookingsBreakdown,
  DashboardStats,
  RevenuePoint,
  UserGrowthPoint,
} from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { DashboardMetricCard } from '../../components/admin/DashboardMetricCard';
import { UserGrowthChart } from '../../components/admin/UserGrowthChart';
import { RevenueBarChart } from '../../components/admin/RevenueBarChart';
import { RecentTransactionsList } from '../../components/admin/RecentTransactionsList';
import { UserActivityCard } from '../../components/admin/UserActivityCard';
import { ProductUsageChart } from '../../components/admin/ProductUsageChart';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type Timeframe = 'week' | 'month' | 'year';

const TIMEFRAME_OPTIONS: { label: string; value: Timeframe }[] = [
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'This Year', value: 'year' },
];

const fmtNaira = (v?: number) =>
  v === undefined || v === null ? '₦0' : `₦${v.toLocaleString()}`;

export default function BookanizerDashboardScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [timeframeMenuOpen, setTimeframeMenuOpen] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [revenue, setRevenue] = useState<RevenuePoint[] | null>(null);
  const [userGrowth, setUserGrowth] = useState<UserGrowthPoint[] | null>(null);
  const [transactions, setTransactions] = useState<AdminTransaction[] | null>(null);
  const [userActivity, setUserActivity] = useState({ iosUsers: 0, androidUsers: 0 });
  const [bookingsBreakdown, setBookingsBreakdown] = useState<BookingsBreakdown | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, revenueRes, growthRes, txnRes, activityRes, breakdownRes] =
        await Promise.all([
          adminApi.getDashboardStats(timeframe),
          adminApi.getRevenue(7),
          adminApi.getUserGrowth(7),
          adminApi.getRecentTransactions(20),
          adminApi.getUserActivity(),
          adminApi.getBookingsBreakdown(),
        ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (revenueRes.success && revenueRes.data) setRevenue(revenueRes.data);
      if (growthRes.success && growthRes.data) setUserGrowth(growthRes.data);
      if (txnRes.success && txnRes.data) setTransactions(txnRes.data);
      if (activityRes.success && activityRes.data) {
        setUserActivity({
          iosUsers: activityRes.data.iosUsers ?? 0,
          androidUsers: activityRes.data.androidUsers ?? 0,
        });
      }
      if (breakdownRes.success && breakdownRes.data) setBookingsBreakdown(breakdownRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [timeframe]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const bookingsLabel =
    timeframe === 'week' ? 'week' : timeframe === 'month' ? 'month' : 'year';

  const activeTimeframeLabel =
    TIMEFRAME_OPTIONS.find((o) => o.value === timeframe)?.label ?? 'This Week';

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleRow}>
          <Text style={styles.title}>Dashboard</Text>
          <TouchableOpacity
            style={styles.timeframeBtn}
            onPress={() => setTimeframeMenuOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.timeframeBtnText}>{activeTimeframeLabel}</Text>
            <Text style={styles.timeframeCaret}>▾</Text>
          </TouchableOpacity>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.metricsScroll}
          style={styles.metricsCarousel}
        >
          <DashboardMetricCard
            label="Total Vendors"
            value={stats?.totalVendors ?? 0}
            subline={`${stats?.activeVendors ?? 0} Active`}
            loading={loading}
          />
          <DashboardMetricCard
            label="Total Users"
            value={stats?.totalUsers ?? 0}
            subline={`${stats?.activeUsers ?? 0} Active`}
            loading={loading}
          />
          <DashboardMetricCard
            label="Platform Fees (incl. VAT)"
            value={fmtNaira(stats?.totalServiceFee)}
            subline="Tap for details"
            loading={loading}
            highlight
            onPress={() => router.push('/(bookanizer)/platform-fees')}
          />
          <DashboardMetricCard
            label={`Bookings this ${bookingsLabel}`}
            value={stats?.bookingsThisWeek ?? 0}
            subline="Total bookings"
            loading={loading}
          />
          <DashboardMetricCard
            label="Revenue Generated"
            value={fmtNaira(stats?.revenueGenerated)}
            subline="Gross revenue"
            loading={loading}
          />
        </ScrollView>

        <View style={styles.section}>
          <UserGrowthChart data={userGrowth} loading={loading} />
        </View>

        <View style={styles.section}>
          <RevenueBarChart data={revenue} loading={loading} title="Revenue" />
        </View>

        <View style={styles.section}>
          <RecentTransactionsList
            data={transactions}
            loading={loading}
            showViewAll
            viewAllPath="/(bookanizer)/transactions"
          />
        </View>

        <View style={styles.section}>
          <UserActivityCard
            iosUsers={userActivity.iosUsers}
            androidUsers={userActivity.androidUsers}
            loading={loading}
          />
        </View>

        <View style={styles.section}>
          <ProductUsageChart data={bookingsBreakdown} loading={loading} />
        </View>
      </ScrollView>

      <Modal
        visible={timeframeMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTimeframeMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setTimeframeMenuOpen(false)}>
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Timeframe</Text>
            {TIMEFRAME_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={styles.menuItem}
                onPress={() => {
                  setTimeframe(opt.value);
                  setTimeframeMenuOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.menuItemText,
                    timeframe === opt.value && styles.menuItemTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  timeframeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  timeframeBtnText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  timeframeCaret: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  metricsCarousel: {
    marginHorizontal: -spacing.lg,
    marginBottom: spacing.lg,
  },
  metricsScroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 4,
  },
  section: { marginBottom: spacing.lg },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    width: '85%',
    maxWidth: 320,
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  menuItemText: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
  },
  menuItemTextActive: {
    color: colors.bookanizerOrange,
    fontWeight: '700',
  },
});
