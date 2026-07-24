import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { adminApi } from '../../services/api';
import { BookingsBreakdown, RevenuePoint } from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { EarningsChart } from '../../components/admin/EarningsChart';
import { ProductUsageChart } from '../../components/admin/ProductUsageChart';
import { fontSize, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

export default function ReportsScreen() {
  const styles = useThemedStyles(createStyles);

  const [revenue, setRevenue] = useState<RevenuePoint[] | null>(null);
  const [breakdown, setBreakdown] = useState<BookingsBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [revenueRes, breakdownRes] = await Promise.all([
        adminApi.getRevenue(30),
        adminApi.getBookingsBreakdown(),
      ]);
      if (revenueRes.success && revenueRes.data) setRevenue(revenueRes.data);
      if (breakdownRes.success && breakdownRes.data) setBreakdown(breakdownRes.data);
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

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Report/Insights</Text>
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        <View style={styles.charts}>
          <EarningsChart data={revenue} loading={loading} />
          <ProductUsageChart data={breakdown} loading={loading} />
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  charts: { gap: spacing.md },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
});
