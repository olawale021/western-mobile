import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AdminHeader } from './AdminHeader';
import { fontSize, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

interface PlaceholderProps {
  title: string;
  description?: string;
}

export const PlaceholderScreen: React.FC<PlaceholderProps> = ({ title, description }) => {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {description ?? `${title} screen coming soon.`}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, flexGrow: 1 },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
});
