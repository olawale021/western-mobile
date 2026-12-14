import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../../services/api';
import {
  SupportTicket,
  SupportTicketsStats,
} from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { SupportTicketsTable } from '../../../components/admin/SupportTicketsTable';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type StatusFilter = 'all' | 'open' | 'in-progress' | 'resolved' | 'closed';
type PriorityFilter = 'all' | 'low' | 'medium' | 'high' | 'urgent';

const STATUS_FILTERS: { label: string; value: StatusFilter }[] = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In Progress', value: 'in-progress' },
  { label: 'Resolved', value: 'resolved' },
  { label: 'Closed', value: 'closed' },
];

const PRIORITY_FILTERS: { label: string; value: PriorityFilter }[] = [
  { label: 'All Priorities', value: 'all' },
  { label: 'Low', value: 'low' },
  { label: 'Medium', value: 'medium' },
  { label: 'High', value: 'high' },
  { label: 'Urgent', value: 'urgent' },
];

const PAGE_SIZE = 10;

export default function TicketsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [list, setList] = useState<SupportTicket[] | null>(null);
  const [stats, setStats] = useState<SupportTicketsStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');

  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [priorityMenuOpen, setPriorityMenuOpen] = useState(false);

  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const tableY = useRef(0);

  const scrollToTable = () => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, tableY.current - 16), animated: true });
    });
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, priorityFilter]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, listRes] = await Promise.all([
        adminApi.getSupportTicketsStats(),
        adminApi.getAllSupportTickets({
          status: statusFilter,
          priority: priorityFilter,
          search: debouncedSearch || undefined,
          page,
          limit: PAGE_SIZE,
        }),
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (listRes.success) {
        setList(listRes.data ?? []);
        setTotal(listRes.pagination?.total ?? 0);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const activeStatusLabel =
    STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? 'All Statuses';
  const activePriorityLabel =
    PRIORITY_FILTERS.find((f) => f.value === priorityFilter)?.label ?? 'All Priorities';

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        ref={scrollRef}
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
        <Text style={styles.title}>Support & Complaints</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={styles.gridRow}>
          <StatGridCard label="Total Tickets" value={stats?.total ?? 0} />
          <StatGridCard
            label="Open Tickets"
            value={stats?.open ?? 0}
            accent="yellow"
            onPress={() => {
              setStatusFilter((c) => (c === 'open' ? 'all' : 'open'));
              scrollToTable();
            }}
            active={statusFilter === 'open'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Resolved Tickets"
            value={stats?.resolved ?? 0}
            accent="green"
            onPress={() => {
              setStatusFilter((c) => (c === 'resolved' ? 'all' : 'resolved'));
              scrollToTable();
            }}
            active={statusFilter === 'resolved'}
          />
          <StatGridCard
            label="Satisfaction Rate"
            value={`${(stats?.satisfactionScore ?? 0).toFixed(1)}/5`}
          />
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by ticket ID, name, email or subject"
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
        <View style={styles.filtersRow}>
          <TouchableOpacity
            style={styles.filterPill}
            onPress={() => setStatusMenuOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.filterPillText} numberOfLines={1}>
              {activeStatusLabel}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.filterPill}
            onPress={() => setPriorityMenuOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.filterPillText} numberOfLines={1}>
              {activePriorityLabel}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Tickets table */}
        <View
          style={styles.section}
          onLayout={(e) => {
            tableY.current = e.nativeEvent.layout.y;
          }}
        >
          <SupportTicketsTable
            data={list}
            loading={loading}
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPageChange={setPage}
          />
        </View>
      </ScrollView>

      {/* Status filter modal */}
      <Modal
        visible={statusMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setStatusMenuOpen(false)}>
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
                    setStatusMenuOpen(false);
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
          </View>
        </Pressable>
      </Modal>

      {/* Priority filter modal */}
      <Modal
        visible={priorityMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPriorityMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setPriorityMenuOpen(false)}>
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Filter by priority</Text>
            {PRIORITY_FILTERS.map((f) => {
              const active = f.value === priorityFilter;
              return (
                <TouchableOpacity
                  key={f.value}
                  style={styles.menuItem}
                  onPress={() => {
                    setPriorityFilter(f.value);
                    setPriorityMenuOpen(false);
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
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  section: { marginTop: spacing.sm },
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
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    padding: 0,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  filterPillText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
    flexShrink: 1,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    width: '85%',
    maxWidth: 360,
  },
  menuTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  menuItemText: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
  },
});
