import React from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminHeader } from '../AdminHeader';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';
import type { Tone } from '../../../services/marketplaceAdminApi';

export const MarketplaceShell: React.FC<{ title: string; refreshing?: boolean; onRefresh?: () => void; right?: React.ReactNode; children: React.ReactNode }> = ({ title, refreshing, onRefresh, right, children }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.bookanizerOrange} /> : undefined} keyboardShouldPersistTaps="handled">
        <View style={styles.titleRow}><Text style={styles.title}>{title}</Text>{right}</View>
        {children}
      </ScrollView>
    </View>
  );
};

export const Pill: React.FC<{ label: string; tone?: Tone }> = ({ label, tone = 'neutral' }) => {
  const { colors } = useTheme();
  const map: Record<Tone, [string, string]> = { success: [colors.successBg, colors.success], danger: [colors.dangerBg, colors.danger], warning: [colors.warningBg, colors.warning], orange: ['#FFF1EB', '#C2470F'], neutral: [colors.divider, colors.textSecondary] };
  const [bg, fg] = map[tone];
  return <View style={{ backgroundColor: bg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' }}><Text style={{ color: fg, fontSize: 11, fontWeight: '600' }}>{label}</Text></View>;
};

export const Card: React.FC<{ children: React.ReactNode; onPress?: () => void }> = ({ children, onPress }) => {
  const styles = useThemedStyles(createStyles);
  const Cmp: any = onPress ? TouchableOpacity : View;
  return <Cmp style={styles.card} onPress={onPress} activeOpacity={0.85}>{children}</Cmp>;
};

export const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.row}><Text style={styles.rowLabel}>{label}</Text>{typeof value === 'string' || typeof value === 'number' ? <Text style={styles.rowValue}>{value}</Text> : value}</View>;
};

export const SearchBar: React.FC<{ value: string; onChange: (t: string) => void; placeholder?: string }> = ({ value, onChange, placeholder }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.search}>
      <Ionicons name="search-outline" size={18} color={colors.textTertiary} />
      <TextInput style={styles.searchInput} value={value} onChangeText={onChange} placeholder={placeholder || 'Search'} placeholderTextColor={colors.textTertiary} autoCapitalize="none" />
      {!!value && <TouchableOpacity onPress={() => onChange('')}><Ionicons name="close-circle" size={18} color={colors.textTertiary} /></TouchableOpacity>}
    </View>
  );
};

export const Chips: React.FC<{ options: { key: string; label: string }[]; value: string; onChange: (k: string) => void }> = ({ options, value, onChange }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {options.map((o) => <TouchableOpacity key={o.key} style={[styles.chip, value === o.key && styles.chipActive]} onPress={() => onChange(o.key)}><Text style={[styles.chipText, value === o.key && styles.chipTextActive]}>{o.label}</Text></TouchableOpacity>)}
    </ScrollView>
  );
};

export const Btn: React.FC<{ title: string; onPress: () => void; tone?: 'primary' | 'outline' | 'danger'; loading?: boolean; disabled?: boolean; small?: boolean }> = ({ title, onPress, tone = 'primary', loading, disabled, small }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const bg = tone === 'primary' ? colors.bookanizerOrange : tone === 'danger' ? colors.danger : 'transparent';
  const fg = tone === 'outline' ? colors.textPrimary : colors.textInverse;
  return (
    <TouchableOpacity style={[styles.btn, small && styles.btnSmall, { backgroundColor: bg, borderColor: tone === 'outline' ? colors.border : bg }, (disabled || loading) && { opacity: 0.5 }]} onPress={onPress} disabled={disabled || loading}>
      {loading ? <ActivityIndicator size="small" color={fg} /> : <Text style={[styles.btnText, small && styles.btnTextSmall, { color: fg }]}>{title}</Text>}
    </TouchableOpacity>
  );
};

export const Empty: React.FC<{ text: string; loading?: boolean }> = ({ text, loading }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return <View style={styles.empty}>{loading ? <ActivityIndicator color={colors.bookanizerOrange} /> : <Text style={styles.emptyText}>{text}</Text>}</View>;
};

export const Pager: React.FC<{ page: number; pageSize: number; total: number; onChange: (p: number) => void }> = ({ page, pageSize, total, onChange }) => {
  const styles = useThemedStyles(createStyles);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <View style={styles.pager}>
      <Btn title="Previous" tone="outline" small disabled={page <= 1} onPress={() => onChange(page - 1)} />
      <Text style={styles.pagerText}>Page {page} of {pages}</Text>
      <Btn title="Next" tone="outline" small disabled={page >= pages} onPress={() => onChange(page + 1)} />
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rowLabel: { fontSize: fontSize.sm, color: colors.textSecondary },
  rowValue: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 8 },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: fontSize.md, paddingVertical: 2 },
  chips: { gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.bookanizerOrange, borderColor: colors.bookanizerOrange },
  chipText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.textInverse },
  btn: { paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 12 },
  btnText: { fontSize: fontSize.sm, fontWeight: '700' },
  btnTextSmall: { fontSize: 12 },
  empty: { paddingVertical: spacing.xxl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  pagerText: { fontSize: fontSize.sm, color: colors.textSecondary },
});
