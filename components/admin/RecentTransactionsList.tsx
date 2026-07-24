import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AdminTransaction } from '../../types/global';
import { TransactionDetailModal } from './TransactionDetailModal';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface RecentTransactionsListProps {
  data: AdminTransaction[] | null;
  loading?: boolean;
  showViewAll?: boolean;
  viewAllPath?: string;
}

const formatAmount = (amount: number) => `₦${Number(amount).toLocaleString()}`;

const labelType = (t: string) => {

  if (!t) return '—';
  return t
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

export const RecentTransactionsList: React.FC<RecentTransactionsListProps> = ({
  data,
  loading,
  showViewAll = false,
  viewAllPath = '/(bookanizer)/transactions',
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [selected, setSelected] = useState<AdminTransaction | null>(null);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Recent Transactions</Text>
        {showViewAll && (
          <TouchableOpacity
            onPress={() => router.push(viewAllPath as any)}
            hitSlop={6}
            style={styles.viewAllBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.viewAllText}>View All</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.bookanizerOrange} />
          </TouchableOpacity>
        )}
      </View>

      {loading && !data?.length ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : !data?.length ? (
        <View style={styles.loadingBox}>
          <Text style={styles.emptyText}>No transactions yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {data.map((tx, i) => (
            <TouchableOpacity
              key={tx.id ?? i}
              style={[styles.row, i < data.length - 1 && styles.rowBorder]}
              onPress={() => setSelected(tx)}
              activeOpacity={0.6}
            >
              <View style={styles.avatar}>
                <Ionicons name="person" size={16} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {tx.user?.name || 'Unknown'}
                </Text>
                <Text style={styles.subline} numberOfLines={1}>
                  {labelType(tx.type)} · {tx.user?.type || ''}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={styles.amount}>{formatAmount(tx.amount)}</Text>
                <Text style={[styles.status, statusColor(tx.status, colors)]}>{tx.status}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.textTertiary}
                style={{ marginLeft: 4 }}
              />
            </TouchableOpacity>
          ))}
        </View>
      )}

      <TransactionDetailModal
        visible={!!selected}
        transaction={selected}
        onClose={() => setSelected(null)}
      />
    </View>
  );
};

const statusColor = (status: string, colors: AppColors) => {
  if (status === 'Successful') return { color: colors.success };
  if (status === 'Pending') return { color: colors.warning };
  if (status === 'Failed') return { color: colors.danger };
  return { color: colors.textSecondary };
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontSize: fontSize.sm,
    color: colors.bookanizerOrange,
    fontWeight: '700',
  },
  list: { gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  subline: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  right: { alignItems: 'flex-end' },
  amount: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  status: { fontSize: fontSize.xs, marginTop: 2 },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
