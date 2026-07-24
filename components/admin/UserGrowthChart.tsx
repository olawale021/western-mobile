import React, { useMemo } from 'react';
import { ActivityIndicator, Dimensions, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { UserGrowthPoint } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface UserGrowthChartProps {
  data: UserGrowthPoint[] | null;
  loading?: boolean;
  color?: string;
}

export const UserGrowthChart: React.FC<UserGrowthChartProps> = ({
  data,
  loading,
  color: colorProp,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = colorProp ?? colors.bookanizerOrange;

  const screenWidth = Dimensions.get('window').width;
  const cardPadding = spacing.lg;
  const chartWidth = screenWidth - cardPadding * 2 - spacing.lg * 2;
  const chartHeight = 180;

  const yLeftPad = 36;
  const xBottomPad = 24;
  const innerWidth = chartWidth - yLeftPad - 8;
  const innerHeight = chartHeight - xBottomPad - 12;

  const { points, maxValue, ticks } = useMemo(() => {
    const list = data ?? [];
    const max = Math.max(1, ...list.map((p) => p.users));
    const niceMax = niceCeil(max);
    const tickStep = niceMax / 4;
    return {
      points: list,
      maxValue: niceMax,
      ticks: [0, tickStep, tickStep * 2, tickStep * 3, niceMax],
    };
  }, [data]);

  const yToPixel = (v: number) => 12 + ((maxValue - v) / maxValue) * innerHeight;

  const xStep = points.length > 1 ? innerWidth / (points.length - 1) : 0;

  const linePath = points
    .map((p, i) => {
      const x = yLeftPad + i * xStep;
      const y = yToPixel(p.users);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  return (
    <View style={styles.card}>
      <Text style={styles.title}>User Growth</Text>

      {loading && !points.length ? (
        <View style={[styles.loadingBox, { height: chartHeight }]}>
          <ActivityIndicator color={color} />
        </View>
      ) : !points.length ? (
        <View style={[styles.loadingBox, { height: chartHeight }]}>
          <Text style={styles.emptyText}>No user growth data yet</Text>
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
                  {Math.round(tick)}
                </SvgText>
              </G>
            );
          })}

          <Path d={linePath} stroke={color} strokeWidth={2.5} fill="none" />

          {points.map((p, i) => {
            const x = yLeftPad + i * xStep;
            const y = yToPixel(p.users);
            return (
              <G key={`${p.date}-${i}`}>
                <Circle cx={x} cy={y} r={3.5} fill={color} />
                <SvgText
                  x={x}
                  y={chartHeight - 6}
                  fontSize={10}
                  fill={colors.textSecondary}
                  textAnchor="middle"
                >
                  {p.day}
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
