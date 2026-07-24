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
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type Timeframe = 'week' | 'month' | 'year';

interface PlatformFeeStats {
  totalCommission: number;
  totalVAT: number;
  totalCancellationFees: number;
  totalPromoDiscounts: number;
  totalPlatformFees: number;
  totalTransactions: number;
}

interface PlatformFeeRow {
  id: string;
  bookingId: string;
  clientName: string;
  vendorName: string;
  serviceName: string;
  totalFee: number;
  feeType: string;
  createdAt: string;
}

const fmt = (n?: number) => `₦${(n ?? 0).toLocaleString()}`;

export default function PlatformFeesScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [stats, setStats] = useState<PlatformFeeStats | null>(null);
  const [fees, setFees] = useState<PlatformFeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.getPlatformFees(timeframe);
      if (res.success && res.data) {
        setStats(res.data.stats);
        setFees(res.data.fees ?? []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [timeframe]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const cycleTimeframe = () => {

    setTimeframe((t) => (t === 'week' ? 'month' : t === 'month' ? 'year' : 'week'));
  };

  const tfLabel =
    timeframe === 'week' ? 'This week' : timeframe === 'month' ? 'This month' : 'This year';

  return (
    <View style={styles.container}>
      <AdminHeader />
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Platform Fees</Text>
        <TouchableOpacity onPress={cycleTimeframe} style={styles.tfChip}>
          <Text style={styles.tfChipText}>{tfLabel}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.bookanizerOrange}
          />
        }
      >
        {loading && !stats ? (
          <ActivityIndicator size="large" color={colors.bookanizerOrange} style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={styles.statsGrid}>
              <StatGridCard
                label="Total fees"
                value={fmt(stats?.totalPlatformFees)}
                accent="yellow"
                style={styles.statFull}
              />
              <StatGridCard label="Commission" value={fmt(stats?.totalCommission)} />
              <StatGridCard label="VAT" value={fmt(stats?.totalVAT)} />
              <StatGridCard
                label="Transactions"
                value={stats?.totalTransactions ?? 0}
                subline="In period"
              />
            </View>

            <Text style={styles.listTitle}>Fee transactions</Text>
            {fees.length === 0 ? (
              <Text style={styles.empty}>No platform fees in this period.</Text>
            ) : (
              fees.slice(0, 50).map((fee) => (
                <View key={fee.id} style={styles.feeRow}>
                  <View style={styles.feeMain}>
                    <Text style={styles.feeTitle} numberOfLines={1}>
                      {fee.serviceName || fee.feeType || 'Platform fee'}
                    </Text>
                    <Text style={styles.feeMeta} numberOfLines={1}>
                      {fee.vendorName} · {fee.clientName}
                    </Text>
                    <Text style={styles.feeDate}>
                      {new Date(fee.createdAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                  <Text style={styles.feeAmount}>{fmt(fee.totalFee)}</Text>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  backBtn: { padding: 4 },
  screenTitle: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tfChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tfChipText: { fontSize: fontSize.xs, fontWeight: '600', color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  statsGrid: { gap: spacing.md, marginBottom: spacing.lg },
  statFull: { flex: undefined },
  listTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  empty: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingVertical: 24 },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  feeMain: { flex: 1, marginRight: spacing.sm },
  feeTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  feeMeta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  feeDate: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 4 },
  feeAmount: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.bookanizerOrange,
  },
});
