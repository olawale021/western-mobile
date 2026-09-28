import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../../services/api';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { ToolsTabBar } from '../../../components/admin/ToolsTabBar';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type Tab = 'conversations' | 'bulk' | 'pending';

const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—');
const fmtDateTime = (s: string) => new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Conversation-list stamp: time if today, "04 Sep, 10:16" this year, "04 Sep 2025" otherwise. */
const fmtListTime = (s: string) => {
  const d = new Date(s);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.getFullYear() === now.getFullYear()) return fmtDateTime(s);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** Newest page wins; keep older-page conversations whose phone it doesn't cover. */
const mergeConversations = (fresh: any[], existing: any[]): any[] => {
  const seen = new Set(fresh.map((c) => c.phone));
  return [...fresh, ...existing.filter((c) => !seen.has(c.phone))]
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
};

function renderTemplateBody(body: string, name: string): string {
  const safe = name.trim() || 'there';
  return body
    .replace(/\{\{\s*name\s*\}\}/g, safe)
    .replace(/\{\{\s*1\s*\}\}/g, safe);
}

function renderTemplatePreview(tpl: { header?: string; body: string }, name: string): string {
  const body = renderTemplateBody(tpl.body, name);
  return tpl.header ? `${tpl.header}\n\n${body}` : body;
}

function isPhoneLikeName(value: string | null | undefined, phone?: string | null): boolean {
  if (!value?.trim()) return true;
  const digits = value.replace(/\D/g, '');
  if (digits.length < 10) return false;
  const phoneDigits = (phone || '').replace(/\D/g, '');
  if (phoneDigits && (digits === phoneDigits || digits.endsWith(phoneDigits.slice(-10)) || phoneDigits.endsWith(digits.slice(-10)))) return true;
  return /^\+?\d[\d\s\-()]{8,}$/.test(value.trim());
}

function businessGreetingName(name: string | null | undefined, phone: string): string {
  return (!name || isPhoneLikeName(name, phone)) ? 'there' : name.trim();
}

