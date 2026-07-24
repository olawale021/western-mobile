import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { TopReferrer } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface TopReferrersListProps {
  data: TopReferrer[] | null;
  loading?: boolean;
}

export const TopReferrersList: React.FC<TopReferrersListProps> = ({ data, loading }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const list = data ?? [];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Top Referrers</Text>

      {loading && !list.length ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : !list.length ? (
        <View style={styles.loadingBox}>
          <Text style={styles.emptyText}>No referrers yet</Text>
        </View>
      ) : (
        list.map((r, i) => {
          const isVendor = r.type === 'vendor';
          return (
            <TouchableOpacity
              key={r.id}
              style={[styles.row, i < list.length - 1 && styles.rowBorder]}
              activeOpacity={isVendor ? 0.7 : 1}
              disabled={!isVendor}
              onPress={() => {
                if (isVendor) {
                  router.push({
                    pathname: '/(bookanizer)/beauticians/[id]',
                    params: { id: r.id },
                  });
                }
              }}
            >
              <View style={styles.rank}>
                <Text style={styles.rankText}>{i + 1}</Text>
              </View>
              <View style={styles.avatar}>
                {r.profileImage ? (
                  <Image source={{ uri: r.profileImage }} style={styles.avatarImg} />
                ) : (
                  <Ionicons name="person" size={18} color={colors.textTertiary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {r.name}
                </Text>
                <Text style={styles.userType} numberOfLines={1}>
                  {isVendor ? 'Beautician' : 'Client'}
                </Text>
              </View>
              <Text style={styles.count}>
                {r.referralCount}{' '}
                <Text style={styles.countLabel}>
                  {r.referralCount === 1 ? 'referral' : 'referrals'}
                </Text>
              </Text>
            </TouchableOpacity>
          );
        })
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  loadingBox: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rank: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.bookanizerOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  name: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  userType: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 1 },
  count: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  countLabel: { fontWeight: '500', color: colors.textSecondary, fontSize: fontSize.xs },
});
