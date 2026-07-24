import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

export type AdminRole = 'support_admin' | 'product_admin' | 'viewer' | 'super_admin';

export interface AdminUserRow {
  admin_id: string;
  name: string;
  email: string;
  role: AdminRole | string;
  is_active: boolean;
  last_login: string | null;
}

const ROLE_LABELS: Record<string, string> = {
  support_admin: 'Support Agent',
  product_admin: 'Product Admin',
  viewer: 'Viewer',
  super_admin: 'Super Admin',
};

const roleTone = (
  colors: AppColors,
  isDark: boolean
): Record<string, { bg: string; text: string }> => ({
  super_admin: isDark
    ? { bg: '#3B2760', text: '#E9D5FF' }
    : { bg: '#F3E8FF', text: '#7E22CE' },
  product_admin: { bg: colors.infoBg, text: colors.info },
  support_admin: { bg: colors.successBg, text: colors.success },
  viewer: { bg: colors.divider, text: colors.textSecondary },
});

const formatLastLogin = (value?: string | null) => {
  if (!value) return 'Never';
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

interface AdminUsersTableProps {
  data: AdminUserRow[];
  loading?: boolean;
  onResetPassword: (admin: AdminUserRow) => void;
  onToggleStatus: (admin: AdminUserRow) => void;
}

const COLUMNS = [
  { key: 'name', label: 'Name', width: 120 },
  { key: 'email', label: 'Email', width: 200 },
  { key: 'role', label: 'Role', width: 120 },
  { key: 'status', label: 'Status', width: 90 },
  { key: 'last_login', label: 'Last Login', width: 110 },
  { key: 'actions', label: 'Actions', width: 180 },
];

const totalWidth = COLUMNS.reduce((sum, column) => sum + column.width, 0);

export const AdminUsersTable: React.FC<AdminUsersTableProps> = ({
  data,
  loading,
  onResetPassword,
  onToggleStatus,
}) => {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const tones = roleTone(colors, isDark);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Admin Users</Text>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : data.length === 0 ? (
        <Text style={styles.emptyText}>No admin users found.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ width: totalWidth }}>
            <View style={styles.headerRow}>
              {COLUMNS.map((column) => (
                <Text
                  key={column.key}
                  style={[
                    styles.headerCell,
                    column.key === 'actions' && styles.headerCellRight,
                    { width: column.width },
                  ]}
                >
                  {column.label}
                </Text>
              ))}
            </View>

            {data.map((admin, index) => {
              const roleStyle = tones[admin.role] || tones.viewer;
              return (
                <View
                  key={admin.admin_id}
                  style={[styles.bodyRow, index < data.length - 1 && styles.rowBorder]}
                >
                  <Text style={[styles.cell, styles.nameCell, { width: COLUMNS[0].width }]} numberOfLines={1}>
                    {admin.name}
                  </Text>
                  <Text style={[styles.cell, { width: COLUMNS[1].width }]} numberOfLines={1}>
                    {admin.email}
                  </Text>
                  <View style={{ width: COLUMNS[2].width }}>
                    <View style={[styles.pill, { backgroundColor: roleStyle.bg }]}>
                      <Text style={[styles.pillText, { color: roleStyle.text }]} numberOfLines={1}>
                        {ROLE_LABELS[admin.role] || admin.role}
                      </Text>
                    </View>
                  </View>
                  <View style={{ width: COLUMNS[3].width }}>
                    <View
                      style={[
                        styles.pill,
                        {
                          backgroundColor: admin.is_active ? colors.successBg : colors.dangerBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: admin.is_active ? colors.success : colors.danger },
                        ]}
                      >
                        {admin.is_active ? 'Active' : 'Inactive'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.cell, styles.mutedCell, { width: COLUMNS[4].width }]}>
                    {formatLastLogin(admin.last_login)}
                  </Text>
                  <View style={[styles.actionsCell, { width: COLUMNS[5].width }]}>
                    <TouchableOpacity onPress={() => onResetPassword(admin)} hitSlop={6}>
                      <Text style={styles.actionOrange}>Reset Password</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => onToggleStatus(admin)} hitSlop={6}>
                      <Text
                        style={[
                          styles.actionDanger,
                          !admin.is_active && styles.actionSuccess,
                        ]}
                      >
                        {admin.is_active ? 'Deactivate' : 'Activate'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      overflow: 'hidden',
    },
    title: {
      fontSize: fontSize.lg,
      fontWeight: '700',
      color: colors.textPrimary,
      marginBottom: spacing.md,
      paddingHorizontal: spacing.xs,
    },
    loading: { paddingVertical: spacing.xxl, alignItems: 'center' },
    emptyText: {
      color: colors.textSecondary,
      paddingVertical: spacing.xl,
      textAlign: 'center',
    },
    headerRow: {
      flexDirection: 'row',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      backgroundColor: colors.surfaceMuted,
    },
    headerCell: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.3,
      paddingHorizontal: spacing.sm,
    },
    headerCellRight: { textAlign: 'right' },
    bodyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: spacing.xs,
    },
    rowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    cell: {
      fontSize: fontSize.sm,
      color: colors.textPrimary,
      paddingHorizontal: spacing.sm,
    },
    nameCell: { fontWeight: '600' },
    mutedCell: { color: colors.textSecondary },
    pill: {
      alignSelf: 'flex-start',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.sm,
    },
    pillText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    actionsCell: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.sm,
      flexWrap: 'wrap',
    },
    actionOrange: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      color: colors.bookanizerOrange,
    },
    actionDanger: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      color: colors.danger,
    },
    actionSuccess: {
      color: colors.success,
    },
  });
