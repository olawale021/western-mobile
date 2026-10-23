import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Image, Modal, Pressable, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  // Opened from a shop on the Shops screen: ?vendor_id=&store=
  const params = useLocalSearchParams<{ vendor_id?: string; store?: string }>();
  const [shop, setShop] = useState<{ id: string; name: string } | null>(params.vendor_id ? { id: String(params.vendor_id), name: String(params.store || 'this shop') } : null);
  const [gallery, setGallery] = useState<{ name: string; images: string[] } | null>(null);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const load = useCallback(async () => { const r = await marketplaceAdminApi.products({ search, status: status === 'all' ? undefined : status, vendor_id: shop?.id, limit: PAGE, offset: (page - 1) * PAGE }); if (r.success && r.data) { setRows(r.data.items); setTotal(r.data.total); } setRefreshing(false); }, [search, status, page, shop]);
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
      {shop ? (
        <View style={styles.shopChip}>
          <Text style={styles.shopChipText} numberOfLines={1}>Products from {shop.name}</Text>
          <TouchableOpacity onPress={() => { setShop(null); setPage(1); router.setParams({ vendor_id: undefined, store: undefined } as any); }} hitSlop={8}>
            <Text style={styles.shopChipClear}>Show all</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <SearchBar value={search} onChange={(t) => { setSearch(t); setPage(1); }} placeholder="Search products" />
      <Chips options={[{ key: 'all', label: 'All' }, { key: 'boosted', label: 'Featured' }, { key: 'active', label: 'Active' }, { key: 'paused', label: 'Paused' }, { key: 'hidden', label: 'Hidden by admin' }]} value={status} onChange={(k) => { setStatus(k); setPage(1); }} />
      {!rows ? <Empty text="" loading /> : rows.length === 0 ? <Empty text="No products match" /> : rows.map((p) => (
        <Card key={p.product_id}>
          <View style={styles.head}>
            {p.cover_image ? (
              <TouchableOpacity onPress={() => setGallery({ name: p.name, images: p.images?.length ? p.images : [p.cover_image] })} activeOpacity={0.8}>
                <Image source={{ uri: p.cover_image }} style={styles.thumb} />
                {p.images?.length > 1 ? <View style={styles.countBadge}><Text style={styles.countText}>{p.images.length}</Text></View> : null}
              </TouchableOpacity>
            ) : <View style={styles.thumb} />}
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
      <Modal visible={!!gallery} transparent animationType="fade" onRequestClose={() => setGallery(null)} statusBarTranslucent>
        <Pressable style={[styles.viewer, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom + 12, 24) }]} onPress={() => setGallery(null)}>
          <Text style={styles.viewerTitle} numberOfLines={1}>{gallery?.name}{gallery && gallery.images.length > 1 ? ` · ${gallery.images.length} photos (swipe)` : ''}</Text>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
            {(gallery?.images || []).map((src, i) => (
              <Pressable key={src + i} style={{ width, alignItems: 'center' }}>
                <Image source={{ uri: src }} style={{ width: width - 32, height: width - 32 }} resizeMode="contain" />
              </Pressable>
            ))}
          </ScrollView>
          <Text style={styles.viewerHint}>Tap outside to close</Text>
        </Pressable>
      </Modal>
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.divider },
  countBadge: { position: 'absolute', right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', borderTopLeftRadius: 4, paddingHorizontal: 4 },
  countText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  shopChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, backgroundColor: colors.brandLight, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  shopChipText: { flex: 1, color: colors.brandText, fontWeight: '600', fontSize: fontSize.sm },
  shopChipClear: { color: colors.brandText, fontWeight: '700', fontSize: fontSize.sm },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', gap: spacing.md },
  viewerTitle: { color: '#fff', fontSize: fontSize.md, fontWeight: '700', paddingHorizontal: spacing.lg },
  viewerHint: { color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center' },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  muted: { fontSize: 12, color: colors.textSecondary },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
