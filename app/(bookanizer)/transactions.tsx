import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { Ionicons } from '@expo/vector-icons';
import { AdminScreen } from '../../components/admin/AdminScreen';
import { RecentTransactionsList } from '../../components/admin/RecentTransactionsList';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { adminApi } from '../../services/api';
import { AdminTransaction } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type StatusFilter = 'all' | 'Successful' | 'Pending' | 'Failed';

const STATUS_FILTERS: { label: string; value: StatusFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Successful', value: 'Successful' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Failed', value: 'Failed' },
];

const PAGE_SIZE = 10;

export default function TransactionsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [data, setData] = useState<AdminTransaction[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusSummary, setStatusSummary] = useState({
    successful: 0,
    pending: 0,
    failed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');

  // Fetches a single page from the server. The server owns pagination
  // (page / limit / total / totalPages), so the list is no longer capped.
  const load = useCallback(async (targetPage: number) => {
    setError(null);
    try {
      const res = await adminApi.getRecentTransactions(PAGE_SIZE, targetPage);
      if (res.success && res.data) {
        setData(res.data);
        if (res.pagination) {
          setTotal(res.pagination.total);
          setTotalPages(Math.max(1, res.pagination.totalPages));
        }
        if (res.statusSummary) {
          setStatusSummary(res.statusSummary);
        }
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(page);
  }, [page, load]);

  // Status counts come from the server across all transactions.
  const globalStats = statusSummary;

  // Status filter applies within the loaded page (the server cannot filter
  // by display status).
  const visible = useMemo(() => {
    if (!data) return null;
    if (statusFilter === 'all') return data;
    return data.filter((tx) => tx.status === statusFilter);
  }, [data, statusFilter]);

  const safePage = Math.min(page, totalPages);
  const pageStart = data && data.length > 0 ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const pageEnd = data ? (safePage - 1) * PAGE_SIZE + data.length : 0;

  const goToPage = (next: number) => {
    const clamped = Math.min(totalPages, Math.max(1, next));
    if (clamped === page) return;
    setLoading(true);
    setPage(clamped);
  };

  const onRefresh = () => {
    setRefreshing(true);
    load(page);
  };

  const activeFilterLabel =
    STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? 'All';

  useEffect(() => {
    setPageInput(String(safePage));
  }, [safePage]);

  const paginationFooter =
    total > 0 ? (
      <Pagination
        page={safePage}
        pageInput={pageInput}
        onPageInputChange={(text) => {
          const digits = text.replace(/[^\d]/g, '');
          setPageInput(digits);
          if (!digits) return;
          const parsed = Number.parseInt(digits, 10);
          if (!Number.isFinite(parsed)) return;
          goToPage(parsed);
        }}
        totalPages={totalPages}
        total={total}
        pageStart={pageStart}
        pageEnd={pageEnd}
        disabled={loading}
        onPrev={() => goToPage(safePage - 1)}
        onNext={() => goToPage(safePage + 1)}
      />
    ) : null;

  return (
    <AdminScreen footer={paginationFooter}>
      <ScrollView
        style={styles.scrollView}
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
        {/* Title row + filter dropdown */}
        <View style={styles.titleRow}>
          <Text style={styles.title}>All Transactions</Text>
          <TouchableOpacity
            style={styles.filterBtn}
            onPress={() => setFilterMenuOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.filterBtnText}>{activeFilterLabel}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stat tiles */}
        <View style={styles.gridRow}>
          <StatGridCard label="Total" value={total} />
          <StatGridCard label="Successful" value={globalStats.successful} accent="green" />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard label="Pending" value={globalStats.pending} accent="yellow" />
          <StatGridCard label="Failed" value={globalStats.failed} accent="red" />
        </View>
        <Text style={styles.statNote}>
          Counts reflect all transactions across every page.
        </Text>

        {/* List */}
        <View style={styles.section}>
          <RecentTransactionsList data={visible} loading={loading} />
        </View>
      </ScrollView>

      {/* Filter dropdown modal */}
      <Modal
        visible={filterMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setFilterMenuOpen(false)}>
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Filter by status</Text>
            {STATUS_FILTERS.map((f) => {
              const active = f.value === statusFilter;
              return (
                <TouchableOpacity
                  key={f.value}
                  style={styles.menuItem}
                  onPress={() => {
                    setStatusFilter(f.value);
                    setFilterMenuOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.menuItemText,
                      active && { color: colors.bookanizerOrange, fontWeight: '700' },
                    ]}
                  >
                    {f.label}
                  </Text>
                  {active && (
                    <Ionicons name="checkmark" size={18} color={colors.bookanizerOrange} />
                  )}
                </TouchableOpacity>
              );
            })}
            <Text style={styles.menuHint}>
              Status filtering applies to the current page only.
            </Text>
          </View>
        </Pressable>
      </Modal>
    </AdminScreen>
  );
}

interface PaginationProps {
  page: number;
  pageInput: string;
  onPageInputChange: (value: string) => void;
  totalPages: number;
  total: number;
  pageStart: number;
  pageEnd: number;
  disabled?: boolean;
  onPrev: () => void;
  onNext: () => void;
}

const Pagination: React.FC<PaginationProps> = ({
  page,
  pageInput,
  onPageInputChange,
  totalPages,
  total,
  pageStart,
  pageEnd,
  disabled,
  onPrev,
  onNext,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const prevDisabled = disabled || page <= 1;
  const nextDisabled = disabled || page >= totalPages;
  return (
    <View style={styles.pagination}>
      <Text style={styles.paginationText}>
        Showing {pageStart} – {pageEnd} of {total}
      </Text>
      <View style={styles.paginationButtons}>
        <TouchableOpacity
          style={[styles.pageBtn, prevDisabled && styles.pageBtnDisabled]}
          onPress={onPrev}
          disabled={prevDisabled}
          hitSlop={6}
        >
          <Ionicons
            name="chevron-back"
            size={16}
            color={prevDisabled ? colors.textTertiary : colors.textPrimary}
          />
        </TouchableOpacity>
        <Text style={styles.pageIndicator}>
          {page} / {totalPages}
        </Text>
        <TextInput
          value={pageInput}
          onChangeText={onPageInputChange}
          keyboardType="number-pad"
          returnKeyType="done"
          style={styles.pageInput}
          placeholder="Page"
          placeholderTextColor={colors.textTertiary}
        />
        <TouchableOpacity
          style={[styles.pageBtn, nextDisabled && styles.pageBtnDisabled]}
          onPress={onNext}
          disabled={nextDisabled}
          hitSlop={6}
        >
          <Ionicons
            name="chevron-forward"
            size={16}
            color={nextDisabled ? colors.textTertiary : colors.textPrimary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  filterBtnText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  statNote: { fontSize: fontSize.xs, color: colors.textTertiary, lineHeight: 16 },
  section: { marginTop: spacing.sm },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  scrollView: { flex: 1 },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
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
  pageInput: {
    width: 52,
    height: 30,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    fontSize: fontSize.xs,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: spacing.xs,
    backgroundColor: colors.surface,
  },
  goBtn: {
    height: 30,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  goBtnText: {
    fontSize: fontSize.xs,
    color: colors.textPrimary,
    fontWeight: '600',
  },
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
  menuHint: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    marginTop: spacing.sm,
  },
});
