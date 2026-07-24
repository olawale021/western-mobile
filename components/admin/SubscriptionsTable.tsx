import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Subscription } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface SubscriptionsTableProps {
  data: Subscription[] | null;
  loading?: boolean;
  pageSize?: number;
  /** Super-admin only: renders a "+30 days" trial-extension action per row. */
  onExtendTrial?: (sub: Subscription) => void;
  extendingVendorId?: string | null;
}

const COLUMNS = [
  { key: 'vendor', label: 'Vendor', width: 130 },
  { key: 'plan', label: 'Plan', width: 110 },
  { key: 'amount', label: 'Amount', width: 90 },
  { key: 'status', label: 'Status', width: 90 },
  { key: 'start', label: 'Started', width: 110 },
  { key: 'renewal', label: 'Ends / Renews', width: 130 },
];

const DAY_MS = 24 * 60 * 60 * 1000;

const endDateOf = (sub: Subscription): Date | null => {
  const raw = sub.plan_id === 'trial' ? sub.trial_end || sub.end_date : sub.end_date;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

const daysLeft = (sub: Subscription): number | null => {
  const end = endDateOf(sub);
  return end ? Math.ceil((end.getTime() - Date.now()) / DAY_MS) : null;
};

const isExpiredRow = (sub: Subscription): boolean => {
  if (sub.status === 'expired') return true;
  const left = daysLeft(sub);
  return sub.plan_id === 'trial' && left !== null && left <= 0;
};

const endsText = (sub: Subscription): string => {
  const end = endDateOf(sub);
  if (sub.plan_id === 'free' && !end) return 'no expiry';
  if (!end) return '—';
  const dateStr = end.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (isExpiredRow(sub) || sub.status === 'cancelled') return `ended ${dateStr}`;
  return sub.plan_id === 'trial' ? `ends ${dateStr}` : `renews ${dateStr}`;
};

/** Trial extension applies to trials, free plans, and expired rows — not active paid subs. */
const canExtendRow = (sub: Subscription): boolean =>
  sub.plan_id === 'trial' || sub.plan_id === 'free' || isExpiredRow(sub);

const ACTION_COLUMN_WIDTH = 110;

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const planLabel = (plan: string) => {
  const map: Record<string, string> = {
    free: 'Free',
    basic: 'Basic',
    premium: 'Premium',
    trial: 'Trial',
  };
  return map[plan?.toLowerCase()] ?? plan ?? '—';
};

export const SubscriptionsTable: React.FC<SubscriptionsTableProps> = ({
  data,
  loading,
  pageSize = 5,
  onExtendTrial,
  extendingVendorId,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [page, setPage] = useState(1);
  const total = data?.length ?? 0;
  const totalWidth =
    COLUMNS.reduce((sum, c) => sum + c.width, 0) + (onExtendTrial ? ACTION_COLUMN_WIDTH : 0);

  useEffect(() => {
    setPage(1);
  }, [data]);

  const pageRows = useMemo(() => {
    if (!data) return [];
    const start = (page - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, page, pageSize]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Subscriptions</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width: totalWidth }}>
          <View style={styles.headerRow}>
            {COLUMNS.map((col) => (
              <Text key={col.key} style={[styles.headerCell, { width: col.width }]}>
                {col.label}
              </Text>
            ))}
            {onExtendTrial && (
              <Text style={[styles.headerCell, { width: ACTION_COLUMN_WIDTH }]}>Actions</Text>
            )}
          </View>

          {loading && !pageRows.length ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : !pageRows.length ? (
            <View style={styles.loading}>
              <Text style={styles.emptyText}>No subscriptions yet</Text>
            </View>
          ) : (
            pageRows.map((sub) => (
              <TouchableOpacity
                key={sub.subscription_id}
                style={styles.bodyRow}
                onPress={() =>
                  router.push({
                    pathname: '/(bookanizer)/beauticians/[id]',
                    params: { id: sub.vendor_id },
                  })
                }
                activeOpacity={0.6}
              >
                <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={1}>
                  {sub.vendor_name || '—'}
                </Text>
                <View style={{ width: COLUMNS[1].width }}>
                  <Text style={styles.cell} numberOfLines={1}>
                    {planLabel(sub.plan_id)}
                  </Text>
                  {sub.plan_id === 'trial' && daysLeft(sub) !== null && (
                    <Text
                      style={[
                        styles.daysLeft,
                        isExpiredRow(sub)
                          ? { color: '#DC2626' }
                          : (daysLeft(sub) as number) <= 7
                            ? { color: '#D97706' }
                            : null,
                      ]}
                      numberOfLines={1}
                    >
                      {isExpiredRow(sub) ? 'Expired' : `${daysLeft(sub)}d left`}
                    </Text>
                  )}
                </View>
                <Text style={[styles.cell, { width: COLUMNS[2].width }]} numberOfLines={1}>
                  {sub.amount ? `₦${(sub.amount / 100).toLocaleString()}` : '—'}
                </Text>
                <View style={{ width: COLUMNS[3].width }}>
                  <StatusBadge status={sub.status || 'pending'} />
                </View>
                <Text style={[styles.cell, { width: COLUMNS[4].width }]} numberOfLines={1}>
                  {formatDate(sub.start_date || sub.created_at)}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[5].width }]} numberOfLines={1}>
                  {endsText(sub)}
                </Text>
                {onExtendTrial && (
                  <View style={{ width: ACTION_COLUMN_WIDTH }}>
                    {canExtendRow(sub) && (
                      <TouchableOpacity
                        style={[
                          styles.extendButton,
                          extendingVendorId === sub.vendor_id && styles.extendButtonDisabled,
                        ]}
                        onPress={() => onExtendTrial(sub)}
                        disabled={!!extendingVendorId}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.extendButtonText}>
                          {extendingVendorId === sub.vendor_id ? 'Adding…' : '+30 days'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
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
  daysLeft: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  extendButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  extendButtonDisabled: { opacity: 0.5 },
  extendButtonText: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.bookanizerOrange,
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