function withBusinessGreeting(text: string | null | undefined, name: string, phone: string): string {
  if (!text) return '';
  const digits = phone.replace(/\D/g, '');
  if (!name || name === 'there' || digits.length < 10) return text;
  const escaped = digits.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(Hi\\s*[,!]?)\\s*\\+?${escaped}`, 'gi'), `$1 ${name}`);
}

function convoTitle(name: string | null | undefined, phone: string): string {
  const n = businessGreetingName(name, phone);
  return n === 'there' ? phone : n;
}

export default function WhatsappOutreachToolScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [tab, setTab] = useState<Tab>('conversations');
  const [stats, setStats] = useState<any>(null);

  const loadStats = useCallback(async () => {
    const r = await adminApi.getToolsOutreachStats();
    if (r.success) setStats(r.data);
  }, []);
  useEffect(() => { loadStats(); }, [loadStats]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AdminHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Tools</Text>
        <ToolsTabBar />

        <Text style={styles.sectionTitle}>WhatsApp Outreach</Text>
        {stats && (
          <View style={styles.statsGrid}>
            <StatGridCard label="Total leads" value={stats.totalLeads} />
            <StatGridCard label="Contacted" value={stats.contacted} />
            <StatGridCard label="Awaiting reply" value={stats.pendingReply} />
            <StatGridCard label="Link sent" value={stats.linkSent} />
            <StatGridCard label="Escalated" value={stats.escalated} />
          </View>
        )}

        <View style={styles.tabRow}>
          {([['conversations', 'Conversations'], ['bulk', 'Bulk Send'], ['pending', 'Pending']] as [Tab, string][]).map(([key, label]) => (
            <TouchableOpacity key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.tabActive]}>
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'conversations' && <ConversationsTab />}
        {tab === 'bulk' && <BulkSendTab onSent={loadStats} />}
        {tab === 'pending' && <PendingTab />}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ─── Conversations ─── */
function ConversationsTab() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [openConvo, setOpenConvo] = useState<any | null>(null);
  // Server pages are derived from a bounded window of messages (newest-first);
  // `nextCursor` pages further back. Older pages are appended, deduped by phone.
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const cursorInitialised = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await adminApi.getToolsOutreachConversations();
    if (r.success) {
      setConversations((prev) => mergeConversations(r.data || [], prev));
      if (!cursorInitialised.current) {
        cursorInitialised.current = true;
        setNextCursor(r.nextCursor ?? null);
        setHasMore(Boolean(r.hasMore));
      }
    }
    setLoading(false);
  }, []);
  useEffect(() => { if (!openConvo) load(); }, [openConvo, load]);

  const loadOlder = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const r = await adminApi.getToolsOutreachConversations({ before: nextCursor });
      if (r.success) {
        setConversations((prev) => mergeConversations(prev, r.data || []));
        setNextCursor(r.nextCursor ?? null);
        setHasMore(Boolean(r.hasMore));
      }
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore]);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? conversations.filter((c) => c.phone.toLowerCase().includes(q) || (c.leadName?.toLowerCase().includes(q) ?? false) || c.lastMessage.toLowerCase().includes(q))
    : conversations;

  if (openConvo) return <ChatThread conv={openConvo} onBack={() => setOpenConvo(null)} onMessageSent={load} />;

  return (
    <>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search name, number, message…"
        placeholderTextColor={colors.textTertiary}
        style={styles.input}
      />
      {loading ? (
        <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.xl }} />
      ) : filtered.length === 0 ? (
        <Text style={styles.empty}>No conversations yet.</Text>
      ) : filtered.map((c) => (
        <TouchableOpacity key={c.phone} onPress={() => setOpenConvo(c)} style={styles.convoRow}>
          <View style={styles.convoTopRow}>
            <Text style={styles.cardName} numberOfLines={1}>{convoTitle(c.leadName, c.phone)}</Text>
            <View style={styles.convoRight}>
              {c.unreadCount > 0 ? <Text style={styles.unreadPill}>{c.unreadCount}</Text> : null}
              <Text style={styles.convoTime}>{fmtListTime(c.lastMessageAt)}</Text>
            </View>
          </View>
          <Text style={styles.cardSub} numberOfLines={1}>{c.direction === 'inbound' ? '⬅︎' : '➡︎'} {withBusinessGreeting(c.lastMessage, businessGreetingName(c.leadName, c.phone), c.phone)}</Text>
        </TouchableOpacity>
      ))}
      {!loading && hasMore ? (
        <TouchableOpacity onPress={loadOlder} disabled={loadingMore} style={{ paddingVertical: spacing.md, alignItems: 'center', opacity: loadingMore ? 0.5 : 1 }}>
          <Text style={styles.templateToggle}>{loadingMore ? 'Loading…' : 'Load older conversations'}</Text>
        </TouchableOpacity>
      ) : null}
    </>
  );
}

function ChatThread({ conv, onBack, onMessageSent }: { conv: any; onBack: () => void; onMessageSent: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [openTplName, setOpenTplName] = useState<string | null>(null);

  const fetchMessages = useCallback(async () => {
    const r = await adminApi.getToolsOutreachMessages(conv.phone);
    if (r.success) setMessages(r.data || []);
    setLoading(false);
  }, [conv.phone]);

  useEffect(() => {
    setLoading(true);
    fetchMessages();
    const interval = setInterval(fetchMessages, 15000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => { adminApi.getToolsOutreachTemplates().then((r) => { if (r.success) setTemplates(r.data || []); }); }, []);

  const freeformTpl = templates.find((t: any) => t.freeform && !t.hidden) ?? templates.find((t: any) => t.freeform);

  const handleSend = async () => {
    const message = replyText.trim();
    if (!message) return;
    setSending(true);
    const r = freeformTpl
      ? await adminApi.sendToolsOutreachReply({ phone: conv.phone, templateName: freeformTpl.name, languageCode: freeformTpl.language, message })
      : await adminApi.sendToolsOutreachReply({ phone: conv.phone, text: message });
    setSending(false);
    if (r.success) {
      setReplyText('');
      await fetchMessages();
      onMessageSent();
    } else {
      Alert.alert('Failed', r.message || 'Failed to send reply');
    }
  };

  const handleSendTemplate = async (tpl: any) => {
    setSending(true);
    const r = await adminApi.sendToolsOutreachReply({ phone: conv.phone, templateName: tpl.name, languageCode: tpl.language });
    setSending(false);
    if (r.success) {
      setShowTemplates(false);
      await fetchMessages();
      onMessageSent();
    } else {
      Alert.alert('Failed', `Failed to send template: ${r.message || 'unknown error'}`);
    }
  };

  return (
    <>
      <View style={styles.card}>
        <TouchableOpacity onPress={onBack} style={styles.vendorLinkRow}>
          <Ionicons name="chevron-back" size={16} color={colors.bookanizerOrange} />
          <Text style={styles.vendorLinkText}>All chats</Text>
        </TouchableOpacity>
        <Text style={styles.cardName}>{convoTitle(conv.leadName, conv.phone)}</Text>
        <Text style={styles.cardSub}>{conv.phone}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.lg }} />
      ) : messages.length === 0 ? (
        <Text style={styles.empty}>No messages in this chat.</Text>
      ) : messages.map((m) => {
        const isRealTemplate = m.template_name !== 'incoming' && m.template_name !== 'text';
        const tpl = isRealTemplate ? templates.find((t) => t.name === m.template_name) : undefined;
        let rendered: string | null = null;
        if (tpl) {
          const name = businessGreetingName(conv.leadName, conv.phone);
          if (tpl.freeform && m.body) {
            rendered = withBusinessGreeting(m.body, name, conv.phone);
          } else if (!tpl.freeform && m.body) {
            rendered = withBusinessGreeting(m.body, name, conv.phone);
          } else {
            rendered = renderTemplatePreview(tpl, name);
            if (tpl.freeform && m.body) rendered = rendered.replace(/\{\{\s*message\s*\}\}/g, m.body);
          }
        }
        return (
          <View key={m.id} style={[styles.bubble, m.direction === 'inbound' ? styles.bubbleIn : styles.bubbleOut, m.error_message && styles.bubbleFailed]}>
            {isRealTemplate ? (
              <>
                <Text style={styles.tplLabel}>📋 {m.template_name}</Text>
                <Text style={styles.bubbleText}>{rendered ?? m.body ?? '(template body unavailable)'}</Text>
              </>
            ) : (
              <Text style={styles.bubbleText}>{m.body || '(no text)'}</Text>
            )}
            <Text style={styles.bubbleMeta}>{fmtDateTime(m.created_at)}{m.error_message ? ' · failed' : ''}</Text>
          </View>
        );
      })}

      <View style={[styles.card, { marginTop: spacing.md }]}>
        <TouchableOpacity onPress={() => setShowTemplates((v) => !v)}>
          <Text style={styles.templateToggle}>{showTemplates ? '▾ Hide canned templates' : '▸ Send a canned template instead'}</Text>
        </TouchableOpacity>
        {showTemplates && (
          <View style={{ marginBottom: spacing.sm }}>
            {templates.filter((t) => !t.freeform && !t.hidden).map((tpl) => {
              const isOpen = openTplName === tpl.name;
              const rendered = renderTemplatePreview(tpl, businessGreetingName(conv.leadName, conv.phone));
              return (
                <View key={tpl.name} style={styles.tplRow}>
                  <TouchableOpacity onPress={() => setOpenTplName((prev) => (prev === tpl.name ? null : tpl.name))} style={styles.tplRowHeader}>
                    <Ionicons name={isOpen ? 'chevron-down' : 'chevron-forward'} size={12} color={colors.textTertiary} />
                    <Text style={styles.tplRowName}>{tpl.displayName}</Text>
                    <Text style={styles.tplRowPreview} numberOfLines={1}>{rendered.replace(/\n+/g, ' ')}</Text>
                  </TouchableOpacity>
                  {isOpen && (
                    <View style={styles.tplExpanded}>
                      <Text style={styles.tplBody}>{rendered}</Text>
                      <TouchableOpacity onPress={() => handleSendTemplate(tpl)} disabled={sending} style={styles.sendTplBtn}>
                        <Text style={styles.sendTplBtnText}>Send template</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
        <TextInput
          value={replyText}
          onChangeText={setReplyText}
          placeholder="Type a message…"
          placeholderTextColor={colors.textTertiary}
          multiline
          blurOnSubmit={false}
          style={styles.replyInput}
        />
        <Text style={styles.hintText}>Sends exactly what you type (no Hi/name). Enter for a new line.</Text>
        <TouchableOpacity onPress={handleSend} disabled={sending || !replyText.trim()} style={[styles.sendBtn, (sending || !replyText.trim()) && { opacity: 0.5 }]}>
          <Text style={styles.sendBtnText}>{sending ? 'Sending…' : 'Send'}</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

/* ─── Bulk Send ─── */
function BulkSendTab({ onSent }: { onSent: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [leads, setLeads] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<string | null>(null);
  const [customMessage, setCustomMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const r = await adminApi.getToolsLeads({ contacted: 'false', limit: 100 });
    if (r.success && r.data) setLeads(r.data.leads || []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    adminApi.getToolsOutreachTemplates().then((r) => {
      if (r.success && r.data) {
        const data = r.data;
        setTemplates(data);
        const outreach = data.find((t: any) => t.name.includes('outreach') && !t.freeform);
        setTemplateName((prev) => prev || outreach?.name || data[0]?.name || '');
      }
    });
  }, []);

  const selectable = leads.filter((l) => l.phone_international);
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleAll = () => {
    if (selected.size === selectable.length) setSelected(new Set());
    else setSelected(new Set(selectable.map((l) => l.id)));
  };

  const selectedTpl = templates.find((t) => t.name === templateName);
  const previewLead = leads.find((l) => selected.has(l.id));
  const previewName = previewLead?.name?.trim() || 'Nass Unisex Salon';
  const isCustom = Boolean(selectedTpl?.freeform);
  const previewBody = selectedTpl?.freeform
    ? `From Bookanizer:\n\n${customMessage.trim() || '…your message here…'}\n\n— The Bookanizer Team`
    : selectedTpl
      ? renderTemplateBody(selectedTpl.body, previewName)
      : '';
  const sendDisabled = sending || selected.size === 0 || (isCustom && !customMessage.trim());

  const doSend = () => {
    if (sendDisabled) return;
    Alert.alert('Send outreach', `Send "${selectedTpl?.displayName ?? templateName}" to ${selected.size} leads?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send', onPress: async () => {
          setSending(true);
          setSendResult(null);
          const r = await adminApi.sendToolsBulkOutreach(
            [...selected],
            templateName,
            selectedTpl?.language,
            isCustom ? customMessage.trim() : undefined,
          );
          setSending(false);
          if (r.success && r.data) {
            setSendResult(`✅ Sent ${r.data.sent}, failed ${r.data.failed}${r.data.skipped ? `, skipped ${r.data.skipped}` : ''}`);
            setSelected(new Set());
            load();
            onSent();
          } else {
            setSendResult(`❌ ${r.message || 'Send failed'}`);
          }
        },
      },
    ]);
  };

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.cardName}>Template</Text>
        <View style={styles.chipRow}>
          {templates.filter((t) => !t.hidden).map((t) => (
            <TouchableOpacity key={t.name} onPress={() => setTemplateName(t.name)} style={[styles.chip, templateName === t.name && { backgroundColor: colors.bookanizerOrange }]}>
              <Text style={[styles.chipText, templateName === t.name && { color: '#fff' }]}>{t.displayName}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {selectedTpl?.description ? <Text style={styles.hintText}>{selectedTpl.description}</Text> : null}
        {isCustom && (
          <View style={{ marginBottom: spacing.sm }}>
            <Text style={styles.previewLabel}>Your message</Text>
            <TextInput
              value={customMessage}
              onChangeText={setCustomMessage}
              placeholder="Type the message every selected lead will receive…"
              placeholderTextColor={colors.textTertiary}
              multiline
              blurOnSubmit={false}
              style={[styles.replyInput, { minHeight: 88 }]}
            />
            <Text style={styles.hintText}>Type a greeting yourself if you want one — it is not added automatically. Enter for a new line.</Text>
          </View>
        )}
        {selectedTpl ? (
          <View style={styles.previewBox}>
            <Text style={styles.previewLabel}>{isCustom ? 'Message preview' : `Message preview · ${previewName}`}</Text>
            <View style={[styles.bubble, styles.bubbleOut, { maxWidth: '100%', marginBottom: 0 }]}>
              <Text style={styles.tplLabel}>📋 {selectedTpl.name}</Text>
              {selectedTpl.header ? <Text style={styles.previewHeader}>{selectedTpl.header}</Text> : null}
              <Text style={styles.tplBody}>{previewBody}</Text>
            </View>
            <Text style={styles.hintText}>{isCustom ? 'Inside the 24h window only your text is sent.' : 'Each lead gets their own business name. This is what WhatsApp will send.'}</Text>
          </View>
        ) : null}
        {sendResult && <Text style={styles.resultText}>{sendResult}</Text>}
        <View style={styles.cardFooter}>
          <Text style={styles.cardSub}>{selected.size} selected</Text>
          <TouchableOpacity onPress={doSend} disabled={sendDisabled} style={[styles.sendBtn, sendDisabled && { opacity: 0.5 }]}>
            <Text style={styles.sendBtnText}>{sending ? 'Sending…' : `Send to ${selected.size}`}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity onPress={toggleAll} style={styles.selectAllRow}>
        <Text style={styles.selectAllText}>{selected.size === selectable.length && selectable.length > 0 ? 'Deselect all' : 'Select all'}</Text>
      </TouchableOpacity>

      {loading ? (
        <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.lg }} />
      ) : leads.length === 0 ? (
        <Text style={styles.empty}>No uncontacted leads. Search for more in the Leads Scraper tab.</Text>
      ) : leads.map((l) => (
        <TouchableOpacity
          key={l.id}
          onPress={() => l.phone_international && toggleSelect(l.id)}
          disabled={!l.phone_international}
          style={[styles.card, selected.has(l.id) && { borderColor: colors.bookanizerOrange, borderWidth: 2 }]}
        >
          <View style={styles.cardFooter}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardName}>{l.name}</Text>
              <Text style={styles.cardSub}>{l.phone_international || 'no phone'} · {l.city || '—'}</Text>
            </View>
            {selected.has(l.id) ? <Ionicons name="checkmark-circle" size={20} color={colors.bookanizerOrange} /> : <Ionicons name="ellipse-outline" size={20} color={colors.border} />}
          </View>
        </TouchableOpacity>
      ))}
    </>
  );
}

