import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AdminNotification } from '../../types/global';
import { Pagination } from './Pagination';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface NotificationsTableProps {
  data: AdminNotification[] | null;
  loading?: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
  /** When provided, an Action column with a "Reuse" button is shown. */
  onReuse?: (n: AdminNotification) => void;
}

const labelTarget = (n: AdminNotification) => {
  if (n.vendor_name) return n.vendor_name;
  if (n.vendor_id) return 'Vendor';
  if (n.client_id) return 'Client';
  const t = (n.target_type || n.recipient_type || '').toLowerCase();
  if (t === 'all') return 'All Users';
  if (t === 'clients') return 'Clients';
  if (t === 'vendors') return 'Vendors';
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Broadcast';
};

const targetStyle = (label: string, colors: AppColors) => {
  if (label === 'Clients' || label === 'All Users') {
    return { backgroundColor: colors.successBg, color: colors.success };
  }
  if (label === 'Vendors' || label === 'Vendor') {
    return { backgroundColor: colors.brandLight, color: colors.bookanizerOrange };
  }
  return { backgroundColor: colors.infoBg, color: colors.info };
};

export const NotificationsTable: React.FC<NotificationsTableProps> = ({
  data,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
  onReuse,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const rows = data ?? [];

  const COLUMNS = [
    { key: 'title', label: 'Title', width: 140 },
    { key: 'message', label: 'Message', width: 200 },
    { key: 'target', label: 'Target', width: 110 },
    ...(onReuse ? [{ key: 'action', label: 'Action', width: 90 }] : []),
  ];
  const totalWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Notification history</Text>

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
              <Text style={styles.emptyText}>No notifications yet</Text>
            </View>
          ) : (
            rows.map((n, i) => {
              const target = labelTarget(n);
              const pill = targetStyle(target, colors);
              return (
                <View key={n.id ?? n.notification_id ?? i} style={styles.bodyRow}>
                  <Text style={[styles.cell, { width: COLUMNS[0].width }]} numberOfLines={2}>
                    {n.title}
                  </Text>
                  <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={2}>
                    {n.body || n.message || '—'}
                  </Text>
                  <View style={{ width: COLUMNS[2].width }}>
                    <View style={[styles.targetPill, { backgroundColor: pill.backgroundColor }]}>
                      <Text style={[styles.targetPillText, { color: pill.color }]} numberOfLines={1}>
                        {target}
                      </Text>
                    </View>
                  </View>
                  {onReuse && (
                    <View style={{ width: 90 }}>
                      <TouchableOpacity
                        style={styles.reuseBtn}
                        onPress={() => onReuse(n)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.reuseBtnText}>Reuse</Text>
                      </TouchableOpacity>
                    </View>
                  )}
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
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  cell: { fontSize: fontSize.sm, color: colors.textPrimary },
  targetPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  targetPillText: {
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  reuseBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.bookanizerOrange,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  reuseBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
