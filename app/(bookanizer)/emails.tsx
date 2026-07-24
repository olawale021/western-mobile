import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { AdminEmailSend } from '../../types/global';
import { useAuth } from '../../contexts/AuthContext';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { EmailsTable } from '../../components/admin/EmailsTable';
import { SendAdminEmailModal } from '../../components/admin/SendAdminEmailModal';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const PAGE_SIZE = 5;

export default function EmailsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { isSuperAdmin } = useAuth();

  const [list, setList] = useState<AdminEmailSend[] | null>(null);
  const [stats, setStats] = useState<{ totalSent: number; sentToday: number } | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendOpen, setSendOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getAdminEmailHistory({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
      });

      if (res.success && res.data) {
        setList(res.data.sends);
        setStats(res.data.stats);
        setTotal(res.data.pagination?.total ?? 0);
      } else {
        setError(res.message || 'Failed to load emails');
      }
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

  const onRefresh = () => {

    setRefreshing(true);
    load();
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
        <Text style={styles.title}>Admin Emails</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={{ gap: spacing.md }}>
          <StatGridCard
            label="Total Sent"
            value={stats?.totalSent ?? 0}
            style={styles.fullWidthCard}
          />
          <StatGridCard
            label="Sent Today"
            value={stats?.sentToday ?? 0}
            accent="yellow"
            style={styles.fullWidthCard}
          />
        </View>

        {!isSuperAdmin && (
          <View style={styles.permissionBanner}>
            <Ionicons name="information-circle" size={18} color={colors.bookanizerOrange} />
            <Text style={styles.permissionText}>
              Only super admins can send broadcast emails. Contact a super admin if you need
              to send one.
            </Text>
          </View>
        )}

        {isSuperAdmin && (
          <TouchableOpacity
            style={styles.sendBtn}
            activeOpacity={0.8}
            onPress={() => setSendOpen(true)}
          >
            <Ionicons name="send" size={16} color={colors.textInverse} />
            <Text style={styles.sendBtnText}>Send Email</Text>
          </TouchableOpacity>
        )}

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by subject"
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

        {/* Table */}
        <View style={styles.section}>
          <EmailsTable
            data={list}
            loading={loading}
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPageChange={setPage}
          />
        </View>
      </ScrollView>

      <SendAdminEmailModal
        visible={sendOpen}
        onClose={() => setSendOpen(false)}
        onSent={() => {
          setRefreshing(true);
          load();
        }}
      />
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
  fullWidthCard: { flex: undefined, minHeight: 80 },
  section: { marginTop: spacing.sm },
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.brandLight,
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  permissionText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bookanizerOrange,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  sendBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.md,
    fontWeight: '700',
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
});
