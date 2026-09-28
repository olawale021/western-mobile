import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { adminApi } from '../../../services/api';
import {
  ClientAuditLogEntry,
  ClientDetailsUpdateResponse,
  UserDetail,
} from '../../../types/global';
import { useAuth } from '../../../contexts/AuthContext';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { EditClientDetailsModal } from '../../../components/admin/EditClientDetailsModal';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

export default function UserDetailScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  // Details editing + audit log are open to super AND support admins (server: requireAnyRole)
  const canEditDetails = isSuperAdmin || isSupportAdmin;

  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editVisible, setEditVisible] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyEntries, setHistoryEntries] = useState<ClientAuditLogEntry[] | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await adminApi.getUserById(id);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        setError(res.message || 'Failed to load user');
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

  const u = detail?.user;
  const fullName = u?.full_name || 'Unnamed';

  const loadHistory = useCallback(
    async (force = false) => {
      if (!id) return;
      if (historyEntries && !force) return;
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const res = await adminApi.getClientAuditLog(id);
        if (res.success && res.data) {
          setHistoryEntries(res.data.entries || []);
        } else {
          setHistoryError(res.message || 'Failed to load edit history');
        }
      } catch (err: any) {
        setHistoryError(
          err?.response?.data?.message || err?.message || 'Network error'
        );
      } finally {
        setHistoryLoading(false);
      }
    },
    [id, historyEntries]
  );

  const toggleHistory = () => {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next) loadHistory();
  };

  const handleDetailsSaved = (result: ClientDetailsUpdateResponse) => {
    // Merge the corrected fields into local state so the screen reflects the edit
    setDetail((prev) =>
      prev ? { ...prev, user: { ...prev.user, ...result.client } } : prev
    );
    // Invalidate any previously loaded history — the edit just added an entry
    setHistoryEntries(null);
    if (historyOpen) loadHistory(true);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>User Details</Text>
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
      ) : !u ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Not found</Text>
        </View>
      ) : (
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
        >
          <View style={styles.identityCard}>
            <View style={styles.avatar}>
              {u.profile_picture ? (
                <Image source={{ uri: u.profile_picture }} style={styles.avatarImg} />
              ) : (
                <Ionicons name="person" size={36} color={colors.textTertiary} />
              )}
            </View>
            <View style={styles.identityName}>
              <Text style={styles.fullName} numberOfLines={1}>
                {fullName}
              </Text>
              <Text style={styles.subLine} numberOfLines={1}>
                {u.email || '—'}
              </Text>
              <View style={styles.identityBadges}>
                <StatusBadge status={u.status || 'active'} size="md" />
                {u.is_guest && (
                  <View style={styles.guestPill}>
                    <Ionicons name="person-outline" size={13} color={colors.warning} />
                    <Text style={styles.guestText}>Guest</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          <Section title="Contact">
            <Row label="Email" value={u.email || '—'} />
            <Row label="Phone" value={u.phone_number || '—'} />
            <Row label="Location" value={u.location || '—'} />
          </Section>

          <Section title="Account">
            <Row
              label="Joined"
              value={u.created_at ? new Date(u.created_at).toLocaleDateString('en-NG') : '—'}
            />
            <Row label="Account type" value={u.is_guest ? 'Guest' : 'Registered'} />
            {detail?.referralInfo?.referral_code ? (
              <Row
                label="Referrals"
                value={`${detail.referralInfo.total_referrals ?? 0} referred · ${
                  detail.referralInfo.total_points_earned ?? 0
                } pts (code ${detail.referralInfo.referral_code})`}
              />
            ) : null}
          </Section>

          {detail?.bookingStats && (
            <Section title="Bookings">
              <Row label="Total" value={String(detail.bookingStats.total ?? 0)} />
              <Row label="Completed" value={String(detail.bookingStats.completed ?? 0)} />
              <Row label="Confirmed" value={String(detail.bookingStats.confirmed ?? 0)} />
              <Row label="Pending" value={String(detail.bookingStats.pending ?? 0)} />
              <Row label="Cancelled" value={String(detail.bookingStats.cancelled ?? 0)} />
              <Row
                label="Total spent"
                value={`₦${(detail.totalSpent ?? 0).toLocaleString()}`}
              />
            </Section>
          )}

          {detail?.wallet && (
            <Section title="Wallet">
              <Row
                label="Available"
                value={`₦${(detail.wallet.balance ?? 0).toLocaleString()}`}
              />
              <Row
                label="Pending"
                value={`₦${(detail.wallet.pending_balance ?? 0).toLocaleString()}`}
              />
            </Section>
          )}

          {/* Edit details — super OR support admin */}
          {canEditDetails ? (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, styles.btnSecondary]}
                onPress={() => setEditVisible(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="create-outline" size={18} color={colors.textPrimary} />
                <Text style={[styles.btnText, { color: colors.textPrimary }]}>Edit Details</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.viewerNote}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.viewerNoteText}>
                Only super and support admins can edit a client's details.
              </Text>
            </View>
          )}

          {/* Edit history — super OR support admin (matches server requireAnyRole gate) */}
          {canEditDetails && (
            <View style={styles.historySection}>
              <TouchableOpacity
                style={styles.historyToggle}
                onPress={toggleHistory}
                activeOpacity={0.7}
              >
                <View style={styles.historyToggleLeft}>
                  <Ionicons name="time-outline" size={18} color={colors.textPrimary} />
                  <Text style={styles.historyToggleText}>Edit History</Text>
                </View>
                <Ionicons
                  name={historyOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {historyOpen && (
                <View style={styles.historyBody}>
                  {historyLoading ? (
                    <ActivityIndicator
                      color={colors.bookanizerOrange}
                      style={{ paddingVertical: spacing.md }}
                    />
                  ) : historyError ? (
                    <Text style={styles.historyErrorText}>{historyError}</Text>
                  ) : !historyEntries || historyEntries.length === 0 ? (
                    <Text style={styles.historyEmptyText}>
                      No admin edits recorded for this client yet.
                    </Text>
                  ) : (
                    historyEntries.map((entry) => (
                      <AuditLogEntry key={String(entry.id)} entry={entry} />
                    ))
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {u && (
        <EditClientDetailsModal
          visible={editVisible}
          clientId={id}
          client={{
            full_name: u.full_name ?? null,
            email: u.email ?? null,
            phone_number: u.phone_number ?? null,
            location: u.location ?? null,
          }}
          onClose={() => setEditVisible(false)}
          onSaved={handleDetailsSaved}
        />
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

const ACTION_LABELS: Record<string, string> = {
  update_client_details: 'Details edited',
};

const FIELD_LABELS: Record<string, string> = {
  full_name: 'Full name',
  email: 'Email',
  phone_number: 'Phone number',
  location: 'Location',
};

const AuditLogEntry: React.FC<{ entry: ClientAuditLogEntry }> = ({ entry }) => {
  const styles = useThemedStyles(createStyles);
  const when = entry.created_at
    ? new Date(entry.created_at).toLocaleString('en-NG', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
  const who =
    (entry.admin_name
      ? `${entry.admin_name}${entry.admin_email || entry.details?.admin_email ? ` (${entry.admin_email || entry.details?.admin_email})` : ''}`
      : entry.admin_email || entry.details?.admin_email || entry.admin_id) || 'Unknown admin';
  const actionLabel =
    ACTION_LABELS[entry.action] || String(entry.action || '').replace(/_/g, ' ');
  const changes =
    entry.action === 'update_client_details' && entry.details?.changes
      ? Object.entries(entry.details.changes)
      : [];

  return (
    <View style={styles.historyEntry}>
      <View style={styles.historyEntryHeader}>
        <Text style={styles.historyAction}>{actionLabel}</Text>
        <Text style={styles.historyDate}>{when}</Text>
      </View>
      <Text style={styles.historyAdmin} numberOfLines={1}>
        by {who}
      </Text>
      {changes.map(([field, diff]) => (
        <Text key={field} style={styles.historyChange}>
          {FIELD_LABELS[field] || field}:{' '}
          <Text style={styles.historyChangeFrom}>{diff?.from ?? '—'}</Text>
          {'  →  '}
          <Text style={styles.historyChangeTo}>{diff?.to ?? '—'}</Text>
        </Text>
      ))}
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
  identityCard: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  identityName: { flex: 1, justifyContent: 'center', gap: 2 },
  fullName: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  subLine: { fontSize: fontSize.sm, color: colors.textSecondary },
  identityBadges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, flexWrap: 'wrap' },
  guestPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.warningBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  guestText: { color: colors.warning, fontSize: fontSize.xs, fontWeight: '600' },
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
  kv: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kvLabel: { width: 110, fontSize: fontSize.sm, color: colors.textSecondary },
  kvValue: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  actions: { gap: spacing.md, marginTop: spacing.sm },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  btnSecondary: { backgroundColor: colors.surface, borderColor: colors.border },
  btnText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  viewerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  viewerNoteText: { flex: 1, fontSize: fontSize.xs, color: colors.textSecondary },
  historySection: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  historyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  historyToggleLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyToggleText: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  historyBody: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  historyErrorText: { fontSize: fontSize.sm, color: colors.danger },
  historyEmptyText: { fontSize: fontSize.sm, color: colors.textSecondary },
  historyEntry: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  historyEntryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyAction: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  historyDate: { fontSize: fontSize.xs, color: colors.textTertiary },
  historyAdmin: { fontSize: fontSize.xs, color: colors.textSecondary },
  historyChange: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  historyChangeFrom: { color: colors.danger, textDecorationLine: 'line-through' },
  historyChangeTo: { color: colors.success, fontWeight: '600' },
});
