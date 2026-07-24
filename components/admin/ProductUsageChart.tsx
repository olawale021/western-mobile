import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BookingsBreakdown } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface ProductUsageChartProps {
  data: BookingsBreakdown | null;
  loading?: boolean;
}

const polarToCartesian = (cx: number, cy: number, r: number, angle: number) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
};

const arcPath = (
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number
) => {
  const startOuter = polarToCartesian(cx, cy, rOuter, endAngle);
  const endOuter = polarToCartesian(cx, cy, rOuter, startAngle);
  const startInner = polarToCartesian(cx, cy, rInner, endAngle);
  const endInner = polarToCartesian(cx, cy, rInner, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 1 ${startInner.x} ${startInner.y}`,
    'Z',
  ].join(' ');
};

export const ProductUsageChart: React.FC<ProductUsageChartProps> = ({ data, loading }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 80;
  const rInner = 50;

  const categories = data?.categories ?? [];
  const total = categories.reduce((sum, c) => sum + c.count, 0);

  let cursor = 0;
  const slices = categories
    .filter((c) => c.count > 0)
    .map((c) => {
      const angle = total > 0 ? (c.count / total) * 360 : 0;
      const startAngle = cursor;
      const endAngle = cursor + angle;
      cursor = endAngle;
      return { ...c, startAngle, endAngle };
    });

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Bookings Breakdown</Text>
        {data && (
          <Text style={styles.totalText}>
            {data.total.toLocaleString()} total
          </Text>
        )}
      </View>

      {loading && !data ? (
        <View style={[styles.center, { height: size }]}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : !slices.length ? (
        <View style={[styles.center, { height: size }]}>
          <Text style={styles.emptyText}>No bookings yet</Text>
        </View>
      ) : (
        <View style={styles.center}>
          <Svg width={size} height={size}>
            {slices.map((s) => (
              <Path
                key={s.label}
                d={arcPath(cx, cy, rOuter, rInner, s.startAngle, s.endAngle)}
                fill={s.color}
              />
            ))}
          </Svg>
        </View>
      )}

      {!!categories.length && (
        <View style={styles.legend}>
          {categories.map((c) => (
            <View key={c.label} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: c.color }]} />
              <Text style={styles.legendText}>
                {c.label} <Text style={styles.legendPct}>({c.percentage}%)</Text>
              </Text>
            </View>
          ))}
        </View>
      )}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  totalText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: fontSize.xs,
    color: colors.textPrimary,
  },
  legendPct: {
    color: colors.textSecondary,
  },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
