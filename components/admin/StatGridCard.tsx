import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

export type StatAccent = 'none' | 'yellow' | 'green' | 'red';

interface StatGridCardProps {
  label: string;
  value: string | number;
  subline?: string;
  sublineTone?: 'neutral' | 'positive' | 'negative';
  accent?: StatAccent;
  /** When provided, the card becomes a tappable filter pill. */
  onPress?: () => void;
  /** Highlights the card to indicate it is the active filter. */
  active?: boolean;
  style?: ViewStyle;
}

const accentBorder = (accent: StatAccent, colors: AppColors) => {
  switch (accent) {
    case 'yellow':
      return colors.brand;
    case 'green':
      return colors.success;
    case 'red':
      return colors.danger;
    default:
      return colors.border;
  }
};

const sublineColor = (
  tone: 'neutral' | 'positive' | 'negative',
  colors: AppColors
) => {
  if (tone === 'positive') return colors.success;
  if (tone === 'negative') return colors.danger;
  return colors.textSecondary;
};

export const StatGridCard: React.FC<StatGridCardProps> = ({
  label,
  value,
  subline,
  sublineTone = 'neutral',
  accent = 'none',
  onPress,
  active = false,
  style,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const content = (
    <>
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
      <Text style={[styles.value, active && styles.valueActive]}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </Text>
      {subline ? (
        <Text style={[styles.subline, { color: sublineColor(sublineTone, colors) }]}>
          {subline}
        </Text>
      ) : null}
    </>
  );

  const borderColor = active ? colors.bookanizerOrange : accentBorder(accent, colors);
  const cardStyle = [
    styles.card,
    {
      borderColor,
      borderWidth: active ? 2 : 1,
      backgroundColor: active ? colors.brandLight : colors.surface,
    },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity style={cardStyle} onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{content}</View>;
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    minHeight: 96,
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  labelActive: {
    color: colors.bookanizerOrange,
  },
  value: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  valueActive: {
    color: colors.bookanizerOrange,
  },
  subline: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    marginTop: 4,
  },
});
