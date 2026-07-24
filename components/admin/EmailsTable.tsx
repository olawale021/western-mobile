import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminEmailSend } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface EmailsTableProps {
  data: AdminEmailSend[] | null;
  loading?: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}

const COLUMNS = [
  { key: 'subject', label: 'Subject', width: 180 },
  { key: 'target', label: 'Target', width: 110 },
  { key: 'recipients', label: 'Recipients', width: 90 },
  { key: 'sent', label: 'Sent', width: 70 },
  { key: 'failed', label: 'Failed', width: 70 },
  { key: 'status', label: 'Status', width: 90 },
  { key: 'date', label: 'Date', width: 110 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const labelTarget = (t?: string) => {

  if (!t) return 'All';
  const map: Record<string, string> = {
    all: 'All Users',
    clients: 'Clients',
    vendors: 'Vendors',
  };
  return map[t.toLowerCase()] ?? t.charAt(0).toUpperCase() + t.slice(1);
};

export const EmailsTable: React.FC<EmailsTableProps> = ({
  data,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const rows = data ?? [];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Email broadcasts</Text>

      {loading && !rows.length ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : !rows.length ? (
        <View style={styles.emptyState}>
          <Ionicons name="mail-outline" size={32} color={colors.textTertiary} />
          <Text style={styles.emptyTitle}>No email broadcasts yet</Text>
          <Text style={styles.emptyText}>
            Tap Send Email above to deliver your first broadcast.
          </Text>
        </View>
      ) : (
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width: totalWidth }}>
          <View style={styles.headerRow}>
            {COLUMNS.map((col) => (
              <Text key={col.key} style={[styles.headerCell, { width: col.width }]}>
                {col.label}
              </Text>
            ))}
          </View>

          {rows.map((e) => (
            <View key={e.id} style={styles.bodyRow}>
              <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={2}>
                {e.subject}
              </Text>
              <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={1}>
                {labelTarget(e.target)}
              </Text>
              <Text style={[styles.cellNum, { width: COLUMNS[2].width }]} numberOfLines={1}>
                {e.recipients_count?.toLocaleString() ?? 0}
              </Text>
              <Text style={[styles.cellNum, { width: COLUMNS[3].width }]} numberOfLines={1}>
                {e.sent_count?.toLocaleString() ?? 0}
              </Text>
              <Text
                style={[
                  styles.cellNum,
                  { width: COLUMNS[4].width },
                  (e.failed_count ?? 0) > 0 && { color: colors.danger, fontWeight: '700' },
                ]}
                numberOfLines={1}
              >
                {e.failed_count?.toLocaleString() ?? 0}
              </Text>
              <View style={{ width: COLUMNS[5].width }}>
                <StatusBadge status={e.status || 'queued'} />
              </View>
              <Text style={[styles.cell, { width: COLUMNS[6].width }]} numberOfLines={1}>
                {formatDate(e.created_at)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      )}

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
  cellNum: { fontSize: fontSize.sm, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
  },
});
