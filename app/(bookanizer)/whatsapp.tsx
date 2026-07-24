import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { adminApi } from '../../services/api';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';

// 'chats' = the Bookanizer assistant's conversations with linked beauticians.
// 'leads' = numbers dms is handling. Separate tabs so the two never blur together.
type Tab = 'links' | 'chats' | 'leads' | 'broadcast';

const fmtDate = (s: string | null) =>
  s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—';

export default function WhatsappAdminScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin } = useAuth();

  const [tab, setTab] = useState<Tab>('links');
  const [stats, setStats] = useState<any>(null);
  const [links, setLinks] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [openConvo, setOpenConvo] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('linked');
  const [failedOnly, setFailedOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<any | null>(null);

  const [bcMessage, setBcMessage] = useState('');
  const [bcAudience, setBcAudience] = useState<'all' | 'active_only'>('all');
  const [bcCount, setBcCount] = useState<number | null>(null);
  const [bcSending, setBcSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const statsRes = await adminApi.getAdminWhatsappStats();
      if (statsRes.success) setStats(statsRes.data);
      if (tab === 'links') {
        const r = await adminApi.getAdminWhatsappLinks({ status: statusFilter, ...(search ? { search } : {}) });
        if (r.success) setLinks(r.data || []);
      } else if (tab === 'chats' || tab === 'leads') {
        if (openConvo) {
          const r = await adminApi.getAdminWhatsappMessages({ phone: openConvo.wa_phone_raw });
          if (r.success) setMessages(r.data || []);
        } else {
          const r = await adminApi.getAdminWhatsappConversations({
            source: tab === 'leads' ? 'dms' : 'assistant',
            ...(failedOnly ? { failed: true } : {}),
            ...(search ? { search } : {}),
          });
          if (r.success) setConversations(r.data || []);
        }
      } else if (tab === 'broadcast') {
        const r = await adminApi.getWhatsappBroadcastAudience(bcAudience);
        if (r.success && r.data) setBcCount(r.data.count);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, statusFilter, search, failedOnly, bcAudience, openConvo]);

  useEffect(() => { setLoading(true); load(); }, [load]);
  // Switching tabs must not keep a thread from the other inbox open.
  useEffect(() => { setOpenConvo(null); setMessages([]); }, [tab]);

  const doUnlink = (vendorId: string, name: string) => {
    Alert.alert('Unlink WhatsApp', `Unlink ${name}? They'll stop getting alerts until they reconnect.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unlink', style: 'destructive', onPress: async () => {
          setBusy(vendorId);
          const r = await adminApi.adminUnlinkWhatsapp(vendorId);
          setBusy(null);
          Alert.alert(r.success ? 'Done' : 'Failed', r.message || '');
          if (r.success) { setLoading(true); load(); }
        },
      },
    ]);
  };

  const doResend = async (vendorId: string) => {
    setBusy(vendorId);
    const r = await adminApi.adminResendWhatsappWelcome(vendorId);
    setBusy(null);
    Alert.alert(r.success ? 'Sent' : 'Failed', r.message || '');
  };

  // Jump from a conversation straight to the beautician's admin record.
  const goToVendor = (vendorId: string) => {
    setSelectedMsg(null);
    router.push({ pathname: '/(bookanizer)/beauticians/[id]', params: { id: vendorId } });
  };

  const doBroadcast = () => {
    if (!bcMessage.trim()) return;
    Alert.alert('Send broadcast', `Send this to ${bcCount ?? '?'} vendors on WhatsApp?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send', onPress: async () => {
          setBcSending(true);
          const r = await adminApi.sendWhatsappBroadcast(bcMessage, bcAudience);
          setBcSending(false);
          Alert.alert(r.success ? 'Broadcast sent' : 'Failed', r.message || '');
          if (r.success) setBcMessage('');
        },
      },
    ]);
  };

  const tabs: [Tab, string][] = useMemo(
    () => [['links', 'Linked'], ['chats', 'Beautician chats'], ['leads', 'dms leads'], ...(isSuperAdmin ? [['broadcast', 'Broadcast'] as [Tab, string]] : [])],
    [isSuperAdmin],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.bookanizerOrange} />}
      >
        <Text style={styles.title}>WhatsApp Assistant</Text>

        {stats && (
          <View style={styles.statsGrid}>
            <StatGridCard label="Linked" value={stats.linked} />
            <StatGridCard label="Opted in" value={stats.optedIn} />
            <StatGridCard label="Not on WA" value={stats.notOnWhatsapp} />
            <StatGridCard label="Failed 7d" value={stats.failed7d} />
          </View>
        )}

        <View style={styles.tabRow}>
          {tabs.map(([key, label]) => (
            <TouchableOpacity key={key} onPress={() => { setTab(key); setLoading(true); }} style={[styles.tab, tab === key && styles.tabActive]}>
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.xl }} />
        ) : tab === 'links' ? (
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search name, email or phone"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              autoCapitalize="none"
            />
            <View style={styles.chipRow}>
              {['linked', 'revoked', 'not_on_whatsapp', 'all'].map((s) => (
                <TouchableOpacity key={s} onPress={() => { setStatusFilter(s); setLoading(true); }} style={[styles.chip, statusFilter === s && styles.chipActive]}>
                  <Text style={[styles.chipText, statusFilter === s && styles.chipTextActive]}>{s.replace('_', ' ')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {links.length === 0 ? (
              <Text style={styles.empty}>No vendors found.</Text>
            ) : links.map((l) => (
              <View key={l.id} style={styles.card}>
                <TouchableOpacity onPress={() => goToVendor(l.vendor_id)} style={styles.vendorLinkRow} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                  <Text style={[styles.cardName, styles.cardNameLink]} numberOfLines={1}>{l.vendor_name}</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.bookanizerOrange} />
                </TouchableOpacity>
                <Text style={styles.cardSub}>{l.wa_phone} · {l.status} · last {fmtDate(l.last_inbound_at)}</Text>
                <View style={styles.cardActions}>
                  <TouchableOpacity onPress={() => doResend(l.vendor_id)} disabled={busy === l.vendor_id} style={styles.smallBtn}>
                    <Text style={styles.smallBtnText}>Resend welcome</Text>
                  </TouchableOpacity>
                  {l.status === 'linked' && (
                    <TouchableOpacity onPress={() => doUnlink(l.vendor_id, l.vendor_name)} disabled={busy === l.vendor_id} style={[styles.smallBtn, styles.dangerBtn]}>
                      <Text style={[styles.smallBtnText, { color: colors.danger }]}>Unlink</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </>
        ) : (tab === 'chats' || tab === 'leads') && !openConvo ? (
          /* Inbox: one row per chat */
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={tab === 'leads' ? 'Search phone' : 'Search beautician, email or phone'}
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              autoCapitalize="none"
            />
            <View style={styles.chipRow}>
              <TouchableOpacity onPress={() => { setFailedOnly((v) => !v); setLoading(true); }} style={[styles.chip, failedOnly && styles.chipActive]}>
                <Text style={[styles.chipText, failedOnly && styles.chipTextActive]}>⚠ Failures only</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.footnote}>
              {tab === 'chats'
                ? 'Conversations the Bookanizer assistant is handling with linked beauticians.'
                : 'Numbers dms is handling. Only the inbound side is here — dms’s replies live in dms.'}
            </Text>
            {conversations.length === 0 ? (
              <Text style={styles.empty}>No conversations yet.</Text>
            ) : conversations.map((c) => (
              <TouchableOpacity
                key={c.wa_phone_raw}
                onPress={() => { setOpenConvo(c); setMessages([]); setLoading(true); }}
                style={styles.convoRow}
              >
                <View style={styles.convoTopRow}>
                  <Text style={styles.cardName} numberOfLines={1}>
                    {c.vendor_name || c.wa_phone}
                  </Text>
                  <View style={styles.convoRight}>
                    {c.failed_count > 0 ? (
                      <Text style={styles.failPill}>⚠ {c.failed_count}</Text>
                    ) : null}
                    <Text style={styles.convoTime}>{fmtDate(c.last_at)}</Text>
                  </View>
                </View>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {c.last_direction === 'inbound' ? '⬅︎' : '➡︎'} {c.last_message}
                </Text>
              </TouchableOpacity>
            ))}
          </>
        ) : (tab === 'chats' || tab === 'leads') && openConvo ? (
          /* Thread: every message with this number, oldest first */
          <>
            <View style={styles.card}>
              <TouchableOpacity onPress={() => { setOpenConvo(null); setMessages([]); setLoading(true); }} style={styles.vendorLinkRow}>
                <Ionicons name="chevron-back" size={16} color={colors.bookanizerOrange} />
                <Text style={styles.vendorLinkText}>All chats</Text>
              </TouchableOpacity>
              <Text style={styles.cardName} numberOfLines={1}>{openConvo.vendor_name || openConvo.wa_phone}</Text>
              {/* Only worth a badge when the chat crossed between the two bots. */}
              {openConvo.source === 'both' ? (
                <View style={styles.sourceBadge}>
                  <Text style={styles.sourceBadgeText}>dms → Bookanizer</Text>
                </View>
              ) : null}
              <Text style={styles.cardSub}>
                {openConvo.wa_phone} · {openConvo.message_count} messages
                {openConvo.failed_count > 0 ? ` · ${openConvo.failed_count} failed` : ''}
              </Text>
              {openConvo.vendor_id ? (
                <TouchableOpacity onPress={() => goToVendor(openConvo.vendor_id)} style={styles.vendorButton}>
                  <Ionicons name="person-circle-outline" size={18} color="#fff" />
                  <Text style={styles.vendorButtonText}>View beautician details</Text>
                  <Ionicons name="chevron-forward" size={16} color="#fff" />
                </TouchableOpacity>
              ) : null}
            </View>

            {messages.length === 0 ? (
              <Text style={styles.empty}>No messages in this chat.</Text>
            ) : [...messages].reverse().map((m) => (
              <TouchableOpacity
                key={m.id}
                onPress={() => setSelectedMsg(m)}
                style={[
                  styles.bubble,
                  m.direction === 'inbound' ? styles.bubbleIn : styles.bubbleOut,
                  m.error_message && styles.bubbleFailed,
                ]}
              >
                <Text style={styles.bubbleText}>{m.body || `(${m.message_kind || 'no text'})`}</Text>
                <Text style={styles.bubbleMeta}>
                  {new Date(m.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  {m.error_message ? ' · failed' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </>
        ) : (
          <View style={styles.card}>
            <View style={styles.chipRow}>
              {(['all', 'active_only'] as const).map((a) => (
                <TouchableOpacity key={a} onPress={() => { setBcAudience(a); setLoading(true); }} style={[styles.chip, bcAudience === a && styles.chipActive]}>
                  <Text style={[styles.chipText, bcAudience === a && styles.chipTextActive]}>{a === 'all' ? 'All linked' : 'Active 30d'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.cardSub}>{bcCount !== null ? `${bcCount} recipients` : '…'}</Text>
            <TextInput
              value={bcMessage}
              onChangeText={(t) => setBcMessage(t.slice(0, 900))}
              placeholder="Message to all beauticians…"
              placeholderTextColor={colors.textTertiary}
              multiline
              style={[styles.input, { height: 120, textAlignVertical: 'top' }]}
            />
            <Text style={styles.cardSub}>{bcMessage.length}/900</Text>
            <TouchableOpacity onPress={doBroadcast} disabled={bcSending || !bcMessage.trim()} style={[styles.sendBtn, (bcSending || !bcMessage.trim()) && { opacity: 0.5 }]}>
              <Text style={styles.sendBtnText}>{bcSending ? 'Sending…' : `Send to ${bcCount ?? '…'} vendors`}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Message detail modal */}
      <Modal visible={!!selectedMsg} transparent animationType="fade" onRequestClose={() => setSelectedMsg(null)}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setSelectedMsg(null)}>
          <TouchableOpacity activeOpacity={1} style={styles.modalCard} onPress={() => {}}>
            {selectedMsg && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {selectedMsg.direction === 'inbound' ? '⬅︎ Inbound message' : '➡︎ Outbound message'}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedMsg(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.modalMeta}>
                  {new Date(selectedMsg.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </Text>
                <Text style={styles.modalMeta}>{selectedMsg.wa_phone} · {selectedMsg.message_kind || 'text'} · {selectedMsg.error_message ? 'failed' : (selectedMsg.status || '—')}</Text>
                {selectedMsg.vendor_id ? (
                  <TouchableOpacity onPress={() => goToVendor(selectedMsg.vendor_id)} style={styles.vendorButton}>
                    <Ionicons name="person-circle-outline" size={18} color="#fff" />
                    <Text style={styles.vendorButtonText} numberOfLines={1}>
                      {selectedMsg.vendor_name || 'View beautician details'}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#fff" />
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.vendorUnlinked}>This number isn’t linked to any beautician account.</Text>
                )}
                <ScrollView style={styles.modalBody}>
                  <Text style={styles.modalBodyText} selectable>
                    {selectedMsg.body || `(${selectedMsg.message_kind || 'no text'})`}
                  </Text>
                  {selectedMsg.error_message ? (
                    <Text style={styles.modalError} selectable>⚠ {selectedMsg.error_message}</Text>
                  ) : null}
                </ScrollView>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.md },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  tabRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tab: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  tabActive: { backgroundColor: colors.bookanizerOrange },
  tabText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10, color: colors.textPrimary, marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted },
  chipActive: { backgroundColor: colors.bookanizerOrange },
  chipText: { fontSize: fontSize.xs, color: colors.textSecondary, textTransform: 'capitalize' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  cardName: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  cardNameLink: { color: colors.bookanizerOrange, flexShrink: 1 },
  cardSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginVertical: 2 },
  vendorLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginBottom: 2 },
  vendorLinkText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.bookanizerOrange, flexShrink: 1 },
  vendorUnlinked: { fontSize: fontSize.xs, color: colors.textTertiary, fontStyle: 'italic', marginTop: 4 },
  vendorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.bookanizerOrange,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: spacing.sm,
  },
  vendorButtonText: { color: '#fff', fontSize: fontSize.xs, fontWeight: '700', flexShrink: 1 },
  convoRow: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  convoTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  convoRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  convoTime: { fontSize: fontSize.xs, color: colors.textTertiary },
  failPill: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  sourceBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginVertical: 4,
    backgroundColor: colors.brandLight,
    borderColor: colors.bookanizerOrange,
  },
  sourceBadgeText: { fontSize: 10, fontWeight: '700', color: colors.bookanizerOrange },
  footnote: { fontSize: fontSize.xs, color: colors.textTertiary, textAlign: 'center', marginTop: spacing.sm },
  bubble: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    maxWidth: '85%',
  },
  // Theme-aware: a green border (not a green fill) marks outbound, so the
  // bubbles stay readable in dark mode.
  bubbleIn: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderColor: colors.border },
  bubbleOut: { alignSelf: 'flex-end', backgroundColor: colors.surfaceMuted, borderColor: '#25D366' },
  bubbleFailed: { backgroundColor: colors.dangerBg, borderColor: colors.danger },
  bubbleText: { fontSize: fontSize.sm, color: colors.textPrimary },
  bubbleMeta: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 4 },
  cardActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  smallBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  dangerBtn: { borderColor: colors.danger },
  smallBtnText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  sendBtn: { backgroundColor: '#25D366', borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.sm },
  sendBtnText: { color: '#fff', fontWeight: '700', fontSize: fontSize.sm },
  empty: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.xl },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, maxHeight: '75%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  modalTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  modalMeta: { fontSize: fontSize.xs, color: colors.textSecondary, marginBottom: 2 },
  modalBody: { marginTop: spacing.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md },
  modalBodyText: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 20 },
  modalError: { fontSize: fontSize.xs, color: colors.danger, marginTop: spacing.sm },
});
