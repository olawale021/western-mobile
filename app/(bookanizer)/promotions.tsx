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
import { adminApi } from '../../services/api';
import { Promotion, PromotionStats } from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { PromotionsTable } from '../../components/admin/PromotionsTable';
import { GiftsTab } from '../../components/admin/GiftsTab';
import { CreatePromotionModal } from '../../components/admin/CreatePromotionModal';
import { useAuth } from '../../contexts/AuthContext';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type MainTab = 'promos' | 'gifts';
type StatusFilter = 'all' | 'active' | 'scheduled' | 'expired';

const STATUS_FILTERS: { label: string; value: StatusFilter }[] = [
  { label: 'All Promotions', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Expired', value: 'expired' },
];

const PAGE_SIZE = 5;

export default function PromotionsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [mainTab, setMainTab] = useState<MainTab>('promos');
  const [list, setList] = useState<Promotion[] | null>(null);
  const [stats, setStats] = useState<PromotionStats | null>(null);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const { isSuperAdmin } = useAuth();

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

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getPromotions(statusFilter);
      if (res.success && res.data) {
        setList(res.data.promotions);
        setStats(res.data.stats);
      } else {
        setError(res.message || 'Failed to load promotions');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset page on filter/search change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  // Local search filter on code/name
  const filtered = useMemo(() => {
    if (!list) return null;
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.promo_code?.toLowerCase().includes(q) ||
        p.promo_name?.toLowerCase().includes(q)
    );
  }, [list, search]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const activeFilterLabel =
    STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? 'All Promotions';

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
        <View style={styles.titleRow}>
          <Text style={styles.title}>Promotions & Gifts</Text>
          {isSuperAdmin && mainTab === 'promos' ? (
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => setCreateOpen(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={18} color={colors.textInverse} />
              <Text style={styles.createBtnText}>Create</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, mainTab === 'promos' && styles.tabBtnActive]}
            onPress={() => setMainTab('promos')}
          >
            <Text style={[styles.tabText, mainTab === 'promos' && styles.tabTextActive]}>
              Promo codes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, mainTab === 'gifts' && styles.tabBtnActive]}
            onPress={() => setMainTab('gifts')}
          >
            <Text style={[styles.tabText, mainTab === 'gifts' && styles.tabTextActive]}>
              Gifts
            </Text>
          </TouchableOpacity>
        </View>

        {mainTab === 'gifts' ? (
          <GiftsTab />
        ) : (
          <>
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={{ gap: spacing.md }}>
          <StatGridCard
            label="Active Promotions"
            value={stats?.activePromotions ?? 0}
            accent="green"
            style={styles.fullWidthCard}
            onPress={() => {
              setStatusFilter((c) => (c === 'active' ? 'all' : 'active'));
              scrollToTable();
            }}
            active={statusFilter === 'active'}
          />
          <StatGridCard
            label="Expired Promotions"
            value={stats?.expiredPromotions ?? 0}
            accent="red"
            style={styles.fullWidthCard}
            onPress={() => {
              setStatusFilter((c) => (c === 'expired' ? 'all' : 'expired'));
              scrollToTable();
            }}
            active={statusFilter === 'expired'}
          />
          <StatGridCard
            label="Total Redemptions"
            value={stats?.totalRedemptions ?? 0}
            style={styles.fullWidthCard}
          />
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by code or name"
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="characters"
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

        {/* Promotions table */}
        <View
          style={styles.section}
          onLayout={(e) => {
            tableY.current = e.nativeEvent.layout.y;
          }}
        >
          <PromotionsTable
            data={filtered}
            loading={loading}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </View>
          </>
        )}
      </ScrollView>

      {/* Filter modal */}
      <Modal
        visible={statusMenuOpen && mainTab === 'promos'}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setStatusMenuOpen(false)}>
          <Pressable style={styles.menu} onPress={(e) => e.stopPropagation()}>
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
          </Pressable>
        </Pressable>
      </Modal>

      <CreatePromotionModal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={load}
      />
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bookanizerOrange,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  createBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  tabBtnActive: {
    backgroundColor: colors.bookanizerOrange,
  },
  tabText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#fff',
  },
  fullWidthCard: { flex: undefined, minHeight: 80 },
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
