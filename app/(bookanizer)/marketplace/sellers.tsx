import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { router } from 'expo-router';
import { MarketplaceShell, Card, Row, Pill, Chips, SearchBar } from '../../../components/admin/marketplace/MarketplaceShell';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { SkeletonBlock } from '../../../components/shared/Skeleton';
import { adminApi } from '../../../services/api';
import { fmtDate } from '../../../services/marketplaceAdminApi';
import type { VendorRow, VendorStats } from '../../../types/global';
import { fontSize, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';

/**
 * Everyone who sells: shop-only "Join Marketplace" accounts (account_type
 * 'seller') plus beauticians who also run a shop. The Beauticians list never
 * shows shop-only accounts. Tapping a seller opens the shared vendor detail screen.
 */
const SEGMENTS = [
  { key: '', label: 'All' },
  { key: 'active_status', label: 'Active' },
  { key: 'pending', label: 'Pending' },
  { key: 'verified', label: 'Verified' },
  { key: 'unverified', label: 'Not verified' },
];

export default function AdminSellersScreen() {
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState('');
  const [rows, setRows] = useState<VendorRow[] | null>(null);
  const [stats, setStats] = useState<VendorStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, st] = await Promise.all([
        adminApi.getVendors({ account_type: 'sellers', sort: 'newest', search: search.trim(), segment }),
        adminApi.getVendorStats('sellers'),
      ]);
      if (list.success) { setRows(list.data || []); setError(null); } else { setRows([]); setError(list.message || 'Could not load sellers'); }
      if (st.success && st.data) setStats(st.data);
    } catch (err: any) {
      setRows([]);
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setRefreshing(false);
    }
  }, [search, segment]);

  useEffect(() => { setRows(null); const t = setTimeout(load, 350); return () => clearTimeout(t); }, [load]);

  return (
    <MarketplaceShell title="Sellers" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <Text style={styles.intro}>Everyone who sells products: shop-only accounts from “Join Marketplace” and beauticians who also run a shop.</Text>

      <View style={styles.grid}>
        <StatGridCard label="Total sellers" value={stats?.totalVendors ?? 0} onPress={() => setSegment('')} active={segment === ''} />
        <StatGridCard label="Active" value={stats?.activeVendors ?? 0} accent="green" onPress={() => setSegment('active_status')} active={segment === 'active_status'} />
      </View>
      <View style={styles.grid}>
        <StatGridCard label="Pending" value={stats?.pendingApproval ?? 0} accent="yellow" onPress={() => setSegment('pending')} active={segment === 'pending'} />
        <StatGridCard label="New (30 days)" value={stats?.newVendors30d ?? 0} />
      </View>

      <SearchBar value={search} onChange={setSearch} placeholder="Search store, business or owner name" />
      <Chips options={SEGMENTS} value={segment} onChange={setSegment} />

      {error && <Text style={styles.error}>{error}</Text>}

      {rows === null ? (
        [0, 1, 2].map((i) => (
          <Card key={i}>
            <View style={styles.head}>
              <SkeletonBlock width={40} height={40} borderRadius={20} />
              <View style={{ flex: 1, gap: 6 }}><SkeletonBlock width="60%" height={14} /><SkeletonBlock width="40%" height={12} /></View>
            </View>
            <SkeletonBlock width="80%" height={12} />
            <SkeletonBlock width="50%" height={12} />
          </Card>
        ))
      ) : rows.length === 0 ? (
        <Text style={styles.empty}>{search || segment ? 'No sellers match.' : 'No marketplace sellers yet.'}</Text>
      ) : rows.map((r) => (
        <Card key={r.vendor_id} onPress={() => router.push({ pathname: '/(bookanizer)/beauticians/[id]', params: { id: r.vendor_id } })}>
          <View style={styles.head}>
            {r.profile_picture
              ? <Image source={{ uri: r.profile_picture }} style={styles.avatar} />
              : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{(r.shop_name || r.business_name || 'S').charAt(0).toUpperCase()}</Text></View>}
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{r.shop_name || r.business_name}</Text>
              <Text style={styles.sub} numberOfLines={1}>{r.name} · {r.account_type === 'seller' ? 'Shop only' : 'Beautician + shop'}</Text>
            </View>
            <Pill label={r.status} tone={r.status === 'active' ? 'success' : r.status === 'pending' ? 'warning' : 'danger'} />
          </View>
          <Row label="Shop" value={r.shop_status ? r.shop_status : 'Not set up'} />
          <Row label="Products" value={`${r.active_product_count ?? 0} live${(r.product_count ?? 0) > (r.active_product_count ?? 0) ? ` · ${r.product_count} total` : ''}`} />
          <Row label="Verified" value={r.verified_status ? 'Yes ✓' : 'No'} />
          {!!r.email && <Row label="Email" value={r.email} />}
          {!!r.phone_number && <Row label="Phone" value={r.phone_number} />}
          <Row label="Joined" value={r.date_joined ? fmtDate(r.date_joined) : '—'} />
        </Card>
      ))}
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  intro: { fontSize: fontSize.sm, color: colors.textSecondary },
  grid: { flexDirection: 'row', gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  avatarFallback: { backgroundColor: colors.brandLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.bookanizerOrange, fontWeight: '800', fontSize: fontSize.md },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: fontSize.xs, color: colors.textSecondary },
  error: { fontSize: fontSize.sm, color: colors.danger },
  empty: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.xl },
});
