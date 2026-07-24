import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { adminApi } from '../../services/api';
import {
  BookingsBreakdown,
  DashboardStats,
  RevenuePoint,
} from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { ProductCard } from '../../components/admin/ProductCard';
import { MetricCard } from '../../components/admin/MetricCard';
import { EarningsChart } from '../../components/admin/EarningsChart';
import { ProductUsageChart } from '../../components/admin/ProductUsageChart';
import { fontSize, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

export default function DashboardScreen() {
  const styles = useThemedStyles(createStyles);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [revenue, setRevenue] = useState<RevenuePoint[] | null>(null);
  const [breakdown, setBreakdown] = useState<BookingsBreakdown | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, revenueRes, breakdownRes] = await Promise.all([
        adminApi.getDashboardStats('all'),
        adminApi.getRevenue(7),
        adminApi.getBookingsBreakdown(),
      ]);

      if (statsRes.success && statsRes.data) {
        setStats(statsRes.data);
      } else if (!error) {
        setError(statsRes.message || 'Failed to load stats');
      }

      if (revenueRes.success && revenueRes.data) {
        setRevenue(revenueRes.data);
      }

      if (breakdownRes.success && breakdownRes.data) {
        setBreakdown(breakdownRes.data);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const totalUsers = (stats?.totalUsers ?? 0) + (stats?.totalVendors ?? 0);
  const fmtCurrency = (v?: number) =>
    v === undefined || v === null ? '₦0' : `₦${v.toLocaleString()}`;

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Product Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Product Management</Text>
          <ProductCard
            name="Bookanizer"
            activeUsers={loading ? null : totalUsers}
            loading={loading}
            onViewDashboard={() => router.push('/(bookanizer)')}
          />
        </View>

        {/* Company Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Company Overview</Text>
          <View style={styles.metrics}>
            <MetricCard
              icon="wallet-outline"
              value={loading ? '...' : fmtCurrency(stats?.revenueGenerated)}
              label="Total Revenue"
            />
            <MetricCard
              icon="people-outline"
              value={loading ? '...' : totalUsers.toLocaleString()}
              label="Active Users"
            />
            <MetricCard
              icon="card-outline"
              value={loading ? '...' : fmtCurrency(stats?.totalServiceFee)}
              label="Platform Fees"
            />
          </View>
        </View>

        {/* Reports & Analytics */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reports & Analytics</Text>
          <View style={styles.charts}>
            <EarningsChart data={revenue} loading={loading} />
            <ProductUsageChart data={breakdown} loading={loading} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  metrics: { gap: spacing.sm },
  charts: { gap: spacing.sm },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
});
