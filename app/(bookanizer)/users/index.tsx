import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import { router } from 'expo-router';
import { adminApi } from '../../../services/api';
import {
  UserGrowthPoint,
  UserRow,
  UserStats,
  WaitlistEntry,
  WaitlistResponse,
} from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { UserGrowthChart } from '../../../components/admin/UserGrowthChart';
import { UsersTable } from '../../../components/admin/UsersTable';
import { WaitlistTable } from '../../../components/admin/WaitlistTable';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type WaitlistType = 'all' | 'client' | 'vendor';

type UserSort = 'newest' | 'active' | 'bookings';

const USER_SORT_OPTIONS: { label: string; value: UserSort }[] = [
  { label: 'Newest First', value: 'newest' },
  { label: 'Active Users', value: 'active' },
  { label: 'Most Bookings', value: 'bookings' },
];

type UserSegment =
  | ''
  | 'active_status'
  | 'inactive'
  | 'new_24h'
  | 'new_7d'
  | 'new_30d'
  | 'oauth'
  | 'email_auth'
  | 'two_factor'
  | 'with_pic'
  | 'without_pic'
  | 'profile_complete'
  | 'active_30d'
  | 'with_bookings'
  | 'no_bookings'
  | 'repeat'
  | 'dormant';

const USER_SEGMENT_LABELS: Record<Exclude<UserSegment, ''>, string> = {
  active_status: 'Active',
  inactive: 'Inactive',
  new_24h: 'New (24Hrs)',
  new_7d: 'New (7D)',
  new_30d: 'New (30D)',
  oauth: 'OAuth signup',
  email_auth: 'Email signup',
  two_factor: '2FA enabled',
  with_pic: 'With profile picture',
  without_pic: 'Without profile picture',
  profile_complete: 'Complete profile',
  active_30d: 'Active (30D booked)',
  with_bookings: 'With bookings',
  no_bookings: 'No bookings',
  repeat: 'Repeat (>1 booking)',
  dormant: 'Dormant',
};

