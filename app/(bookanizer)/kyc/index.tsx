import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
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
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { adminApi } from '../../../services/api';
import {
  KycDocumentType,
  KycListResponse,
  KycStats,
  KycStatus,
  KycSubmission,
} from '../../../types/global';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type StatusFilterValue = 'all' | KycStatus;
type DocFilterValue = 'all' | 'NIN' | 'CAC';

const STATUS_FILTERS: { label: string; value: StatusFilterValue }[] = [
  { label: 'All Statuses', value: 'all' },
  { label: 'In Progress', value: 'pending' },
  { label: 'Verified', value: 'verified' },
  { label: 'Failed', value: 'failed' },
];

const DOC_FILTERS: { label: string; value: DocFilterValue }[] = [
  { label: 'All Document Types', value: 'all' },
  { label: 'NIN', value: 'NIN' },
  { label: 'CAC', value: 'CAC' },
];

const PAGE_LIMIT = 10;

export default function KycScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [resp, setResp] = useState<KycListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('all');
  const [docFilter, setDocFilter] = useState<DocFilterValue>('all');

  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [docMenuOpen, setDocMenuOpen] = useState(false);
  const [activeRow, setActiveRow] = useState<KycSubmission | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<KycStatus | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, docFilter]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getKycVerifications({
        status: statusFilter,
        document_type: docFilter,
        search: debouncedSearch || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      if (res.success && res.data) setResp(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, statusFilter, docFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const stats: KycStats = resp?.stats ?? { total: 0, pending: 0, verified: 0, failed: 0 };
  const verifications = resp?.verifications ?? [];
  const pageInfo = resp?.pagination ?? { page: 1, limit: PAGE_LIMIT, total: 0, pages: 1 };

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handleUpdateStatus = async (next: KycStatus) => {
    if (!activeRow) return;
    setUpdatingStatus(next);
    try {
      const res = await adminApi.updateKycStatus(
        activeRow.vendor_id,
        activeRow.document_type as KycDocumentType,
        next
      );
      if (!res.success) throw new Error(res.message || 'Update failed');
      setActiveRow(null);
      await load();
    } catch (err: any) {
      Alert.alert(
        'Update failed',
        err?.response?.data?.message || err?.message || 'Could not update KYC status'
      );
    } finally {
      setUpdatingStatus(null);
    }
  };

  const openDocument = async (url?: string) => {
    if (!url) {
      Alert.alert('No document', 'This submission has no attached file.');
      return;
    }
    try {
      const can = await Linking.canOpenURL(url);
      if (!can) throw new Error('Cannot open URL');
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open document', 'The document URL is invalid or unreachable.');
    }
  };

  const statusLabel = STATUS_FILTERS.find((s) => s.value === statusFilter)?.label ?? 'All Statuses';
  const docLabel = DOC_FILTERS.find((d) => d.value === docFilter)?.label ?? 'All Document Types';

  const pageStart = (pageInfo.page - 1) * pageInfo.limit + 1;
  const pageEnd = Math.min(pageInfo.page * pageInfo.limit, pageInfo.total);

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.bookanizerOrange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>KYC Verification</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stat tiles — one row per document; counts reflect each document's
            latest outcome, not raw submission attempts. */}
        <View style={styles.gridRow}>
          <StatGridCard
            label="Identity Verified (NIN)"
            value={stats.nin_verified ?? stats.verified}
            accent="green"
          />
          <StatGridCard
            label="Business Verified (CAC)"
            value={stats.cac_verified ?? 0}
            accent="green"
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard label="In Progress" value={stats.pending} accent="yellow" />
          <StatGridCard label="Failed" value={stats.failed} accent="red" />
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by business name"
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter dropdowns */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={styles.filterPill}
            onPress={() => setStatusMenuOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.filterPillText} numberOfLines={1}>
              {statusLabel}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.filterPill}
            onPress={() => setDocMenuOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.filterPillText} numberOfLines={1}>
              {docLabel}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* List */}
        <View style={styles.listCard}>
          {loading && verifications.length === 0 ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={colors.bookanizerOrange} />
            </View>
          ) : verifications.length === 0 ? (
            <View style={styles.loadingBox}>
              <Text style={styles.emptyText}>No KYC submissions match the current filters.</Text>
            </View>
          ) : (
            verifications.map((row, i) => (
              <KycRow
                key={row.verification_id}
                row={row}
                isLast={i === verifications.length - 1}
                onPress={() => setActiveRow(row)}
              />
            ))
          )}
        </View>

        {/* Pagination */}
        {pageInfo.total > 0 && (
          <View style={styles.pagination}>
            <Text style={styles.paginationText}>
              Showing {pageStart} – {pageEnd} of {pageInfo.total}
            </Text>
            <View style={styles.paginationButtons}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                hitSlop={6}
              >
                <Ionicons
                  name="chevron-back"
                  size={16}
                  color={page <= 1 ? colors.textTertiary : colors.textPrimary}
                />
              </TouchableOpacity>
              <Text style={styles.pageIndicator}>
                {pageInfo.page} / {Math.max(1, pageInfo.pages)}
              </Text>
              <TouchableOpacity
                style={[
                  styles.pageBtn,
                  page >= pageInfo.pages && styles.pageBtnDisabled,
                ]}
                onPress={() => setPage((p) => Math.min(pageInfo.pages, p + 1))}
                disabled={page >= pageInfo.pages}
                hitSlop={6}
              >
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={page >= pageInfo.pages ? colors.textTertiary : colors.textPrimary}
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Status filter menu */}
      <FilterMenu
        visible={statusMenuOpen}
        title="Filter by status"
        options={STATUS_FILTERS}
        selected={statusFilter}
        onSelect={(v) => setStatusFilter(v as StatusFilterValue)}
        onClose={() => setStatusMenuOpen(false)}
      />

      {/* Document filter menu */}
      <FilterMenu
        visible={docMenuOpen}
        title="Filter by document type"
        options={DOC_FILTERS}
        selected={docFilter}
        onSelect={(v) => setDocFilter(v as DocFilterValue)}
        onClose={() => setDocMenuOpen(false)}
      />

      {/* Detail / action sheet */}
      <Modal
        visible={!!activeRow}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveRow(null)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setActiveRow(null)}>
          <Pressable style={styles.detailSheet} onPress={(e) => e.stopPropagation()}>
            {activeRow && (
              <>
                <View style={styles.detailHeader}>
                  {activeRow.vendor_profile_picture ? (
                    <Image
                      source={{ uri: activeRow.vendor_profile_picture }}
                      style={styles.detailAvatar}
                    />
                  ) : (
                    <View style={[styles.detailAvatar, styles.detailAvatarFallback]}>
                      <Ionicons name="person" size={20} color={colors.textSecondary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detailName} numberOfLines={1}>
                      {activeRow.vendor_name}
                    </Text>
                    <Text style={styles.detailSub} numberOfLines={1}>
                      {activeRow.vendor_email || '—'}
                    </Text>
                  </View>
                  <StatusPill status={activeRow.status} />
                </View>

                <View style={styles.detailGrid}>
                  <DetailField label="Document Type" value={activeRow.document_type} />
                  <DetailField
                    label="Document Number"
                    value={activeRow.document_number || '—'}
                  />
                  <DetailField
                    label="Submitted"
                    value={
                      activeRow.submitted_at
                        ? new Date(activeRow.submitted_at).toLocaleString()
                        : '—'
                    }
                  />
                  <DetailField
                    label="Reviewed"
                    value={
                      activeRow.reviewed_at
                        ? new Date(activeRow.reviewed_at).toLocaleString()
                        : '—'
                    }
                  />
                  {(activeRow.attempt_count || 1) > 1 && (
                    <DetailField label="Attempts" value={String(activeRow.attempt_count)} />
                  )}
                </View>

                {activeRow.status === 'failed' && !!activeRow.failure_reason && (
                  <View style={styles.reasonBox}>
                    <Text style={styles.reasonLabel}>Failure reason (from Dojah)</Text>
                    <Text style={styles.reasonText}>{activeRow.failure_reason}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={() => openDocument(activeRow.document_file)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="document-outline" size={16} color={colors.bookanizerOrange} />
                  <Text style={styles.linkBtnText}>View document</Text>
                </TouchableOpacity>

                <View style={styles.actionRow}>
                  <ActionButton
                    label="Reject"
                    color={colors.danger}
                    bg={colors.dangerBg}
                    loading={updatingStatus === 'failed'}
                    disabled={!!updatingStatus}
                    onPress={() => handleUpdateStatus('failed')}
                  />
                  <ActionButton
                    label="Approve"
                    color={colors.textInverse}
                    bg={colors.success}
                    loading={updatingStatus === 'verified'}
                    disabled={!!updatingStatus}
                    onPress={() => handleUpdateStatus('verified')}
                  />
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

interface KycRowProps {
  row: KycSubmission;
  isLast: boolean;
  onPress: () => void;
}

const KycRow: React.FC<KycRowProps> = ({ row, isLast, onPress }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity
      style={[styles.row, !isLast && styles.rowBorder]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {row.vendor_profile_picture ? (
        <Image source={{ uri: row.vendor_profile_picture }} style={styles.rowAvatar} />
      ) : (
        <View style={[styles.rowAvatar, styles.rowAvatarFallback]}>
          <Ionicons name="person" size={16} color={colors.textSecondary} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {row.vendor_name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {row.document_type} · {row.document_number || 'No number'}
        </Text>
      </View>
      <StatusPill status={row.status} />
    </TouchableOpacity>
  );
};

const StatusPill: React.FC<{ status: KycStatus }> = ({ status }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const map: Record<KycStatus, { bg: string; color: string; label: string }> = {
    verified: { bg: colors.successBg, color: colors.success, label: 'Verified' },
    pending: { bg: colors.warningBg, color: colors.warning, label: 'Pending' },
    failed: { bg: colors.dangerBg, color: colors.danger, label: 'Failed' },
  };
  const tone = map[status] ?? map.pending;
  return (
    <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.statusPillText, { color: tone.color }]}>{tone.label}</Text>
    </View>
  );
};

const DetailField: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.detailField}>
      <Text style={styles.detailFieldLabel}>{label}</Text>
      <Text style={styles.detailFieldValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
};

interface FilterMenuProps {
  visible: boolean;
  title: string;
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

const FilterMenu: React.FC<FilterMenuProps> = ({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <Pressable style={styles.menuOverlay} onPress={onClose}>
      <View style={styles.menu}>
        <Text style={styles.menuTitle}>{title}</Text>
        {options.map((o) => {
          const active = o.value === selected;
          return (
            <TouchableOpacity
              key={o.value}
              style={styles.menuItem}
              onPress={() => {
                onSelect(o.value);
                onClose();
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.menuItemText,
                  active && { color: colors.bookanizerOrange, fontWeight: '700' },
                ]}
              >
                {o.label}
              </Text>
              {active && (
                <Ionicons name="checkmark" size={18} color={colors.bookanizerOrange} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </Pressable>
  </Modal>
  );
};

interface ActionButtonProps {
  label: string;
  color: string;
  bg: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  label,
  color,
  bg,
  loading,
  disabled,
  onPress,
}) => {
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity
      style={[styles.actionBtn, { backgroundColor: bg }, disabled && styles.actionBtnDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[styles.actionBtnText, { color }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginTop: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    padding: 0,
  },
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  filterPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    gap: spacing.xs,
  },
  filterPillText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
    flexShrink: 1,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.divider },
  rowAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  rowSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  statusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  statusPillText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  paginationText: { fontSize: fontSize.xs, color: colors.textSecondary },
  paginationButtons: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pageBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBtnDisabled: { opacity: 0.5 },
  pageIndicator: { fontSize: fontSize.xs, color: colors.textPrimary, fontWeight: '600' },

  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  menu: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  menuTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  menuItemText: { fontSize: fontSize.md, color: colors.textPrimary },

  detailSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  detailAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.divider },
  detailAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
  detailName: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  detailSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  detailField: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  detailFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  detailFieldValue: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
  reasonBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  reasonLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.danger,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  reasonText: { fontSize: fontSize.sm, color: colors.danger, fontWeight: '500' },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  linkBtnText: {
    fontSize: fontSize.sm,
    color: colors.bookanizerOrange,
    fontWeight: '600',
  },
  actionRow: { flexDirection: 'row', gap: spacing.md },
  actionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  actionBtnDisabled: { opacity: 0.6 },
  actionBtnText: { fontSize: fontSize.sm, fontWeight: '700' },
});
