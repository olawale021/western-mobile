import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { adminApi, RewardsTransaction, RewardsUserType } from '../../../services/api';
import { Card, Chips, Pager, Pill } from '../marketplace/MarketplaceShell';
import { fmtDate } from '../../../services/marketplaceAdminApi';
import { errMsg, fmtBP, fmtSignedBP, ListSkeleton, Notice, TYPE_FILTERS, typeLabel } from './RewardsShared';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

const PAGE = 20;

export interface HistoryUserFilter {
  user_type: RewardsUserType;
  user_id: string;
  name: string;
}

const USER_TYPE_CHIPS = [
  { key: 'all', label: 'Everyone' },
  { key: 'client', label: 'Clients' },
  { key: 'vendor', label: 'Beauticians' },
];

export const RewardsHistory: React.FC<{
  reloadKey: number;
  onDone: () => void;
  userFilter: HistoryUserFilter | null;
  onClearUserFilter: () => void;
}> = ({ reloadKey, onDone, userFilter, onClearUserFilter }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [type, setType] = useState('all');
  const [userType, setUserType] = useState<'all' | RewardsUserType>('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<RewardsTransaction[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // A specific user's history overrides the user-type chips.
  useEffect(() => {
    setPage(1);
  }, [userFilter]);

  const load = useCallback(async () => {
    setError(null);
    setRows(null);
    try {
      const ut = userFilter ? userFilter.user_type : userType === 'all' ? undefined : userType;
      const r = await adminApi.getRewardsTransactions({
        user_type: ut,
        user_id: userFilter?.user_id,
        type: type === 'all' ? undefined : type,
        limit: PAGE,
        offset: (page - 1) * PAGE,
      });
      if (r.success && r.data) {
        setRows(r.data.items);
        setTotal(r.data.total);
      } else {
        setRows([]);
        setError(r.message || 'Could not load points history');
      }
    } catch (err) {
      setRows([]);
      setError(errMsg(err, 'Could not load points history'));
    } finally {
      onDone();
    }
  }, [type, userType, page, userFilter, onDone]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  return (
    <View style={{ gap: spacing.md }}>
      {userFilter ? (
        <View style={styles.userFilter}>
          <Ionicons name="person-circle-outline" size={18} color={colors.bookanizerOrange} />
          <Text style={styles.userFilterText} numberOfLines={1}>
            {userFilter.name} · {userFilter.user_type === 'vendor' ? 'Beautician' : 'Client'}
          </Text>
          <TouchableOpacity onPress={onClearUserFilter} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
          </TouchableOpacity>
        </View>
      ) : (
        <Chips options={USER_TYPE_CHIPS} value={userType} onChange={(k) => { setUserType(k as any); setPage(1); }} />
      )}
      <Chips options={TYPE_FILTERS} value={type} onChange={(k) => { setType(k); setPage(1); }} />

      {!!error && <Notice tone="danger" text={error} icon="alert-circle-outline" />}

      {!rows ? (
        <ListSkeleton rows={6} />
      ) : rows.length === 0 ? (
        !error && <Text style={styles.empty}>No points transactions match.</Text>
      ) : (
        <>
          <Text style={styles.count}>{total.toLocaleString()} transaction{total === 1 ? '' : 's'}</Text>
          {rows.map((t) => {
            const pts = Number(t.points) || 0;
            return (
              <Card key={t.transaction_id}>
                <View style={styles.head}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name} numberOfLines={1}>{t.user_name || t.user_email || 'Unknown user'}</Text>
                    {!!t.user_email && !!t.user_name && <Text style={styles.meta} numberOfLines={1}>{t.user_email}</Text>}
                  </View>
                  <Text style={[styles.pts, { color: pts > 0 ? colors.success : pts < 0 ? colors.danger : colors.textPrimary }]}>
                    {fmtSignedBP(pts)}
                  </Text>
                </View>
                <View style={styles.pills}>
                  <Pill label={typeLabel(t.transaction_type)} tone={t.transaction_type === 'admin_adjustment' ? 'warning' : pts >= 0 ? 'success' : 'neutral'} />
                  <Pill label={t.user_type === 'vendor' ? 'Beautician' : 'Client'} tone={t.user_type === 'vendor' ? 'orange' : 'neutral'} />
                </View>
                {!!t.description && <Text style={styles.desc}>{t.description}</Text>}
                <View style={styles.head}>
                  <Text style={styles.meta}>{fmtDate(t.created_at)}</Text>
                  {t.balance_after != null && <Text style={styles.meta}>Balance after: {fmtBP(t.balance_after)}</Text>}
                </View>
              </Card>
            );
          })}
          <Pager page={page} pageSize={PAGE} total={total} onChange={setPage} />
        </>
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
    name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
    meta: { fontSize: fontSize.xs, color: colors.textSecondary },
    pts: { fontSize: fontSize.md, fontWeight: '800' },
    pills: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    desc: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 18 },
    count: { fontSize: fontSize.xs, color: colors.textSecondary },
    empty: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.xxl },
    userFilter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.bookanizerOrange,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      alignSelf: 'flex-start',
      maxWidth: '100%',
    },
    userFilterText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600', flexShrink: 1 },
  });
