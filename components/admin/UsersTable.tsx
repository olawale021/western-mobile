import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { UserRow } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface UsersTableProps {
  data: UserRow[] | null;
  loading?: boolean;
  pageSize?: number;
  onRowPress?: (user: UserRow) => void;
}

const COLUMNS = [
  { key: 'name', label: 'Name', width: 110 },
  { key: 'email', label: 'Email', width: 160 },
  { key: 'phone', label: 'Phone Number', width: 130 },
  { key: 'status', label: 'Status', width: 90 },
  { key: 'date', label: 'Date Joined', width: 110 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const UsersTable: React.FC<UsersTableProps> = ({
  data,
  loading,
  pageSize = 5,
  onRowPress,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [page, setPage] = useState(1);
  const total = data?.length ?? 0;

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
      <Text style={styles.title}>Users</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width: totalWidth }}>
          <View style={styles.headerRow}>
            {COLUMNS.map((col) => (
              <Text key={col.key} style={[styles.headerCell, { width: col.width }]}>
                {col.label}
              </Text>
            ))}
          </View>

          {loading && !pageRows.length ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : !pageRows.length ? (
            <View style={styles.loading}>
              <Text style={styles.emptyText}>No users yet</Text>
            </View>
          ) : (
            pageRows.map((u) => (
              <TouchableOpacity
                key={u.client_id}
                style={styles.bodyRow}
                onPress={() => onRowPress?.(u)}
                activeOpacity={onRowPress ? 0.6 : 1}
                disabled={!onRowPress}
              >
                <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={1}>
                  {u.name || '—'}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={1}>
                  {u.email || '—'}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[2].width }]} numberOfLines={1}>
                  {u.phone_number || '—'}
                </Text>
                <View style={{ width: COLUMNS[3].width }}>
                  <StatusBadge status={u.status || 'active'} />
                </View>
                <Text style={[styles.cell, { width: COLUMNS[4].width }]} numberOfLines={1}>
                  {formatDate(u.date_joined)}
                </Text>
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
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