/* ─── Pending Registrations ─── */
function PendingTab() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [pending, setPending] = useState<any[]>([]);
  const [escalated, setEscalated] = useState<any[]>([]);
  const [inFlight, setInFlight] = useState<any[]>([]);
  const [registered, setRegistered] = useState<any[]>([]);
  const [warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await adminApi.getToolsPendingRegistrations();
    if (r.success && r.data) {
      setPending(r.data.pending || []);
      setEscalated(r.data.escalated || []);
      setInFlight(r.data.in_flight || []);
      setRegistered(r.data.registered || []);
      setWarning(r.data.warning || null);
    }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const markRegistered = async (leadId: string) => {
    setBusyId(leadId);
    const r = await adminApi.updateToolsPendingRegistration(leadId, 'mark_registered');
    setBusyId(null);
    if (r.success) load();
  };

  const Section = ({ title, rows, showAction }: { title: string; rows: any[]; showAction?: boolean }) => (
    <View style={styles.card}>
      <Text style={styles.sectionSubTitle}>{title} ({rows.length})</Text>
      {rows.length === 0 ? (
        <Text style={styles.empty}>Nothing here.</Text>
      ) : rows.map((l) => (
        <View key={l.id} style={styles.pendingRow}>
          <Text style={styles.cardName}>{l.extracted_business_name || l.name}</Text>
          <Text style={styles.cardSub}>{l.phone_international || '—'} · {l.city || '—'} · {l.service_type || '—'}</Text>
          {l.bot_handoff_reason ? <Text style={styles.errorText}>{l.bot_handoff_reason}</Text> : null}
          <Text style={styles.tinyText}>Last activity: {fmtDate(l.last_bot_action_at)}</Text>
          {showAction && (
            <TouchableOpacity onPress={() => markRegistered(l.id)} disabled={busyId === l.id} style={styles.markRegBtn}>
              <Text style={styles.markRegBtnText}>Mark registered</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );

  if (loading) return <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.xl }} />;

  return (
    <>
      {warning && <Text style={styles.warningText}>{warning}</Text>}
      <Section title="Awaiting OTP" rows={inFlight} />
      <Section title="Needs Manual Registration" rows={pending} showAction />
      <Section title="Escalated to Human" rows={escalated} />
      <Section title="Recently Registered" rows={registered} />
    </>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.md },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm, marginBottom: spacing.sm },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  tabRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tab: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  tabActive: { backgroundColor: colors.bookanizerOrange },
  tabText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10, color: colors.textPrimary, marginBottom: spacing.sm },
  empty: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.lg },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  cardName: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  cardSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginVertical: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  convoRow: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  convoTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  convoRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  convoTime: { fontSize: fontSize.xs, color: colors.textTertiary },
  unreadPill: { fontSize: 10, fontWeight: '700', color: '#fff', backgroundColor: colors.bookanizerOrange, borderRadius: radius.sm, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  vendorLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginBottom: 4 },
  vendorLinkText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.bookanizerOrange },
  bubble: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm, maxWidth: '85%' },
  bubbleIn: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderColor: colors.border },
  bubbleOut: { alignSelf: 'flex-end', backgroundColor: colors.surfaceMuted, borderColor: '#25D366' },
  bubbleFailed: { backgroundColor: colors.dangerBg, borderColor: colors.danger },
  bubbleText: { fontSize: fontSize.sm, color: colors.textPrimary },
  bubbleMeta: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 4 },
  tplLabel: { fontSize: 10, fontWeight: '700', color: colors.textSecondary, marginBottom: 2 },
  templateToggle: { fontSize: fontSize.xs, fontWeight: '700', color: colors.bookanizerOrange, marginBottom: spacing.sm },
  tplRow: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted, marginBottom: spacing.xs, overflow: 'hidden' },
  tplRowHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 8 },
  tplRowName: { fontSize: 11, fontWeight: '700', color: colors.textPrimary },
  tplRowPreview: { fontSize: 11, color: colors.textSecondary, flex: 1 },
  tplExpanded: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, padding: spacing.sm, gap: spacing.xs },
  tplBody: { fontSize: 12, color: colors.textPrimary },
  sendTplBtn: { alignSelf: 'flex-end', backgroundColor: '#25D366', borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  sendTplBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  replyInput: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 8, color: colors.textPrimary, fontSize: fontSize.sm, minHeight: 44, marginTop: spacing.xs },
  errorText: { fontSize: 10, color: colors.danger, marginTop: 4 },
  hintText: { fontSize: 10, color: colors.textTertiary, marginTop: 4 },
  sendBtn: { backgroundColor: colors.bookanizerOrange, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: spacing.lg, alignItems: 'center', marginTop: spacing.sm },
  sendBtnText: { color: '#fff', fontWeight: '700', fontSize: fontSize.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs, marginBottom: spacing.sm },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted },
  chipText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  previewBox: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, padding: spacing.sm, marginBottom: spacing.sm },
  previewLabel: { fontSize: 10, fontWeight: '700', color: colors.textSecondary, marginBottom: 6, textTransform: 'uppercase' },
  previewHeader: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: 6 },
  resultText: { fontSize: fontSize.xs, color: colors.textSecondary, backgroundColor: colors.surfaceMuted, padding: spacing.sm, borderRadius: radius.sm, marginBottom: spacing.xs },
  selectAllRow: { paddingVertical: spacing.xs, marginBottom: spacing.xs },
  selectAllText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.bookanizerOrange },
  sectionSubTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.xs },
  pendingRow: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, marginTop: spacing.sm },
  tinyText: { fontSize: 10, color: colors.textTertiary },
  markRegBtn: { alignSelf: 'flex-start', backgroundColor: colors.success, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10, marginTop: spacing.xs },
  markRegBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  warningText: { fontSize: fontSize.xs, color: colors.textSecondary, backgroundColor: colors.surfaceMuted, padding: spacing.sm, borderRadius: radius.sm, marginBottom: spacing.sm },
});
