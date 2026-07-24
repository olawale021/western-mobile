import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SupportTicket } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface SupportTicketsTableProps {
  data: SupportTicket[] | null;
  loading?: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}

const COLUMNS = [
  { key: 'id', label: 'Ticket ID', width: 100 },
  { key: 'name', label: 'Name', width: 130 },
  { key: 'email', label: 'Email', width: 180 },
  { key: 'subject', label: 'Subject', width: 160 },
  { key: 'created', label: 'Date & Time', width: 160 },
  { key: 'status', label: 'Status', width: 100 },
  { key: 'priority', label: 'Priority', width: 90 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

export const SupportTicketsTable: React.FC<SupportTicketsTableProps> = ({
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
  const fmtDateTime = (value?: string) => {

    if (!value) return '—';
    return new Date(value).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Tickets</Text>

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
              <Text style={styles.emptyText}>No tickets yet</Text>
            </View>
          ) : (
            rows.map((t) => (
              <TouchableOpacity
                key={t.ticket_id}
                style={styles.bodyRow}
                onPress={() =>
                  router.push({
                    pathname: '/(bookanizer)/tickets/[id]',
                    params: { id: t.ticket_id },
                  })
                }
                activeOpacity={0.6}
              >
                <Text style={[styles.cellMono, { width: COLUMNS[0].width }]} numberOfLines={1}>
                  {t.ticket_id?.slice(0, 8) ?? '—'}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={1}>
                  {t.user_name}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[2].width }]} numberOfLines={1}>
                  {t.user_email}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[3].width }]} numberOfLines={1}>
                  {t.subject}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[4].width }]} numberOfLines={1}>
                  {fmtDateTime(t.created_at)}
                </Text>
                <View style={{ width: COLUMNS[5].width }}>
                  <StatusBadge status={t.status} />
                </View>
                <View style={{ width: COLUMNS[6].width }}>
                  <StatusBadge status={t.priority} />
                </View>
              </TouchableOpacity>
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
  cellMono: {
    fontSize: fontSize.sm,
    color: colors.bookanizerOrange,
    fontWeight: '700',
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
