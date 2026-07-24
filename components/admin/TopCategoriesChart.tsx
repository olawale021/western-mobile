import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface Category {
  name: string;
  count: number;
}

interface TopCategoriesChartProps {
  data: Category[] | null;
  loading?: boolean;
  title?: string;
}

const categoryBarColors = (colors: AppColors) => [
  colors.bookanizerOrange,
  colors.warning,
  colors.productBookanizer,
  colors.brandDark,
  colors.info,
];

export const TopCategoriesChart: React.FC<TopCategoriesChartProps> = ({
  data,
  loading,
  title = 'Top Categories',
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const COLORS = categoryBarColors(colors);

  const list = data ?? [];
  const max = Math.max(1, ...list.map((c) => c.count));

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>

      {loading && !list.length ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : !list.length ? (
        <View style={styles.loadingBox}>
          <Text style={styles.emptyText}>No data yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {list.map((cat, i) => {
            const widthPct = (cat.count / max) * 100;
            const color = COLORS[i % COLORS.length];
            return (
              <View key={cat.name} style={styles.row}>
                <Text style={styles.label} numberOfLines={1}>
                  {cat.name}
                </Text>
                <View style={styles.barContainer}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${widthPct}%`, backgroundColor: color },
                      ]}
                    />
                  </View>
                  <Text style={styles.value}>{cat.count}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  list: { gap: spacing.md },
  row: { gap: 6 },
  label: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  barContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  barTrack: {
    flex: 1,
    height: 10,
    backgroundColor: colors.divider,
    borderRadius: 5,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 5,
  },
  value: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
    minWidth: 40,
    textAlign: 'right',
  },
});
