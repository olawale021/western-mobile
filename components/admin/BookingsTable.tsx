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
import { BookingRow } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface BookingsTableProps {
  data: BookingRow[] | null;
  loading?: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}

const COLUMNS = [
  { key: 'booking_id', label: 'Booking ID', width: 110 },
  { key: 'client', label: 'Client Name', width: 120 },
  { key: 'vendor', label: 'Beautician', width: 120 },
  { key: 'service', label: 'Service', width: 130 },
  { key: 'amount', label: 'Amount', width: 90 },
  { key: 'status', label: 'Status', width: 100 },
  { key: 'date', label: 'Date', width: 100 },
];

const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

export const BookingsTable: React.FC<BookingsTableProps> = ({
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
      <Text style={styles.title}>Bookings</Text>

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
              <Text style={styles.emptyText}>No bookings yet</Text>
            </View>
          ) : (
            rows.map((b) => (
              <TouchableOpacity
                key={b.booking_id}
                style={styles.bodyRow}
                activeOpacity={0.6}
                onPress={() =>
                  router.push({
                    pathname: '/(bookanizer)/bookings/[id]',
                    params: { id: b.booking_id },
                  })
                }
              >
                <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={1}>
                  {b.booking_id?.slice(0, 8) ?? '—'}
                </Text>
                <View style={{ width: COLUMNS[1].width }}>
                  <Text style={styles.cell} numberOfLines={1}>
                    {b.client_name}
                  </Text>
                  {b.is_guest_booking ? (
                    <Text style={styles.guestLabel}>Guest</Text>
                  ) : null}
                  {b.paid_with_gift ? (
                    <Text style={styles.giftPayLabel}>Gift pay</Text>
                  ) : null}
                </View>
                <Text style={[styles.cell, { width: COLUMNS[2].width }]} numberOfLines={1}>
                  {b.vendor}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[3].width }]} numberOfLines={1}>
                  {b.service_booked}
                </Text>
                <Text style={[styles.cell, { width: COLUMNS[4].width }]} numberOfLines={1}>
                  ₦{(b.amount ?? 0).toLocaleString()}
                </Text>
                <View style={{ width: COLUMNS[5].width }}>
                  <StatusBadge status={b.booking_status} />
                </View>
                <Text style={[styles.cell, { width: COLUMNS[6].width }]} numberOfLines={1}>
                  {b.date}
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
  guestLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6D28D9',
    marginTop: 2,
  },
  giftPayLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#B45309',
    marginTop: 2,
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
