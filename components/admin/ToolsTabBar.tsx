import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { router, usePathname } from 'expo-router';
import type { AppColors } from '../../constants/themes';
import { fontSize, radius, spacing } from '../../constants/theme';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const TABS: [string, string][] = [
  ['/(admin)/tools/qr', 'QR Code'],
  ['/(admin)/tools/leads', 'Leads Scraper'],
  ['/(admin)/tools/whatsapp-outreach', 'WhatsApp Outreach'],
];

export function ToolsTabBar() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const pathname = usePathname();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.rowContent}>
      {TABS.map(([path, label]) => {
        const active = pathname === path || (path.endsWith('whatsapp-outreach') && pathname.startsWith(path));
        return (
          <TouchableOpacity
            key={path}
            onPress={() => router.replace(path as any)}
            style={[styles.tab, active && { backgroundColor: colors.bookanizerOrange }]}
          >
            <Text style={[styles.tabText, active && { color: '#fff' }]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  row: { flexGrow: 0, marginBottom: spacing.md },
  rowContent: { gap: spacing.sm, paddingRight: spacing.md },
  tab: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  tabText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textSecondary },
});
