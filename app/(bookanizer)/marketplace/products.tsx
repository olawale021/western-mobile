import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Image } from 'react-native';
import { MarketplaceShell, Card, Row, Pill, Chips, Btn, Empty, Pager, SearchBar } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi, naira, boostLabel } from '../../../services/marketplaceAdminApi';
import { spacing, fontSize, radius } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useAuth } from '../../../contexts/AuthContext';

const PAGE = 20;

export default function AdminProductsScreen() {
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin, isSupportAdmin, isProductAdmin } = useAuth();
  const canBoost = isSuperAdmin || isProductAdmin;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => { const r = await marketplaceAdminApi.products({ search, status: status === 'all' ? undefined : status, limit: PAGE, offset: (page - 1) * PAGE }); if (r.success && r.data) { setRows(r.data.items); setTotal(r.data.total); } setRefreshing(false); }, [search, status, page]);
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [load]);

  const hide = (p: any) => Alert.prompt ? Alert.prompt('Hide product', `Hide "${p.name}"? Reason (optional):`, async (reason) => { const r = await marketplaceAdminApi.hideProduct(p.product_id, reason || undefined); if (!r.success) Alert.alert('Failed', r.message); else load(); })
    : Alert.alert('Hide product', `Hide "${p.name}" from the marketplace?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Hide', style: 'destructive', onPress: async () => { const r = await marketplaceAdminApi.hideProduct(p.product_id); if (!r.success) Alert.alert('Failed', r.message); else load(); } }]);
  const boost = (p: any) => {
    const run = async (days: number) => { const until = new Date(); until.setDate(until.getDate() + days); until.setHours(23, 59, 0, 0); const r = await marketplaceAdminApi.boostProduct(p.product_id, until.toISOString()); if (!r.success) Alert.alert('Failed', r.message); else load(); };
    Alert.alert('Boost product', `Feature "${p.name}" on the marketplace home and rank it first in Recommended. For how long?`, [
      { text: 'Cancel', style: 'cancel' }, { text: '1 week', onPress: () => run(7) }, { text: '2 weeks', onPress: () => run(14) }, { text: '30 days', onPress: () => run(30) },
    ]);
  };
  const unboost = (p: any) => Alert.alert('Stop featuring', `Stop featuring "${p.name}"? It drops back to its normal place in search.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Unboost', onPress: async () => { const r = await marketplaceAdminApi.unboostProduct(p.product_id); if (!r.success) Alert.alert('Failed', r.message); else load(); } }]);
  const restore = (p: any) => Alert.alert('Restore product', `Restore "${p.name}"?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Restore', onPress: async () => { const r = await marketplaceAdminApi.restoreProduct(p.product_id); if (!r.success) Alert.alert('Failed', r.message); else load(); } }]);

  return (
    <MarketplaceShell title="Products" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <SearchBar value={search} onChange={(t) => { setSearch(t); setPage(1); }} placeholder="Search products" />
      <Chips options={[{ key: 'all', label: 'All' }, { key: 'boosted', label: 'Featured' }, { key: 'active', label: 'Active' }, { key: 'paused', label: 'Paused' }, { key: 'hidden', label: 'Hidden by admin' }]} value={status} onChange={(k) => { setStatus(k); setPage(1); }} />
      {!rows ? <Empty text="" loading /> : rows.length === 0 ? <Empty text="No products match" /> : rows.map((p) => (
        <Card key={p.product_id}>
          <View style={styles.head}>
            {p.cover_image ? <Image source={{ uri: p.cover_image }} style={styles.thumb} /> : <View style={styles.thumb} />}
            <View style={{ flex: 1 }}><Text style={styles.name}>{p.name}</Text><Text style={styles.muted}>{p.store_name || p.vendor_name} · {p.category_name}</Text></View>
            {p.admin_hidden ? <Pill label="Hidden" tone="danger" /> : p.status === 'active' ? <Pill label="Active" tone="success" /> : <Pill label={p.status} />}
          </View>
          <Row label="Price" value={naira(p.price)} /><Row label="Stock" value={`${p.stock_qty - p.reserved_qty} available · ${p.sold_count} sold`} />
          {p.admin_hidden_reason ? <Text style={styles.muted}>{p.admin_hidden_reason}</Text> : null}
          {p.is_boosted ? <Pill label={boostLabel(p)} tone="orange" /> : null}
          <View style={styles.actions}>
            {canBoost && !p.admin_hidden && p.status === 'active' && (p.is_boosted ? <Btn title="Unboost" tone="outline" small onPress={() => unboost(p)} /> : <Btn title="Boost" small onPress={() => boost(p)} />)}
            {(isSuperAdmin || isSupportAdmin) && (p.admin_hidden ? <Btn title="Restore" tone="outline" small onPress={() => restore(p)} /> : <Btn title="Unpublish" tone="danger" small onPress={() => hide(p)} />)}
          </View>
        </Card>
      ))}
      <Pager page={page} pageSize={PAGE} total={total} onChange={setPage} />
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.divider },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  muted: { fontSize: 12, color: colors.textSecondary },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
