import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  BookingRow,
  BookingStats,
  BookingsListResponse,
} from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { BookingsTable } from '../../../components/admin/BookingsTable';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type StatusFilter =
  | 'all'
  | 'today'
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'expired';

const STATUS_FILTERS: { label: string; value: StatusFilter }[] = [
  { label: 'All Bookings', value: 'all' },
  { label: 'Today', value: 'today' },
  { label: 'Pending', value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Expired', value: 'expired' },
];

const PAGE_SIZE = 10;

export default function BookingsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [stats, setStats] = useState<BookingStats | null>(null);
  const [resp, setResp] = useState<BookingsListResponse | null>(null);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset to page 1 when filter/search changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, listRes] = await Promise.all([
        adminApi.getBookingStats(),
        adminApi.getAllBookings({
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
        }),
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (listRes.success && listRes.data) setResp(listRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Status filter is client-side because the server endpoint doesn't accept it
  const filteredBookings = useMemo<BookingRow[]>(() => {
    const all = resp?.bookings ?? [];
    if (statusFilter === 'all') return all;
    if (statusFilter === 'today') {
      const today = new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return all.filter((b) => b.date === today);
    }
    return all.filter((b) => b.booking_status === statusFilter);
  }, [resp, statusFilter]);

  const total = statusFilter === 'all' ? resp?.total ?? 0 : filteredBookings.length;

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const activeFilterLabel =
    STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? 'All Bookings';

  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const tableY = useRef(0);

  const toggleSegment = (next: StatusFilter) => {

    setStatusFilter((cur) => (cur === next ? 'all' : next));
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, tableY.current - 16), animated: true });
    });
  };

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
        <Text style={styles.title}>Bookings</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stat tiles (clickable filters) */}
        <View style={styles.gridRow}>
          <StatGridCard
            label="Today's Bookings"
            value={stats?.today ?? 0}
            onPress={() => toggleSegment('today')}
            active={statusFilter === 'today'}
          />
          <StatGridCard
            label="Completed Bookings"
            value={stats?.completed ?? 0}
            accent="green"
            onPress={() => toggleSegment('completed')}
            active={statusFilter === 'completed'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Pending Bookings"
            value={stats?.pending ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('pending')}
            active={statusFilter === 'pending'}
          />
          <StatGridCard
            label="Expired Bookings"
            value={stats?.expired ?? 0}
            accent="red"
            onPress={() => toggleSegment('expired')}
            active={statusFilter === 'expired'}
          />
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by booking ID, vendor or service"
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

        {/* Filter dropdown */}
        <TouchableOpacity
          style={styles.filterRow}
          onPress={() => setStatusMenuOpen(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="options-outline" size={18} color={colors.textPrimary} />
          <Text style={styles.filterLabel}>
            <Text style={styles.filterValue}>{activeFilterLabel}</Text>
          </Text>
          <Ionicons
            name="chevron-down"
            size={18}
            color={colors.textPrimary}
            style={{ marginLeft: 'auto' }}
          />
        </TouchableOpacity>

        {/* Bookings table */}
        <View
          style={styles.section}
          onLayout={(e) => {
            tableY.current = e.nativeEvent.layout.y;
          }}
        >
          <BookingsTable
            data={filteredBookings}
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
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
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
  filterRow: {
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
  filterLabel: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  filterValue: { color: colors.textPrimary, fontWeight: '600' },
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
