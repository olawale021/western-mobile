import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MostBookedService } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface MostBookedServicesChartProps {
  data: MostBookedService[] | null;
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

export const MostBookedServicesChart: React.FC<MostBookedServicesChartProps> = ({
  data,
  loading,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 75;
  const rInner = 48;

  const list = data ?? [];
  const total = list.reduce((sum, s) => sum + s.bookings, 0);

  let cursor = 0;
  const slices = list
    .filter((s) => s.bookings > 0)
    .map((s) => {
      const angle = total > 0 ? (s.bookings / total) * 360 : 0;
      const startAngle = cursor;
      const endAngle = cursor + angle;
      cursor = endAngle;
      return { ...s, startAngle, endAngle };
    });

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Most booked services all time</Text>

      {loading && !list.length ? (
        <View style={[styles.center, { height: size }]}>
          <ActivityIndicator color={colors.bookanizerOrange} />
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
                key={s.name}
                d={arcPath(cx, cy, rOuter, rInner, s.startAngle, s.endAngle)}
                fill={s.color}
              />
            ))}
          </Svg>
        </View>
      )}

      {!!list.length && (
        <View style={styles.legend}>
          {list.map((s) => (
            <View key={s.name} style={styles.legendItem}>
              <Text style={styles.legendName} numberOfLines={1}>
                {s.name}
              </Text>
              <View style={styles.legendValueRow}>
                <View style={[styles.dot, { backgroundColor: s.color }]} />
                <Text style={styles.legendValue}>
                  {s.bookings} <Text style={styles.legendValueLabel}>Bookings</Text>
                </Text>
              </View>
            </View>
          ))}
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
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  legend: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: spacing.lg,
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  legendItem: {
    alignItems: 'center',
    gap: 4,
  },
  legendName: {
    fontSize: fontSize.xs,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  legendValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendValue: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  legendValueLabel: {
    fontWeight: '500',
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
});
