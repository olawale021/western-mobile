import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { MarketplaceShell, Card, Row, Pill, Chips, Btn, Empty, Pager, SearchBar } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi, naira, fmtDate } from '../../../services/marketplaceAdminApi';
import { fontSize } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useAuth } from '../../../contexts/AuthContext';

const PAGE = 20;

export default function AdminShopsScreen() {
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => { const r = await marketplaceAdminApi.shops({ search, status, limit: PAGE, offset: (page - 1) * PAGE }); if (r.success && r.data) { setRows(r.data.items); setTotal(r.data.total); } setRefreshing(false); }, [search, status, page]);
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [load]);

  const suspend = (s: any) => Alert.alert('Suspend shop', `Suspend ${s.store_name}? The seller will be notified.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Suspend', style: 'destructive', onPress: async () => { const r = await marketplaceAdminApi.setShopStatus(s.vendor_id, 'suspended', 'Suspended by admin'); if (!r.success) Alert.alert('Failed', r.message); else load(); } }]);
  const reopen = (s: any) => Alert.alert('Reopen shop', `Reopen ${s.store_name}?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Reopen', onPress: async () => { const r = await marketplaceAdminApi.setShopStatus(s.vendor_id, 'active'); if (!r.success) Alert.alert('Failed', r.message); else load(); } }]);

  return (
    <MarketplaceShell title="Shops" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <SearchBar value={search} onChange={(t) => { setSearch(t); setPage(1); }} placeholder="Search store name" />
      <Chips options={[{ key: 'all', label: 'All' }, { key: 'active', label: 'Active' }, { key: 'paused', label: 'Paused' }, { key: 'suspended', label: 'Suspended' }]} value={status} onChange={(k) => { setStatus(k); setPage(1); }} />
      {!rows ? <Empty text="" loading /> : rows.length === 0 ? <Empty text="No shops match" /> : rows.map((s) => (
        <Card key={s.shop_id}>
          <View style={styles.head}><Text style={styles.name}>{s.store_name}</Text><Pill label={`${s.status}${s.paused_reason ? ` · ${s.paused_reason}` : ''}`} tone={s.status === 'active' ? 'success' : s.status === 'paused' ? 'warning' : 'danger'} /></View>
          <Row label="Beautician" value={s.vendor?.business_name} /><Row label="Products" value={s.products_active} /><Row label="Orders" value={`${s.orders} · ${naira(s.gmv)}`} /><Row label="Missed orders" value={s.auto_decline_count} /><Row label="Opened" value={fmtDate(s.created_at)} />
          {(isSuperAdmin || isSupportAdmin) && (s.status === 'active' ? <Btn title="Suspend" tone="danger" small onPress={() => suspend(s)} /> : <Btn title="Reopen" tone="outline" small onPress={() => reopen(s)} />)}
        </Card>
      ))}
      <Pager page={page} pageSize={PAGE} total={total} onChange={setPage} />
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, flex: 1 },
});
