import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { adminApi } from '../../../services/api';
import { SupportTicket } from '../../../types/global';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type TicketStatus = 'open' | 'in-progress' | 'resolved' | 'closed';
const STATUSES: TicketStatus[] = ['open', 'in-progress', 'resolved', 'closed'];
const formatDateTime = (value?: string | null) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatUserType = (value?: string | null) => {
  if (!value) return '—';
  if (value === 'vendor') return 'Beautician';
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');
};

export default function TicketDetailScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();

  const [detail, setDetail] = useState<SupportTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reply, setReply] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await adminApi.getSupportTicketById(id);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        setError(res.message || 'Ticket not found');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReply = async () => {
    if (!reply.trim()) return;
    setSubmittingReply(true);
    setMessage(null);
    try {
      const res = await adminApi.replyToSupportTicket(id, reply.trim());
      if (res.success) {
        setMessage({ type: 'success', text: 'Reply sent' });
        setReply('');
        await load();
      } else {
        setMessage({ type: 'error', text: res.message || 'Failed to send reply' });
      }
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Network error',
      });
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleStatus = (next: TicketStatus) => {
    if (!detail || detail.status === next) return;
    Alert.alert(`Set status to ${next}?`, `The ticket status will be updated to ${next}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          setUpdatingStatus(true);
          try {
            const res = await adminApi.updateSupportTicketStatus(id, next);
            if (res.success) {
              setDetail((prev) => (prev ? { ...prev, status: next } : prev));
              setMessage({ type: 'success', text: `Status updated to ${next}` });
            } else {
              setMessage({
                type: 'error',
                text: res.message || 'Failed to update status',
              });
            }
          } catch (err: any) {
            setMessage({
              type: 'error',
              text: err?.response?.data?.message || err?.message || 'Network error',
            });
          } finally {
            setUpdatingStatus(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ticket</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading && !detail ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.bookanizerOrange} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : !detail ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Not found</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: spacing.xxl + insets.bottom }]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  load();
                }}
                tintColor={colors.bookanizerOrange}
              />
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Hero card */}
            <View style={styles.heroCard}>
              <Text style={styles.ticketId} numberOfLines={1}>
                #{detail.ticket_id}
              </Text>
              <Text style={styles.subject}>{detail.subject}</Text>
              <View style={styles.heroBadges}>
                <StatusBadge status={detail.status} size="md" />
                <StatusBadge status={detail.priority} size="md" />
              </View>
            </View>

            {message && (
              <View
                style={[
                  styles.banner,
                  message.type === 'success' ? styles.bannerSuccess : styles.bannerError,
                ]}
              >
                <Text
                  style={[
                    styles.bannerText,
                    message.type === 'success' ? styles.bannerTextSuccess : styles.bannerTextError,
                  ]}
                >
                  {message.text}
                </Text>
              </View>
            )}

            <Section title="From">
              <Row label="Name" value={detail.user_name} />
              <Row label="Email" value={detail.user_email} />
              {detail.user_phone ? <Row label="Phone" value={detail.user_phone} /> : null}
              <Row label="Type" value={formatUserType(detail.user_type)} />
            </Section>

            <Section title="Timestamps">
              <Row label="Created" value={formatDateTime(detail.created_at)} />
              <Row label="Updated" value={formatDateTime(detail.updated_at)} />
              {detail.resolved_at ? (
                <Row label="Resolved" value={formatDateTime(detail.resolved_at)} />
              ) : null}
            </Section>

            <Section title="Message">
              <Text style={styles.messageText}>{detail.message}</Text>
            </Section>

            {detail.admin_reply ? (
              <Section title="Admin Reply">
                <Text style={styles.messageText}>{detail.admin_reply}</Text>
              </Section>
            ) : null}

            {/* Status switcher */}
            <Section title="Status">
              <View style={styles.statusGrid}>
                {STATUSES.map((s) => {
                  const active = detail.status === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      style={[styles.statusBtn, active && styles.statusBtnActive]}
                      onPress={() => handleStatus(s)}
                      disabled={updatingStatus || active}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[styles.statusBtnText, active && styles.statusBtnTextActive]}
                      >
                        {s}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Section>

            {/* Reply form */}
            <Section title={detail.admin_reply ? 'Add Follow-up' : 'Reply'}>
              <TextInput
                style={styles.replyInput}
                value={reply}
                onChangeText={setReply}
                placeholder="Write a reply to the user..."
                placeholderTextColor={colors.textTertiary}
                multiline
                editable={!submittingReply}
              />
              <TouchableOpacity
                style={[styles.replyBtn, (submittingReply || !reply.trim()) && styles.btnDisabled]}
                onPress={handleReply}
                disabled={submittingReply || !reply.trim()}
                activeOpacity={0.8}
              >
                {submittingReply ? (
                  <ActivityIndicator color={colors.textInverse} />
                ) : (
                  <>
                    <Ionicons name="send" size={16} color={colors.textInverse} />
                    <Text style={styles.replyBtnText}>Send Reply</Text>
                  </>
                )}
              </TouchableOpacity>
            </Section>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  ticketId: {
    fontSize: fontSize.xs,
    color: colors.bookanizerOrange,
    fontWeight: '700',
  },
  subject: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  heroBadges: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginTop: spacing.xs,
  },
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  bannerSuccess: { backgroundColor: colors.successBg },
  bannerError: { backgroundColor: colors.dangerBg },
  bannerText: { fontSize: fontSize.sm },
  bannerTextSuccess: { color: colors.success },
  bannerTextError: { color: colors.danger },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  sectionBody: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  messageText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  kv: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kvLabel: { width: 80, fontSize: fontSize.sm, color: colors.textSecondary },
  kvValue: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statusBtn: {
    flex: 1,
    minWidth: '40%',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  statusBtnActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  statusBtnText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  statusBtnTextActive: { color: colors.textInverse },
  replyInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bookanizerOrange,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  replyBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  btnDisabled: { opacity: 0.6 },
});
