import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface UserActivityCardProps {
  iosUsers: number;
  androidUsers: number;
  loading?: boolean;
}

export const UserActivityCard: React.FC<UserActivityCardProps> = ({
  iosUsers,
  androidUsers,
  loading,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const total = iosUsers + androidUsers;
  const iosPct = total > 0 ? iosUsers / total : 0;
  const androidPct = total > 0 ? androidUsers / total : 0;

  const size = 160;
  const stroke = 28;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const iosLen = circumference * iosPct;
  const androidLen = circumference * androidPct;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>User Activity</Text>
      {loading && total === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : total === 0 ? (
        <Text style={styles.empty}>No device data yet</Text>
      ) : (
        <>
          <View style={styles.chartWrap}>
            <Svg width={size} height={size}>
              <Circle
                cx={cx}
                cy={cy}
                r={r}
                stroke={colors.border}
                strokeWidth={stroke}
                fill="none"
              />
              {iosLen > 0 && (
                <Circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  stroke="#8B4513"
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${iosLen} ${circumference}`}
                  strokeLinecap="butt"
                  rotation={-90}
                  origin={`${cx}, ${cy}`}
                />
              )}
              {androidLen > 0 && (
                <Circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  stroke={colors.bookanizerOrange}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${androidLen} ${circumference}`}
                  strokeDashoffset={-iosLen}
                  strokeLinecap="butt"
                  rotation={-90}
                  origin={`${cx}, ${cy}`}
                />
              )}
            </Svg>
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: '#8B4513' }]} />
              <Text style={styles.legendLabel}>iOS</Text>
              <Text style={styles.legendValue}>{iosUsers.toLocaleString()}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.bookanizerOrange }]} />
              <Text style={styles.legendLabel}>Android</Text>
              <Text style={styles.legendValue}>{androidUsers.toLocaleString()}</Text>
            </View>
          </View>
        </>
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
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  center: {
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  chartWrap: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  legendValue: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
