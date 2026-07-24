import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WaitlistEntry } from '../../types/global';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface WaitlistTableProps {
  data: WaitlistEntry[] | null;
  loading?: boolean;
  pageSize?: number;
}

const COLUMNS = [
  { key: 'name', label: 'Name', width: 130 },
  { key: 'email', label: 'Email', width: 200 },
  { key: 'type', label: 'User type', width: 110 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

const normalizeType = (raw?: string) => {

  if (!raw) return 'Other';
  const r = raw.toLowerCase();
  if (r.includes('beauty service provider') || r === 'vendor') return 'Beautician';
  if (r.includes('require beauty services') || r === 'client') return 'Client';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

const typeColor = (t: string, colors: AppColors) => {
  if (t === 'Client') return colors.success;
  if (t === 'Beautician') return colors.bookanizerOrange;
  return colors.textSecondary;
};

export const WaitlistTable: React.FC<WaitlistTableProps> = ({
  data,
  loading,
  pageSize = 5,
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
      <Text style={styles.title}>Waitlist</Text>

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
              <Text style={styles.emptyText}>No waitlist entries</Text>
            </View>
          ) : (
            pageRows.map((entry, i) => {
              const type = normalizeType(entry.user_type);
              const fullName =
                [entry.first_name, entry.last_name].filter(Boolean).join(' ') || '—';
              return (
                <View key={entry.id ?? `${entry.email}-${i}`} style={styles.bodyRow}>
                  <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={1}>
                    {fullName}
                  </Text>
                  <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={1}>
                    {entry.email}
                  </Text>
                  <View style={{ width: COLUMNS[2].width }}>
                    <View style={[styles.typePill, { backgroundColor: typeColor(type, colors) }]}>
                      <Text style={styles.typePillText}>{type}</Text>
                    </View>
                  </View>
                </View>
              );
            })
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
  typePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  typePillText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
