import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { VendorRow } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface BeauticiansTableProps {
  data: VendorRow[] | null;
  loading?: boolean;
  pageSize?: number;
}

const COLUMNS = [
  { key: 'beautician', label: 'Beautician', width: 130 },
  { key: 'business', label: 'Business name', width: 130 },
  { key: 'category', label: 'Category', width: 120 },
  { key: 'location', label: 'Location', width: 140 },
  { key: 'status', label: 'Status', width: 90 },
  { key: 'date', label: 'Date Joined', width: 110 },
  { key: 'rating', label: 'Rating', width: 70 },
  { key: 'action', label: 'Action', width: 80 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const BeauticiansTable: React.FC<BeauticiansTableProps> = ({
  data,
  loading,
  pageSize = 5,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [page, setPage] = useState(1);
  const total = data?.length ?? 0;

  // Reset to page 1 when data changes (e.g. user filters)
  useEffect(() => {
    setPage(1);
  }, [data]);

  const pageRows = useMemo(() => {
    if (!data) return [];
    const start = (page - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, page, pageSize]);

  const goToDetail = (vendorId: string) => {

    router.push({
      pathname: '/(bookanizer)/beauticians/[id]',
      params: { id: vendorId },
    });
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Beauticians</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width: totalWidth }}>
          {/* Header row */}
          <View style={styles.headerRow}>
            {COLUMNS.map((col) => (
              <Text key={col.key} style={[styles.headerCell, { width: col.width }]}>
                {col.label}
              </Text>
            ))}
          </View>

          {/* Data rows */}
          {loading && !pageRows.length ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : !pageRows.length ? (
            <View style={styles.loading}>
              <Text style={styles.emptyText}>No beauticians yet</Text>
            </View>
          ) : (
            pageRows.map((vendor) => (
              <TouchableOpacity
                key={vendor.vendor_id}
                style={styles.bodyRow}
                onPress={() => goToDetail(vendor.vendor_id)}
                activeOpacity={0.6}
              >
                <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={1}>
                  {vendor.name || '—'}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={1}>
                  {vendor.business_name || '—'}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[2].width }]} numberOfLines={1}>
                  {vendor.category || '—'}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[3].width }]} numberOfLines={1}>
                  {vendor.location || '—'}
                </Text>
                <View style={{ width: COLUMNS[4].width }}>
                  <StatusBadge status={vendor.status || 'pending'} />
                </View>
                <Text style={[styles.cell, { width: COLUMNS[5].width }]} numberOfLines={1}>
                  {formatDate(vendor.date_joined)}
                </Text>
                <View style={[styles.ratingCell, { width: COLUMNS[6].width }]}>
                  <Text style={styles.ratingText}>{(vendor.rating ?? 0).toFixed(1)}</Text>
                  <Ionicons name="star" size={12} color={colors.bookanizerOrange} />
                </View>
                <View style={{ width: COLUMNS[7].width }}>
                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() => goToDetail(vendor.vendor_id)}
                  >
                    <Text style={styles.viewBtnText}>View</Text>
                  </TouchableOpacity>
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
        onPageChange={setPage}
      />
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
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
  cell: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  ratingCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  viewBtn: {
    backgroundColor: colors.bookanizerOrange,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
    alignSelf: 'flex-start',
  },
  viewBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
