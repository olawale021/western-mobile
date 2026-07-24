import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const BOOKANIZER_LOGO = require('../../assets/bookanizer-logo.png');

interface ProductCardProps {
  name: string;
  activeUsers: number | null;
  loading?: boolean;
  bgColor?: string;
  logoSource?: ImageSourcePropType;
  onViewDashboard?: () => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  name,
  activeUsers,
  loading,
  bgColor: bgColorProp,
  logoSource = BOOKANIZER_LOGO,
  onViewDashboard,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const bgColor = bgColorProp ?? colors.productBookanizer;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.card, { backgroundColor: bgColor }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.value}>
              {loading ? '...' : (activeUsers ?? 0).toLocaleString()}
            </Text>
            <Text style={styles.label}>Active Users</Text>
          </View>
          <Image
            source={logoSource}
            style={styles.iconImage}
            resizeMode="contain"
            accessibilityLabel={`${name} logo`}
          />
        </View>
      </View>
      <TouchableOpacity style={styles.button} onPress={onViewDashboard} activeOpacity={0.7}>
        <Text style={styles.buttonText}>View Dashboard</Text>
      </TouchableOpacity>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  wrapper: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  card: {
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  name: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  label: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  iconImage: {
    width: 48,
    height: 48,
  },
  button: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  buttonText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: fontSize.sm,
  },
});
