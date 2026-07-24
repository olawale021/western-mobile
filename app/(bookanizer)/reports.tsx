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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../services/api';
import { ReportsData, ReportsTimeframe } from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { BookingTrendChart } from '../../components/admin/BookingTrendChart';
import { TopCategoriesChart } from '../../components/admin/TopCategoriesChart';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const TIMEFRAME_OPTIONS: { label: string; value: ReportsTimeframe }[] = [
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'This Year', value: 'year' },
  { label: 'All Time', value: 'all' },
];

export default function ReportsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [data, setData] = useState<ReportsData | null>(null);
  const [timeframe, setTimeframe] = useState<ReportsTimeframe>('week');
  const [timeframeMenuOpen, setTimeframeMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getReports(timeframe);
      if (res.success && res.data) setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [timeframe]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const activeTimeframeLabel =
    TIMEFRAME_OPTIONS.find((t) => t.value === timeframe)?.label ?? 'This Week';

  const stats = data?.stats;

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
        {/* Title row + timeframe filter */}
        <View style={styles.titleRow}>
          <Text style={styles.title}>Reports & Insights</Text>
          <TouchableOpacity
            style={styles.timeframeBtn}
            onPress={() => setTimeframeMenuOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.timeframeBtnText}>{activeTimeframeLabel}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stat tiles */}
        <View style={styles.gridRow}>
          <StatGridCard label="Total Bookings" value={stats?.totalBookings ?? 0} />
          <StatGridCard
            label="Total Revenue"
            value={`₦${(stats?.totalRevenue ?? 0).toLocaleString()}`}
            accent="yellow"
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Total Beauticians"
            value={stats?.totalVendors ?? 0}
            accent="green"
          />
          <StatGridCard label="Total Users" value={stats?.totalUsers ?? 0} />
        </View>

        {/* Booking Trend */}
        <View style={styles.section}>
          <BookingTrendChart data={data?.bookingTrend ?? null} loading={loading} />
        </View>

        {/* Top Categories */}
        <View style={styles.section}>
          <TopCategoriesChart data={data?.topCategories ?? null} loading={loading} />
        </View>
      </ScrollView>

      {/* Timeframe filter modal */}
      <Modal
        visible={timeframeMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTimeframeMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setTimeframeMenuOpen(false)}>
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Timeframe</Text>
            {TIMEFRAME_OPTIONS.map((opt) => {
              const active = opt.value === timeframe;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={styles.menuItem}
                  onPress={() => {
                    setTimeframe(opt.value);
                    setTimeframeMenuOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.menuItemText,
                      active && { color: colors.bookanizerOrange, fontWeight: '700' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {active && (
                    <Ionicons name="checkmark" size={18} color={colors.bookanizerOrange} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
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
    flex: 1,
  },
  timeframeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  timeframeBtnText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  section: { marginTop: spacing.sm },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    width: '85%',
    maxWidth: 360,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  menuItemText: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
  },
});