export default function UsersScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [stats, setStats] = useState<UserStats | null>(null);
  const [list, setList] = useState<UserRow[] | null>(null);
  const [growth, setGrowth] = useState<UserGrowthPoint[] | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistResponse | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [segment, setSegment] = useState<UserSegment>('');
  const [sort, setSort] = useState<UserSort>('newest');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const [waitlistSearch, setWaitlistSearch] = useState('');
  const [debouncedWaitlistSearch, setDebouncedWaitlistSearch] = useState('');
  const [waitlistType, setWaitlistType] = useState<WaitlistType>('all');

  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const tableY = useRef(0);

  const toggleSegment = (next: UserSegment) => {
    setSegment((current) => (current === next ? '' : next));
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, tableY.current - 16), animated: true });
    });
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce searches
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedWaitlistSearch(waitlistSearch.trim()), 300);
    return () => clearTimeout(t);
  }, [waitlistSearch]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, listRes, growthRes, waitlistRes] = await Promise.all([
        adminApi.getUserStats(),
        adminApi.getUsers({
          search: debouncedSearch || undefined,
          sort,
          segment: segment || undefined,
        }),
        adminApi.getUserGrowth(7),
        adminApi.getWaitlist({
          search: debouncedWaitlistSearch || undefined,
          userType: waitlistType,
          limit: 50,
        }),
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (listRes.success && listRes.data) setList(listRes.data);
      if (growthRes.success && growthRes.data) setGrowth(growthRes.data);
      if (waitlistRes.success && waitlistRes.data) setWaitlist(waitlistRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, segment, sort, debouncedWaitlistSearch, waitlistType]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handleAddUser = () => {
    Alert.alert(
      'Add User',
      'Users sign up themselves through the Bookanizer mobile app or web. New signups appear here automatically.',
      [{ text: 'OK' }]
    );
  };

  const fmtPctDelta = (n?: number) => {
    if (n === undefined || n === null) return '';
    const sign = n > 0 ? '+' : '';
    return `${sign}${n}% vs prior period`;
  };

  const waitlistEntries = waitlist?.entries ?? null;
  const waitlistStats = waitlist?.stats;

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
        {/* Title row */}
        <View style={styles.titleRow}>
          <Text style={styles.title}>User{'\n'}Management</Text>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={handleAddUser}
            activeOpacity={0.8}
          >
            <Text style={styles.addBtnText}>Add User</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by name, email or phone"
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

        <TouchableOpacity
          style={styles.sortRow}
          onPress={() => setSortMenuOpen(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="options-outline" size={18} color={colors.textPrimary} />
          <Text style={styles.sortLabel}>
            Sort by:{' '}
            <Text style={styles.sortValue}>
              {USER_SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Newest First'}
            </Text>
          </Text>
          <Ionicons
            name="chevron-down"
            size={18}
            color={colors.textPrimary}
            style={{ marginLeft: 'auto' }}
          />
        </TouchableOpacity>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Top stat grid */}
        <View style={styles.gridRow}>
          <StatGridCard
            label="Total Users"
            value={stats?.totalUsers ?? 0}
            onPress={() => setSegment('')}
            active={segment === ''}
          />
          <StatGridCard
            label="Active (30D Booked)"
            value={stats?.activeLast30d ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('active_30d')}
            active={segment === 'active_30d'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="New (24Hrs)"
            value={stats?.newUsers24h ?? 0}
            accent="green"
            onPress={() => toggleSegment('new_24h')}
            active={segment === 'new_24h'}
          />
          <StatGridCard
            label="New (30D)"
            value={stats?.newUsers30d ?? 0}
            onPress={() => toggleSegment('new_30d')}
            active={segment === 'new_30d'}
          />
        </View>

        {/* User Growth */}
        <View style={styles.section}>
          <UserGrowthChart data={growth} loading={loading} />
        </View>

        {/* Status */}
        <SectionHeading>Status</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Active"
            value={stats?.activeUsers ?? 0}
            accent="green"
            onPress={() => toggleSegment('active_status')}
            active={segment === 'active_status'}
          />
          <StatGridCard
            label="Inactive"
            value={stats?.inactiveUsers ?? 0}
            accent="red"
            onPress={() => toggleSegment('inactive')}
            active={segment === 'inactive'}
          />
        </View>

        {/* Growth */}
        <SectionHeading>Growth</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="New (7D)"
            value={stats?.newUsers7d ?? 0}
            subline={fmtPctDelta(stats?.newUsers7dDelta)}
            sublineTone={(stats?.newUsers7dDelta ?? 0) >= 0 ? 'positive' : 'negative'}
            onPress={() => toggleSegment('new_7d')}
            active={segment === 'new_7d'}
          />
          <StatGridCard
            label="New (30D)"
            value={stats?.newUsers30d ?? 0}
            subline={fmtPctDelta(stats?.newUsers30dDelta)}
            sublineTone={(stats?.newUsers30dDelta ?? 0) >= 0 ? 'positive' : 'negative'}
            onPress={() => toggleSegment('new_30d')}
            active={segment === 'new_30d'}
          />
        </View>

        {/* Engagement */}
        <SectionHeading>Engagement</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="With > 1 Booking"
            value={stats?.repeatClients ?? 0}
            onPress={() => toggleSegment('repeat')}
            active={segment === 'repeat'}
          />
          <StatGridCard
            label="No Bookings"
            value={stats?.noBookings ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('no_bookings')}
            active={segment === 'no_bookings'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="With Bookings"
            value={stats?.withBookings ?? 0}
            onPress={() => toggleSegment('with_bookings')}
            active={segment === 'with_bookings'}
          />
          <StatGridCard
            label="Dormant"
            value={stats?.dormant ?? 0}
            accent="red"
            onPress={() => toggleSegment('dormant')}
            active={segment === 'dormant'}
          />
        </View>
        <Text style={styles.subtle}>
          Avg bookings per user: {stats?.avgBookingsPerUser ?? 0}
        </Text>

        {/* Acquisition */}
        <SectionHeading>Acquisition</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Email/Password"
            value={stats?.emailUsers ?? 0}
            onPress={() => toggleSegment('email_auth')}
            active={segment === 'email_auth'}
          />
          <StatGridCard
            label="OAuth"
            value={stats?.oauthUsers ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('oauth')}
            active={segment === 'oauth'}
          />
        </View>

        {/* Quality & Risk */}
        <SectionHeading>Quality & Risk</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="2FA Enabled"
            value={`${(stats?.twoFactorEnabled ?? 0).toLocaleString()} (${
              stats?.twoFactorAdoptionPct ?? 0
            }%)`}
            onPress={() => toggleSegment('two_factor')}
            active={segment === 'two_factor'}
          />
          <StatGridCard
            label="With Profile Picture"
            value={stats?.withProfilePicture ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('with_pic')}
            active={segment === 'with_pic'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Without Profile Picture"
            value={stats?.withoutProfilePicture ?? 0}
            accent="red"
            onPress={() => toggleSegment('without_pic')}
            active={segment === 'without_pic'}
          />
          <StatGridCard
            label="Profile Complete"
            value={stats?.profileComplete ?? 0}
            accent="green"
            onPress={() => toggleSegment('profile_complete')}
            active={segment === 'profile_complete'}
          />
        </View>

        {/* Active filter banner */}
        {segment !== '' && (
          <View style={styles.filterBanner}>
            <Ionicons name="funnel" size={14} color={colors.bookanizerOrange} />
            <Text style={styles.filterBannerText}>
              Filtered by:{' '}
              <Text style={styles.filterBannerTextStrong}>
                {USER_SEGMENT_LABELS[segment]}
              </Text>
            </Text>
            <TouchableOpacity
              onPress={() => setSegment('')}
              style={styles.filterClearBtn}
              hitSlop={6}
            >
              <Text style={styles.filterClearText}>Clear</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Users Table */}
        <View
          style={styles.section}
          onLayout={(e) => {
            tableY.current = e.nativeEvent.layout.y;
          }}
        >
          <UsersTable
            data={list}
            loading={loading}
            pageSize={5}
            onRowPress={(u) =>
              router.push({ pathname: '/(bookanizer)/users/[id]', params: { id: u.client_id } })
            }
          />
        </View>

        {/* Waitlist */}
        <SectionHeading>Waitlist</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard label="Total Waitlist" value={waitlistStats?.total ?? 0} />
          <StatGridCard
            label="Clients"
            value={waitlistStats?.clients ?? 0}
            accent="yellow"
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard label="Beauticians" value={waitlistStats?.vendors ?? 0} />
          <View style={{ flex: 1 }} />
        </View>

        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search waitlist by name or email"
            placeholderTextColor={colors.textTertiary}
            value={waitlistSearch}
            onChangeText={setWaitlistSearch}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {waitlistSearch.length > 0 && (
            <TouchableOpacity onPress={() => setWaitlistSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.typeChips}>
          {(['all', 'client', 'vendor'] as WaitlistType[]).map((t) => {
            const active = waitlistType === t;
            const label = t === 'all' ? 'All types' : t === 'client' ? 'Clients' : 'Beauticians';
            return (
              <TouchableOpacity
                key={t}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setWaitlistType(t)}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.section}>
          <WaitlistTable
            data={waitlistEntries}
            loading={loading}
            pageSize={5}
          />
        </View>
      </ScrollView>

      {/* Sort dropdown modal */}
      <Modal
        visible={sortMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortMenuOpen(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setSortMenuOpen(false)}>
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Sort by</Text>
            {USER_SORT_OPTIONS.map((opt) => {
              const active = opt.value === sort;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={styles.menuItem}
                  onPress={() => {
                    setSort(opt.value);
                    setSortMenuOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.menuItemText,
                      active && { color: colors.bookanizerOrange, fontWeight: '700' },
                    ]}
                  >
                    {opt.label}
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

const SectionHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.sectionHeading}>{children}</Text>;
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  addBtn: {
    backgroundColor: colors.bookanizerOrange,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  addBtnText: {
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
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
  sortRow: {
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
  sortLabel: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500' },
  sortValue: { color: colors.textTertiary },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  section: {
    marginTop: spacing.sm,
  },
  sectionHeading: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  subtle: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: -spacing.sm,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  filterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFF1EA',
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    marginTop: spacing.md,
  },
  filterBannerText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  filterBannerTextStrong: {
    fontWeight: '700',
    color: colors.bookanizerOrange,
  },
  filterClearBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  filterClearText: {
    color: colors.bookanizerOrange,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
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
  typeChips: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  chipText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  chipTextActive: { color: colors.textInverse, fontWeight: '600' },
});
