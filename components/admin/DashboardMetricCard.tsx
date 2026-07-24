import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface DashboardMetricCardProps {
  label: string;
  value: string | number;
  subline?: string;
  loading?: boolean;
  highlight?: boolean;
  onPress?: () => void;
}

export const DashboardMetricCard: React.FC<DashboardMetricCardProps> = ({
  label,
  value,
  subline,
  loading,
  highlight,
  onPress,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const inner = (
    <>
      <View style={styles.labelRow}>
        <Text style={[styles.label, highlight && styles.labelHighlight]}>{label}</Text>
        {onPress ? (
          <Ionicons name="chevron-forward" size={16} color={highlight ? colors.bookanizerOrange : colors.textTertiary} />
        ) : null}
      </View>
      <Text style={[styles.value, highlight && styles.valueHighlight]}>
        {loading ? '...' : typeof value === 'number' ? value.toLocaleString() : value}
      </Text>
      {subline ? <Text style={styles.subline}>{subline}</Text> : null}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.card, highlight && styles.cardHighlight]}
        onPress={onPress}
        activeOpacity={0.75}
      >
        {inner}
      </TouchableOpacity>
    );
  }

  return <View style={styles.card}>{inner}</View>;
};

const CARD_WIDTH = 260;

export const dashboardMetricCardWidth = CARD_WIDTH;

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.md,
  },
  cardHighlight: {
    borderColor: colors.bookanizerOrange,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textSecondary,
    flex: 1,
  },
  labelHighlight: {
    color: colors.bookanizerOrange,
  },
  value: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  valueHighlight: {
    color: colors.bookanizerOrange,
  },
  subline: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
  },
});
