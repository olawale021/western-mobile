import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, Alert, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MarketplaceShell, Card, Row, Pill, Chips, Btn, Empty, Pager, SearchBar } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi, naira, fmtDate, STATUS_LABEL, statusTone } from '../../../services/marketplaceAdminApi';
import { spacing, fontSize, radius } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';

const PAGE = 20;
const CHIPS = ['all', 'paid', 'accepted', 'preparing', 'shipped', 'delivered', 'disputed', 'completed', 'refunded'].map((k) => ({ key: k, label: k === 'all' ? 'All' : STATUS_LABEL[k] }));

export default function AdminOrdersScreen() {
  const { colors } = useTheme();
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [detail, setDetail] = useState<any | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => { const r = await marketplaceAdminApi.orders({ search, status, limit: PAGE, offset: (page - 1) * PAGE }); if (r.success && r.data) { setRows(r.data.items); setTotal(r.data.total); } setRefreshing(false); }, [search, status, page]);
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [load]);

  const open = async (id: string) => { const r = await marketplaceAdminApi.order(id); if (r.success) { setDetail(r.data); setReason(''); } };
  const forceCancel = () => {
    if (!detail || reason.trim().length < 3) { Alert.alert('Reason', 'Give a reason for the audit log.'); return; }
    Alert.alert('Cancel and refund', `Refund ${naira(detail.order.total)} to the client wallet?`, [{ text: 'Back', style: 'cancel' }, { text: 'Cancel order', style: 'destructive', onPress: async () => {
      setBusy(true); const r = await marketplaceAdminApi.forceCancel(detail.order.order_id, reason); setBusy(false);
      if (!r.success) { Alert.alert('Failed', r.message); return; }
      open(detail.order.order_id); load();
    } }]);
  };
  const o = detail?.order;

  return (
    <MarketplaceShell title="Orders" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <SearchBar value={search} onChange={(t) => { setSearch(t); setPage(1); }} placeholder="Order number (BO-1001)" />
      <Chips options={CHIPS} value={status} onChange={(k) => { setStatus(k); setPage(1); }} />
      {!rows ? <Empty text="" loading /> : rows.length === 0 ? <Empty text="No orders match" /> : rows.map((r) => (
        <Card key={r.order_id} onPress={() => open(r.order_id)}>
          <View style={styles.head}><Text style={styles.orderNo}>{r.order_number}</Text><Pill label={STATUS_LABEL[r.status] || r.status} tone={statusTone(r.status)} /></View>
          <Row label="Client" value={r.client_name} /><Row label="Seller" value={r.vendor_name} /><Row label="Items" value={`${r.item_count} · ${r.items_preview?.join(', ')}`} /><Row label="Total" value={naira(r.total)} /><Row label="Placed" value={fmtDate(r.created_at)} />
        </Card>
      ))}
      <Pager page={page} pageSize={PAGE} total={total} onChange={setPage} />

      <Modal visible={!!detail} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}><Text style={styles.sheetTitle}>Order {o?.order_number}</Text><TouchableOpacity onPress={() => setDetail(null)}><Ionicons name="close-circle-outline" size={24} color={colors.textSecondary} /></TouchableOpacity></View>
            <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled">
              {detail && (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><Pill label={STATUS_LABEL[o.status]} tone={statusTone(o.status)} /><Pill label={o.payment_status} tone={o.payment_status === 'paid' ? 'success' : 'danger'} /><Pill label={o.fulfilment_type} /><Pill label={o.payment_method} /></View>
                  <Row label="Client" value={`${detail.client?.full_name} · ${detail.client?.phone_number || ''}`} />
                  <Row label="Seller" value={detail.vendor?.vendor_shops?.store_name || detail.vendor?.business_name} />
                  {o.shipping_address && <Row label="Address" value={`${o.shipping_address.address}, ${o.shipping_address.city}`} />}
                  <Text style={styles.label}>Items</Text>
                  {detail.items.map((it: any) => <Row key={it.order_item_id} label={`${it.product_name} × ${it.quantity}`} value={naira(it.line_total)} />)}
                  <Row label="Subtotal" value={naira(o.subtotal)} /><Row label="Discount" value={`-${naira(o.discount_amount)}`} /><Row label="Delivery" value={naira(o.delivery_fee)} /><Row label="Commission" value={naira(o.commission_fee)} /><Row label="Total paid" value={naira(o.total)} /><Row label="Vendor payout" value={naira(o.vendor_payout)} />
                  {Number(o.refund_amount) > 0 && <Row label="Refunded" value={naira(o.refund_amount)} />}
                  <Text style={styles.label}>Timeline</Text>
                  {detail.events.map((e: any) => <Text key={e.event_id} style={styles.event}>{STATUS_LABEL[e.to_status] || e.to_status} · {e.actor_type} · {fmtDate(e.created_at)}{e.note ? `\n${e.note}` : ''}</Text>)}
                  <Text style={styles.label}>Money movements</Text>
                  {detail.wallet_transactions.length === 0 && <Text style={styles.event}>None</Text>}
                  {detail.wallet_transactions.map((t: any) => <Text key={t.transaction_id} style={styles.event}>{t.user_type} {t.transaction_type} {naira(t.amount)} · {fmtDate(t.created_at)}</Text>)}
                  {(isSuperAdmin || isSupportAdmin) && ['paid', 'accepted', 'preparing', 'ready', 'shipped', 'delivered'].includes(o.status) && (
                    <>
                      <Text style={styles.label}>Force cancel and refund</Text>
                      <TextInput style={styles.input} placeholder="Reason (audit log)" placeholderTextColor={colors.textTertiary} value={reason} onChangeText={setReason} />
                      <Btn title="Cancel & refund" tone="danger" onPress={forceCancel} loading={busy} />
                    </>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNo: { fontSize: fontSize.md, fontWeight: '700', color: colors.bookanizerOrange },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  sheetTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  label: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm },
  event: { fontSize: 12, color: colors.textSecondary, paddingVertical: 2 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.sm, color: colors.textPrimary, fontSize: fontSize.sm, backgroundColor: colors.background },
});
