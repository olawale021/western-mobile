import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

interface StatTileProps {
  label: string;
  value: string | number;
  subline?: string;
  loading?: boolean;
}

export const StatTile: React.FC<StatTileProps> = ({ label, value, subline, loading }) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>
        {loading ? '...' : typeof value === 'number' ? value.toLocaleString() : value}
      </Text>
      {subline && <Text style={styles.subline}>{subline}</Text>}
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subline: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 4,
  },
});
