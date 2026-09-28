import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, Alert, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MarketplaceShell, Card, Row, Pill, Chips, Btn, Empty, Pager } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi, naira, fmtDate } from '../../../services/marketplaceAdminApi';
import { spacing, fontSize, radius } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

const REASON: Record<string, string> = { not_received: 'Not received', damaged: 'Damaged', wrong_item: 'Wrong item', other: 'Other' };
const PAGE = 20;

export default function DisputesScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<any[] | null>(null);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [active, setActive] = useState<any | null>(null);
  const [resolution, setResolution] = useState<'refund' | 'partial' | 'release'>('refund');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => { const r = await marketplaceAdminApi.disputes({ status, limit: PAGE, offset: (page - 1) * PAGE }); if (r.success && r.data) { setRows(r.data.items); setTotal(r.data.total); } setRefreshing(false); }, [status, page]);
  useEffect(() => { load(); }, [load]);

  const resolve = () => {
    if (!active) return;
    if (resolution === 'partial' && !(Number(amount) > 0 && Number(amount) < Number(active.order?.total))) { Alert.alert('Amount', 'Enter a partial amount below the order total.'); return; }
    const msg = resolution === 'release' ? 'Release the full payout to the seller?' : resolution === 'refund' ? 'Refund the full amount to the client wallet?' : `Refund ${naira(amount)} to the client and release the rest to the seller?`;
    Alert.alert('Apply resolution', msg, [{ text: 'Cancel', style: 'cancel' }, { text: 'Apply', style: resolution === 'release' ? 'default' : 'destructive', onPress: async () => {
      setBusy(true);
      const r = await marketplaceAdminApi.resolveDispute(active.dispute_id, { resolution, note: note || null, refund_amount: resolution === 'partial' ? Number(amount) : undefined });
      setBusy(false);
      if (!r.success) { Alert.alert('Could not resolve', r.message); return; }
      setActive(null); setNote(''); setAmount(''); load();
    } }]);
  };

  return (
    <MarketplaceShell title="Disputes" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <Chips options={[{ key: 'open', label: 'Open' }, { key: 'resolved', label: 'Resolved' }, { key: 'all', label: 'All' }]} value={status} onChange={(k) => { setStatus(k); setPage(1); }} />
      {!rows ? <Empty text="" loading /> : rows.length === 0 ? <Empty text="No disputes here" /> : rows.map((d) => (
        <Card key={d.dispute_id} onPress={() => { setActive(d); setResolution('refund'); setAmount(''); setNote(''); }}>
          <View style={styles.head}><Text style={styles.orderNo}>{d.order?.order_number}</Text><Pill label={d.status === 'open' ? 'Open' : d.status.replace('resolved_', 'Resolved · ')} tone={d.status === 'open' ? 'danger' : 'success'} /></View>
          <Row label="Client" value={d.client_name} /><Row label="Seller" value={d.vendor_name} /><Row label="Reason" value={REASON[d.reason] || d.reason} /><Row label="Order total" value={naira(d.order?.total)} /><Row label="Opened" value={fmtDate(d.created_at)} />
          {d.refund_amount ? <Row label="Refunded" value={naira(d.refund_amount)} /> : null}
        </Card>
      ))}
      <Pager page={page} pageSize={PAGE} total={total} onChange={setPage} />

      <Modal visible={!!active} transparent animationType="slide" onRequestClose={() => setActive(null)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}><Text style={styles.sheetTitle}>Dispute on {active?.order?.order_number}</Text><TouchableOpacity onPress={() => setActive(null)}><Ionicons name="close-circle-outline" size={24} color={colors.textSecondary} /></TouchableOpacity></View>
            <ScrollView style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled">
              {active && (
                <View style={{ gap: 8 }}>
                  <Row label="Client" value={active.client_name} /><Row label="Seller" value={active.vendor_name} /><Row label="Reason" value={REASON[active.reason] || active.reason} /><Row label="Order total" value={naira(active.order?.total)} />
                  {active.description ? <Text style={styles.desc}>{active.description}</Text> : null}
                  {active.resolution_note ? <Text style={styles.desc}>{active.resolution_note}</Text> : null}
                  {active.status === 'open' ? (
                    <>
                      <Text style={styles.label}>Resolution</Text>
                      {([['refund', 'Refund client in full'], ['partial', 'Partial refund'], ['release', 'Release to seller']] as const).map(([k, l]) => (
                        <TouchableOpacity key={k} style={[styles.option, resolution === k && styles.optionActive]} onPress={() => setResolution(k)}>
                          <Ionicons name={resolution === k ? 'radio-button-on' : 'radio-button-off'} size={18} color={resolution === k ? colors.bookanizerOrange : colors.textTertiary} />
                          <Text style={styles.optionText}>{l}</Text>
                        </TouchableOpacity>
                      ))}
                      {resolution === 'partial' && <TextInput style={styles.input} keyboardType="number-pad" placeholder={`Refund amount (below ${naira(active.order?.total)})`} placeholderTextColor={colors.textTertiary} value={amount} onChangeText={setAmount} />}
                      <TextInput style={[styles.input, { minHeight: 70 }]} multiline placeholder="Note (optional)" placeholderTextColor={colors.textTertiary} value={note} onChangeText={setNote} />
                      <Btn title="Apply resolution" tone={resolution === 'release' ? 'primary' : 'danger'} onPress={resolve} loading={busy} />
                    </>
                  ) : <Text style={styles.desc}>Resolved {fmtDate(active.resolved_at)}</Text>}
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
  desc: { fontSize: fontSize.sm, color: colors.textSecondary, backgroundColor: colors.divider, borderRadius: radius.sm, padding: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  optionActive: { borderColor: colors.bookanizerOrange, backgroundColor: '#FFF1EB' },
  optionText: { color: colors.textPrimary, fontSize: fontSize.sm },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.sm, color: colors.textPrimary, fontSize: fontSize.sm, backgroundColor: colors.background },
});
