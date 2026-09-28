import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MarketplaceShell, Card, Pill, Btn, Empty } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi } from '../../../services/marketplaceAdminApi';
import { spacing, fontSize, radius } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';

export default function AdminCategoriesScreen() {
  const { colors } = useTheme();
  const { isSuperAdmin } = useAuth();
  const styles = useThemedStyles(createStyles);
  const [rows, setRows] = useState<any[] | null>(null);
  const [name, setName] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => { const r = await marketplaceAdminApi.categories(); if (r.success && r.data) setRows(r.data); setRefreshing(false); }, []);
  useEffect(() => { load(); }, [load]);

  const create = async () => { if (name.trim().length < 2) return; const r = await marketplaceAdminApi.createCategory(name.trim()); if (!r.success) Alert.alert('Failed', r.message); else { setName(''); load(); } };
  const toggle = async (c: any) => { const r = await marketplaceAdminApi.updateCategory(c.category_id, { is_active: !c.is_active }); if (!r.success) Alert.alert('Failed', r.message); else load(); };
  const move = async (i: number, dir: -1 | 1) => { if (!rows) return; const next = [...rows]; const j = i + dir; if (j < 0 || j >= next.length) return; [next[i], next[j]] = [next[j], next[i]]; setRows(next); const r = await marketplaceAdminApi.reorderCategories(next.map((c) => c.category_id)); if (!r.success) { Alert.alert('Failed', r.message); load(); } };

  return (
    <MarketplaceShell title="Categories" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      {isSuperAdmin && (
        <View style={styles.addRow}>
          <TextInput style={styles.input} placeholder="New category name" placeholderTextColor={colors.textTertiary} value={name} onChangeText={setName} onSubmitEditing={create} />
          <Btn title="Add" onPress={create} disabled={name.trim().length < 2} />
        </View>
      )}
      {!rows ? <Empty text="" loading /> : rows.map((c, i) => (
        <Card key={c.category_id}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}><Text style={styles.name}>{c.name}</Text><Text style={styles.muted}>{c.slug} · {c.product_count} product{c.product_count === 1 ? '' : 's'}</Text></View>
            <Pill label={c.is_active ? 'Active' : 'Disabled'} tone={c.is_active ? 'success' : 'neutral'} />
          </View>
          {isSuperAdmin && (
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => move(i, -1)} disabled={i === 0} style={styles.iconBtn}><Ionicons name="chevron-up" size={18} color={i === 0 ? colors.textTertiary : colors.textPrimary} /></TouchableOpacity>
              <TouchableOpacity onPress={() => move(i, 1)} disabled={i === rows.length - 1} style={styles.iconBtn}><Ionicons name="chevron-down" size={18} color={i === rows.length - 1 ? colors.textTertiary : colors.textPrimary} /></TouchableOpacity>
              <View style={{ flex: 1 }} />
              <Btn title={c.is_active ? 'Disable' : 'Enable'} tone="outline" small onPress={() => toggle(c)} />
            </View>
          )}
        </Card>
      ))}
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  addRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.sm, color: colors.textPrimary, fontSize: fontSize.sm, backgroundColor: colors.surface },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  muted: { fontSize: 12, color: colors.textSecondary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  iconBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
