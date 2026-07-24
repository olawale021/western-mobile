import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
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
import { adminApi } from '../../services/api';
import {
  Referral,
  ReferralStats,
  SpecialReferralCode,
  TopReferrer,
} from '../../types/global';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { TopReferrersList } from '../../components/admin/TopReferrersList';
import { ReferralsTable } from '../../components/admin/ReferralsTable';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';

const PAGE_SIZE = 5;

export default function ReferralsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { isSuperAdmin } = useAuth();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [topReferrers, setTopReferrers] = useState<TopReferrer[] | null>(null);
  const [list, setList] = useState<Referral[] | null>(null);
  const [tab, setTab] = useState<'referrals' | 'special-codes'>('referrals');
  const [specialCodes, setSpecialCodes] = useState<SpecialReferralCode[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newCode, setNewCode] = useState({
    code: '',
    description: '',
    bonus_points: '',
    max_uses: '',
    expires_at: '',
  });

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getReferrals();
      if (res.success && res.data) {
        setStats(res.data.stats);
        setTopReferrers(res.data.topReferrers);
        setList(res.data.referrals);
      } else {
        setError(res.message || 'Failed to load referrals');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Reset page when search changes
  useEffect(() => {
    setPage(1);
  }, [search]);

  const filtered = useMemo(() => {
    if (!list) return null;
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.referral_code?.toLowerCase().includes(q) ||
        r.referrer_name?.toLowerCase().includes(q) ||
        r.referred_name?.toLowerCase().includes(q)
    );
  }, [list, search]);

  const onRefresh = () => {
    setRefreshing(true);
    if (tab === 'referrals') {
      load();
    } else {
      loadCodes();
    }
  };

  const loadCodes = useCallback(async () => {
    setCodesLoading(true);
    try {
      const res = await adminApi.getSpecialReferralCodes();
      if (res.success && res.data) {
        setSpecialCodes(res.data);
      }
    } catch (err) {
      console.error('Failed to load special referral codes', err);
    } finally {
      setCodesLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'special-codes') {
      loadCodes();
    }
  }, [tab, loadCodes]);

  const handleCreateCode = async () => {
    const code = newCode.code.trim().toUpperCase();
    const bonusPoints = Number.parseInt(newCode.bonus_points, 10);

    if (!code || !Number.isFinite(bonusPoints) || bonusPoints <= 0) {
      Alert.alert('Validation', 'Code and bonus points are required.');
      return;
    }

    try {
      setCreating(true);
      const res = await adminApi.createSpecialReferralCode({
        code,
        description: newCode.description.trim() || null,
        bonus_points: bonusPoints,
        max_uses: newCode.max_uses ? Number.parseInt(newCode.max_uses, 10) : null,
        expires_at: newCode.expires_at.trim() || null,
      });

      if (res.success) {
        setCreateModalOpen(false);
        setNewCode({ code: '', description: '', bonus_points: '', max_uses: '', expires_at: '' });
        await loadCodes();
        Alert.alert('Success', 'Special referral code created.');
      } else {
        Alert.alert('Failed', res.message || 'Could not create code.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setCreating(false);
    }
  };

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
        <Text style={styles.title}>Referrals</Text>
        <View style={styles.tabWrap}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'referrals' && styles.tabBtnActive]}
            onPress={() => setTab('referrals')}
          >
            <Text style={[styles.tabText, tab === 'referrals' && styles.tabTextActive]}>Referrals</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'special-codes' && styles.tabBtnActive]}
            onPress={() => setTab('special-codes')}
          >
            <Text style={[styles.tabText, tab === 'special-codes' && styles.tabTextActive]}>
              Special Codes
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'referrals' && error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {tab === 'referrals' ? (
          <>
        {/* Stats */}
        <View style={styles.gridRow}>
          <StatGridCard label="Total Referrals" value={stats?.totalReferrals ?? 0} />
          <StatGridCard
            label="Successful Sign-ups"
            value={stats?.successfulSignUps ?? 0}
            accent="green"
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Rewards Paid"
            value={`${(stats?.totalRewardsPaid ?? 0).toLocaleString()} pts`}
            accent="yellow"
          />
          <StatGridCard
            label="Pending Rewards"
            value={`${(stats?.pendingRewards ?? 0).toLocaleString()} pts`}
            accent="red"
          />
        </View>
        <View style={styles.gridRow}>
          <StatGridCard label="Client Referrals" value={stats?.userReferrals ?? 0} />
          <StatGridCard
            label="Beautician Referrals"
            value={stats?.vendorReferrals ?? 0}
            accent="yellow"
          />
        </View>

        {/* Loyalty points */}
        <Text style={styles.sectionHeading}>Loyalty Points Available</Text>
        <View style={styles.gridRow}>
          <StatGridCard
            label="Client Pool"
            value={(stats?.clientAvailablePoints ?? 0).toLocaleString()}
          />
          <StatGridCard
            label="Beautician Pool"
            value={(stats?.vendorAvailablePoints ?? 0).toLocaleString()}
            accent="yellow"
          />
        </View>

        {/* Top referrers */}
        <View style={styles.section}>
          <TopReferrersList data={topReferrers} loading={loading} />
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
            autoCapitalize="none"
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Referrals table */}
        <View style={styles.section}>
          <ReferralsTable
            data={filtered}
            loading={loading}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </View>
          </>
        ) : (
          <View style={styles.section}>
            <View style={styles.codesHeader}>
              <Text style={styles.codesHeaderText}>Create and manage promotional referral codes</Text>
              {isSuperAdmin && (
                <TouchableOpacity style={styles.createBtn} onPress={() => setCreateModalOpen(true)}>
                  <Ionicons name="add" size={16} color={colors.textInverse} />
                  <Text style={styles.createBtnText}>Create Code</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.codesCard}>
              {codesLoading ? (
                <View style={styles.loadingBox}>
                  <Text style={styles.subtleText}>Loading codes...</Text>
                </View>
              ) : specialCodes.length === 0 ? (
                <View style={styles.loadingBox}>
                  <Text style={styles.subtleText}>No special referral codes yet.</Text>
                </View>
              ) : (
                specialCodes.map((code) => {
                  const usageLabel = code.max_uses ? `${code.current_uses}/${code.max_uses}` : `${code.current_uses}/unlimited`;
                  return (
                    <View key={code.id} style={styles.codeRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.codeText}>{code.code}</Text>
                        <Text style={styles.codeMeta}>{code.description || 'No description'}</Text>
                        <Text style={styles.codeMeta}>
                          Bonus: {code.bonus_points} pts | Uses: {usageLabel}
                        </Text>
                      </View>
                      <Text style={[styles.statusPill, code.is_active ? styles.statusActive : styles.statusInactive]}>
                        {code.is_active ? 'Active' : 'Inactive'}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}
      </ScrollView>

      <Modal visible={createModalOpen} transparent animationType="slide" onRequestClose={() => setCreateModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Special Code</Text>
            <TextInput
              value={newCode.code}
              onChangeText={(value) => setNewCode((prev) => ({ ...prev, code: value.toUpperCase() }))}
              placeholder="Code (e.g. WELCOME50)"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              autoCapitalize="characters"
            />
            <TextInput
              value={newCode.description}
              onChangeText={(value) => setNewCode((prev) => ({ ...prev, description: value }))}
              placeholder="Description (optional)"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
            />
            <TextInput
              value={newCode.bonus_points}
              onChangeText={(value) => setNewCode((prev) => ({ ...prev, bonus_points: value }))}
              placeholder="Bonus points"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              keyboardType="number-pad"
            />
            <TextInput
              value={newCode.max_uses}
              onChangeText={(value) => setNewCode((prev) => ({ ...prev, max_uses: value }))}
              placeholder="Max uses (optional)"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              keyboardType="number-pad"
            />
            <TextInput
              value={newCode.expires_at}
              onChangeText={(value) => setNewCode((prev) => ({ ...prev, expires_at: value }))}
              placeholder="Expires at ISO (optional)"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCreateModalOpen(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createBtn} onPress={handleCreateCode} disabled={creating}>
                <Text style={styles.createBtnText}>{creating ? 'Creating...' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
  tabWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.md,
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
    color: colors.bookanizerOrange,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.textInverse,
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  section: { marginTop: spacing.sm },
  sectionHeading: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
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
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  codesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  codesHeaderText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    flex: 1,
  },
  codesCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  codeRow: {
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  codeText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  codeMeta: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  subtleText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  loadingBox: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  statusPill: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  statusActive: {
    color: '#166534',
    backgroundColor: '#DCFCE7',
  },
  statusInactive: {
    color: '#6B7280',
    backgroundColor: colors.divider,
  },
  createBtn: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    backgroundColor: colors.bookanizerOrange,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  createBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    backgroundColor: colors.surface,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  cancelBtnText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
});
