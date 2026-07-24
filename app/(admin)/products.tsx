import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { adminApi } from '../../services/api';
import { DashboardStats } from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { ProductCard } from '../../components/admin/ProductCard';
import { fontSize, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

export default function ProductsScreen() {
  const styles = useThemedStyles(createStyles);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getDashboardStats('all');
      if (res.success && res.data) {
        setStats(res.data);
      } else {
        setError(res.message || 'Failed to load product stats');
      }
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

  const totalUsers = (stats?.totalUsers ?? 0) + (stats?.totalVendors ?? 0);

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Products</Text>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading && !stats ? (
          <ActivityIndicator style={styles.loader} />
        ) : (
          <ProductCard
            name="Bookanizer"
            activeUsers={loading ? null : totalUsers}
            loading={loading}
            onViewDashboard={() => router.push('/(bookanizer)')}
          />
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: spacing.lg },
    title: {
      fontSize: fontSize.xxl,
      fontWeight: '800',
      color: colors.textPrimary,
      marginBottom: spacing.lg,
    },
    loader: { marginVertical: spacing.xl },
    errorBox: {
      backgroundColor: colors.dangerBg,
      borderRadius: 8,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    errorText: { color: colors.danger, fontSize: fontSize.sm },
  });
