import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  MostBookedService,
  MostBookedVendor,
  UserGrowthPoint,
  VendorRow,
  VendorStats,
} from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatGridCard } from '../../../components/admin/StatGridCard';
import { MostBookedVendorsList } from '../../../components/admin/MostBookedVendorsList';
import { MostBookedServicesChart } from '../../../components/admin/MostBookedServicesChart';
import { UserGrowthChart } from '../../../components/admin/UserGrowthChart';
import { BeauticiansTable } from '../../../components/admin/BeauticiansTable';
import { AddBeauticianModal } from '../../../components/admin/AddBeauticianModal';
import { useAuth } from '../../../contexts/AuthContext';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type VendorSegment =
  | ''
  | 'active_status'
  | 'pending'
  | 'inactive'
  | 'verified'
  | 'unverified'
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
  | 'dormant'
  | 'plan_free'
  | 'plan_trial';

type VendorSort = 'active' | 'newest' | 'bookings';

const SORT_OPTIONS: { label: string; value: VendorSort }[] = [
  { label: 'Active Vendors', value: 'active' },
  { label: 'Newest First', value: 'newest' },
  { label: 'Most Bookings', value: 'bookings' },
];

const SEGMENT_LABELS: Record<Exclude<VendorSegment, ''>, string> = {
  active_status: 'Active',
  pending: 'Pending Approval',
  inactive: 'Inactive',
  verified: 'Verified',
  unverified: 'Unverified',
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
  with_bookings: 'Active booked',
  no_bookings: 'No bookings',
  repeat: 'Repeat (>1 booking)',
  dormant: 'Dormant',
  plan_free: 'Free plan',
  plan_trial: 'Trial plan',
};

