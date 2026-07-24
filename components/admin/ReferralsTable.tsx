import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Referral } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface ReferralsTableProps {
  data: Referral[] | null;
  loading?: boolean;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}

const COLUMNS = [
  { key: 'code', label: 'Code', width: 100 },
  { key: 'referrer', label: 'Referrer', width: 130 },
  { key: 'referred', label: 'Referred', width: 130 },
  { key: 'reward', label: 'Reward', width: 90 },
  { key: 'status', label: 'Status', width: 100 },
  { key: 'date', label: 'Date', width: 100 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const ReferralsTable: React.FC<ReferralsTableProps> = ({
  data,
  loading,
  page,
  pageSize,
  onPageChange,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const total = data?.length ?? 0;
  const start = (page - 1) * pageSize;
  const rows = data?.slice(start, start + pageSize) ?? [];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Referrals</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width: totalWidth }}>
          <View style={styles.headerRow}>
            {COLUMNS.map((col) => (
              <Text key={col.key} style={[styles.headerCell, { width: col.width }]}>
                {col.label}
              </Text>
            ))}
          </View>

          {loading && !rows.length ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : !rows.length ? (
            <View style={styles.loading}>
              <Text style={styles.emptyText}>No referrals yet</Text>
            </View>
          ) : (
            rows.map((r, i) => (
              <View key={`${r.referral_code}-${i}`} style={styles.bodyRow}>
                <Text style={[styles.cellCode, { width: COLUMNS[0].width }]} numberOfLines={1}>
                  {r.referral_code}
                </Text>
                <View style={{ width: COLUMNS[1].width, gap: 2 }}>
                  <Text style={styles.cell} numberOfLines={1}>
                    {r.referrer_name}
                  </Text>
                  <Text style={styles.subText} numberOfLines={1}>
                    {r.referrer_type === 'user' ? 'Client' : 'Beautician'}
                  </Text>
                </View>
                <View style={{ width: COLUMNS[2].width, gap: 2 }}>
                  <Text style={styles.cell} numberOfLines={1}>
                    {r.referred_name}
                  </Text>
                  <Text style={styles.subText} numberOfLines={1}>
                    {r.referred_type === 'user' ? 'Client' : 'Beautician'}
                  </Text>
                </View>
                <Text style={[styles.cell, { width: COLUMNS[3].width }]} numberOfLines={1}>
                  {(r.reward ?? 0).toLocaleString()} pts
                </Text>
                <View style={{ width: COLUMNS[4].width }}>
                  <StatusBadge status={r.status} />
                </View>
                <Text style={[styles.cell, { width: COLUMNS[5].width }]} numberOfLines={1}>
                  {formatDate(r.created_at)}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={onPageChange}
      />
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerCell: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  cell: { fontSize: fontSize.sm, color: colors.textPrimary },
  cellCode: {
    fontSize: fontSize.sm,
    color: colors.bookanizerOrange,
    fontWeight: '700',
  },
  subText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
