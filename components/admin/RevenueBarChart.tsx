import React, { useMemo } from 'react';
import { ActivityIndicator, Dimensions, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { RevenuePoint } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface RevenueBarChartProps {
  data: RevenuePoint[] | null;
  loading?: boolean;
  title?: string;
  color?: string;
}

export const RevenueBarChart: React.FC<RevenueBarChartProps> = ({
  data,
  loading,
  title = 'Revenue',
  color: colorProp,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = colorProp ?? colors.bookanizerOrange;

  const screenWidth = Dimensions.get('window').width;
  const cardPadding = spacing.lg;
  const chartWidth = screenWidth - cardPadding * 2 - spacing.lg * 2;
  const chartHeight = 220;

  const yLeftPad = 50;
  const xBottomPad = 24;
  const innerWidth = chartWidth - yLeftPad - 8;
  const innerHeight = chartHeight - xBottomPad - 12;

  const { points, maxValue, ticks } = useMemo(() => {
    const list = data ?? [];
    const max = Math.max(1, ...list.map((p) => p.amount));
    const niceMax = niceCeil(max);
    const tickStep = niceMax / 5;
    return {
      points: list,
      maxValue: niceMax,
      ticks: [0, tickStep, tickStep * 2, tickStep * 3, tickStep * 4, niceMax],
    };
  }, [data]);

  const yToPixel = (v: number) => 12 + ((maxValue - v) / maxValue) * innerHeight;
  const zeroY = yToPixel(0);

  const groupWidth = points.length > 0 ? innerWidth / points.length : innerWidth;
  const barWidth = Math.max(6, Math.min(20, groupWidth * 0.5));

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>

      {loading && !points.length ? (
        <View style={[styles.loadingBox, { height: chartHeight }]}>
          <ActivityIndicator color={color} />
        </View>
      ) : !points.length ? (
        <View style={[styles.loadingBox, { height: chartHeight }]}>
          <Text style={styles.emptyText}>No revenue data yet</Text>
        </View>
      ) : (
        <Svg width={chartWidth} height={chartHeight}>
          {ticks.map((tick) => {
            const y = yToPixel(tick);
            return (
              <G key={tick}>
                <Line
                  x1={yLeftPad}
                  x2={chartWidth - 8}
                  y1={y}
                  y2={y}
                  stroke={colors.divider}
                  strokeDasharray="3 3"
                />
                <SvgText
                  x={yLeftPad - 6}
                  y={y + 4}
                  fontSize={9}
                  fill={colors.textSecondary}
                  textAnchor="end"
                >
                  {formatTick(tick)}
                </SvgText>
              </G>
            );
          })}

          {points.map((d, i) => {
            const groupX = yLeftPad + i * groupWidth + groupWidth / 2;
            const barX = groupX - barWidth / 2;
            const barY = yToPixel(d.amount);
            const barHeight = zeroY - barY;

            return (
              <G key={`${d.date}-${i}`}>
                <Rect
                  x={barX}
                  y={barY}
                  width={barWidth}
                  height={Math.max(0, barHeight)}
                  fill={color}
                  rx={3}
                />
                <SvgText
                  x={groupX}
                  y={chartHeight - 6}
                  fontSize={10}
                  fill={colors.textSecondary}
                  textAnchor="middle"
                >
                  {d.day}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
};

function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / Math.pow(10, exponent);
  let niceFraction: number;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * Math.pow(10, exponent);
}

function formatTick(value: number): string {
  if (value === 0) return '0';
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  loadingBox: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