export default function BeauticiansIndexScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [stats, setStats] = useState<VendorStats | null>(null);
  const [list, setList] = useState<VendorRow[] | null>(null);
  const [topVendors, setTopVendors] = useState<MostBookedVendor[] | null>(null);
  const [topServices, setTopServices] = useState<MostBookedService[] | null>(null);
  const [growth, setGrowth] = useState<UserGrowthPoint[] | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [segment, setSegment] = useState<VendorSegment>('');
  const [sort, setSort] = useState<VendorSort>('active');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const tableY = useRef(0);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Debounce location filter
  useEffect(() => {
    const t = setTimeout(() => setDebouncedLocation(locationFilter.trim()), 300);
    return () => clearTimeout(t);
  }, [locationFilter]);

  // When user taps a stat card, toggle the matching segment filter and scroll to table
  const toggleSegment = (next: VendorSegment) => {
    setSegment((current) => (current === next ? '' : next));
    // Scroll to table after state settles so filtered results are visible
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, tableY.current - 16), animated: true });
    });
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsRes, listRes, topVendorsRes, topServicesRes, growthRes] = await Promise.all([
        adminApi.getVendorStats(),
        adminApi.getVendors({
          search: debouncedSearch || undefined,
          location: debouncedLocation || undefined,
          sort,
          segment: segment || undefined,
        }),
        adminApi.getMostBookedVendors('all', 5),
        adminApi.getMostBookedServices('all'),
        adminApi.getUserGrowth(7),
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (listRes.success && listRes.data) setList(listRes.data);
      if (topVendorsRes.success && topVendorsRes.data) setTopVendors(topVendorsRes.data);
      if (topServicesRes.success && topServicesRes.data) setTopServices(topServicesRes.data);
      if (growthRes.success && growthRes.data) setGrowth(growthRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, debouncedLocation, segment, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const { isSuperAdmin } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const handleAddBeautician = () => {
    if (isSuperAdmin) { setShowAdd(true); return; }
    Alert.alert(
      'Add Beautician',
      'Only super admins can create beautician accounts. Beauticians can also sign up themselves in the Bookanizer app.',
      [{ text: 'OK' }]
    );
  };

  const fmtPctDelta = (n?: number) => {
    if (n === undefined || n === null) return '';
    const sign = n > 0 ? '+' : '';
    return `${sign}${n}% vs prior period`;
  };

  return (
    <View style={styles.container}>
      <AdminHeader />
      <AddBeauticianModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onCreated={(id) => router.push({ pathname: '/(bookanizer)/beauticians/[id]', params: { id } })}
      />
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
          <Text style={styles.title}>Beautician{'\n'}Management</Text>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={handleAddBeautician}
            activeOpacity={0.8}
          >
            <Text style={styles.addBtnText}>Add Beautician</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by business name, name or category"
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

        {/* Location filter */}
        <View style={styles.searchRow}>
          <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Filter by location"
            placeholderTextColor={colors.textTertiary}
            value={locationFilter}
            onChangeText={setLocationFilter}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {locationFilter.length > 0 && (
            <TouchableOpacity onPress={() => setLocationFilter('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Sort dropdown */}
        <TouchableOpacity
          style={styles.sortRow}
          onPress={() => setSortMenuOpen(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="options-outline" size={18} color={colors.textPrimary} />
          <Text style={styles.sortLabel}>
            Sort by:{' '}
            <Text style={styles.sortValue}>
              {SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Active Vendors'}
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

        {/* Top stat grid (4 cards in 2x2) */}
        <View style={styles.gridRow}>
          <StatGridCard
            label="Total Beauticians"
            value={stats?.totalVendors ?? 0}
            onPress={() => setSegment('')}
            active={segment === ''}
          />
          <StatGridCard
            label="Active Booked"
            value={stats?.withBookings ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('with_bookings')}
            active={segment === 'with_bookings'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="New (24Hrs)"
            value={stats?.newVendors24h ?? 0}
            accent="green"
            onPress={() => toggleSegment('new_24h')}
            active={segment === 'new_24h'}
          />
          <StatGridCard
            label="New (30D)"
            value={stats?.newVendors30d ?? 0}
            onPress={() => toggleSegment('new_30d')}
            active={segment === 'new_30d'}
          />
        </View>

        {/* Most booked beauticians */}
        <View style={styles.section}>
          <MostBookedVendorsList data={topVendors} loading={loading} />
        </View>

        {/* Most booked services */}
        <View style={styles.section}>
          <MostBookedServicesChart data={topServices} loading={loading} />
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
            value={stats?.activeVendors ?? 0}
            onPress={() => toggleSegment('active_status')}
            active={segment === 'active_status'}
          />
          <StatGridCard
            label="Pending Approval"
            value={stats?.pendingApproval ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('pending')}
            active={segment === 'pending'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Inactive"
            value={stats?.inactiveVendors ?? 0}
            accent="red"
            onPress={() => toggleSegment('inactive')}
            active={segment === 'inactive'}
          />
          <StatGridCard
            label="Verified"
            value={stats?.verifiedVendors ?? 0}
            accent="green"
            onPress={() => toggleSegment('verified')}
            active={segment === 'verified'}
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Unverified"
            value={stats?.unverifiedVendors ?? 0}
            onPress={() => toggleSegment('unverified')}
            active={segment === 'unverified'}
          />
          <View style={{ flex: 1 }} />
        </View>

        {/* Growth */}
        <SectionHeading>Growth</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="New (7D)"
            value={stats?.newVendors7d ?? 0}
            subline={fmtPctDelta(stats?.newVendors7dDelta)}
            sublineTone={
              (stats?.newVendors7dDelta ?? 0) >= 0 ? 'positive' : 'negative'
            }
            onPress={() => toggleSegment('new_7d')}
            active={segment === 'new_7d'}
          />
          <StatGridCard
            label="New (30D)"
            value={stats?.newVendors30d ?? 0}
            subline={fmtPctDelta(stats?.newVendors30dDelta)}
            sublineTone={
              (stats?.newVendors30dDelta ?? 0) >= 0 ? 'positive' : 'negative'
            }
            onPress={() => toggleSegment('new_30d')}
            active={segment === 'new_30d'}
          />
        </View>

        {/* Engagement */}
        <SectionHeading>Engagement</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="With > 1 Booking"
            value={stats?.repeatVendors ?? 0}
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
            label="Booked Last 30D"
            value={stats?.activeLast30d ?? 0}
            onPress={() => toggleSegment('active_30d')}
            active={segment === 'active_30d'}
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
          Avg bookings per beautician: {stats?.avgBookingsPerVendor ?? 0}
        </Text>

        {/* Plans */}
        <SectionHeading>Plans</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Free"
            value={stats?.planFree ?? 0}
            onPress={() => toggleSegment('plan_free')}
            active={segment === 'plan_free'}
          />
          <StatGridCard
            label="Trial"
            value={stats?.planTrial ?? 0}
            accent="yellow"
            onPress={() => toggleSegment('plan_trial')}
            active={segment === 'plan_trial'}
          />
        </View>

        {/* Acquisition */}
        <SectionHeading>Acquisition</SectionHeading>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Email/Password"
            value={stats?.emailVendors ?? 0}
            onPress={() => toggleSegment('email_auth')}
            active={segment === 'email_auth'}
          />
          <StatGridCard
            label="OAuth"
            value={stats?.oauthVendors ?? 0}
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
              <Text style={styles.filterBannerTextStrong}>{SEGMENT_LABELS[segment]}</Text>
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

        {/* Beauticians Table */}
        <View
          style={styles.section}
          onLayout={(e) => {
            tableY.current = e.nativeEvent.layout.y;
          }}
        >
          <BeauticiansTable data={list} loading={loading} pageSize={5} />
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
            {SORT_OPTIONS.map((opt) => {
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
    marginBottom: spacing.md,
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
});
