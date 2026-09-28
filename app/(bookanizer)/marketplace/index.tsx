import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { MarketplaceShell, Card, Row } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi, naira, STATUS_LABEL } from '../../../services/marketplaceAdminApi';
import { spacing, fontSize } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';

export default function MarketplaceOverviewScreen() {
  const styles = useThemedStyles(createStyles);
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => { const r = await marketplaceAdminApi.overview(); if (r.success) setData(r.data); setRefreshing(false); }, []);
  useEffect(() => { load(); }, [load]);

  const links = [
    { label: 'Disputes', sub: `${data?.open_disputes ?? '—'} open`, path: '/marketplace/disputes' },
    { label: 'Orders', sub: `${data?.orders_total ?? '—'} total`, path: '/marketplace/orders' },
    { label: 'Products', sub: data ? `${data.products.active} live · ${data.products.hidden} hidden` : '—', path: '/marketplace/products' },
    { label: 'Shops', sub: data ? `${data.shops.active} active · ${data.shops.suspended} suspended` : '—', path: '/marketplace/shops' },
    { label: 'Categories', sub: 'Manage the browse list', path: '/marketplace/categories' },
    { label: 'Featured banner', sub: 'Banner copy and boosted products', path: '/marketplace/featured' },
  ];

  return (
    <MarketplaceShell title="Marketplace" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <View style={styles.grid}>
        <StatGridCard label="GMV this month" value={data ? naira(data.gmv_month) : '—'} subline={data ? `${naira(data.gmv)} all time` : undefined} style={styles.half} />
        <StatGridCard label="Commission" value={data ? naira(data.commission_month) : '—'} subline={data ? `${naira(data.commission)} all time` : undefined} sublineTone="positive" style={styles.half} />
        <StatGridCard label="Active shops" value={data?.shops.active ?? '—'} subline={data ? `${data.shops.total} in total` : undefined} style={styles.half} />
        <StatGridCard label="Open disputes" value={data?.open_disputes ?? '—'} sublineTone={data?.open_disputes ? 'negative' : 'neutral'} onPress={() => router.push('/marketplace/disputes' as any)} style={styles.half} />
      </View>
      <Text style={styles.section}>Orders by status</Text>
      <Card>
        {data && Object.entries(data.orders_by_status as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([s, n]) => <Row key={s} label={STATUS_LABEL[s] || s} value={n} />)}
        {data && Object.keys(data.orders_by_status).length === 0 && <Text style={styles.muted}>No orders yet</Text>}
      </Card>
      <Text style={styles.section}>Manage</Text>
      {links.map((l) => (
        <Card key={l.path} onPress={() => router.push(l.path as any)}>
          <Text style={styles.linkTitle}>{l.label}</Text>
          <Text style={styles.muted}>{l.sub}</Text>
        </Card>
      ))}
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  half: { width: '48%' },
  section: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm },
  linkTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  muted: { fontSize: fontSize.sm, color: colors.textSecondary },
});
