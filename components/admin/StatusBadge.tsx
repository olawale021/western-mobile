import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const palette = (status: string, colors: AppColors) => {
  const s = status?.toLowerCase();
  if (s === 'active' || s === 'approved' || s === 'successful' || s === 'verified') {
    return { bg: colors.successBg, fg: colors.success };
  }
  if (s === 'pending' || s === 'submitted') {
    return { bg: colors.warningBg, fg: colors.warning };
  }
  if (s === 'suspended' || s === 'inactive' || s === 'deactivated' || s === 'rejected' || s === 'failed') {
    return { bg: colors.dangerBg, fg: colors.danger };
  }
  return { bg: colors.divider, fg: colors.textSecondary };
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const { bg, fg } = palette(status, colors);
  return (
    <View style={[styles.pill, { backgroundColor: bg }, size === 'md' && styles.pillMd]}>
      <Text style={[styles.text, { color: fg }, size === 'md' && styles.textMd]}>
        {(status || '—').toString().replace(/_/g, ' ')}
      </Text>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  pillMd: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  text: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  textMd: {
    fontSize: fontSize.sm,
  },
});
