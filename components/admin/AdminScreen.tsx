import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminHeader } from './AdminHeader';
import type { AppColors } from '../../constants/themes';
import { spacing } from '../../constants/theme';
import { useThemedStyles } from '../../hooks/useThemedStyles';

interface AdminScreenProps {
  children: React.ReactNode;
  /** Sticky footer (e.g. pagination) — stays above the home indicator */
  footer?: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Standard admin page shell: respects top notch/status bar and bottom home indicator.
 * Use instead of bare View + AdminHeader so headers do not overlap system UI.
 */
export const AdminScreen: React.FC<AdminScreenProps> = ({ children, footer, style }) => {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.root, style]}>
      <AdminHeader />
      <View style={styles.body}>{children}</View>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    body: {
      flex: 1,
    },
    footer: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.sm,
      paddingHorizontal: spacing.lg,
    },
  });
