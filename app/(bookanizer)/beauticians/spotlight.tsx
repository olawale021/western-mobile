import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { adminApi } from '../../../services/api';
import { SpotlightVendor } from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { SkeletonBlock } from '../../../components/shared/Skeleton';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';

/**
 * Beauticians currently in the spotlight — they lead the client home carousel
 * (Bookanizer app Home + web client dashboard), highest priority first. When
 * this list is empty the carousel falls back to automatic verified picks.
 */

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' });

export default function SpotlightScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  const canManage = isSuperAdmin || isSupportAdmin;

  const [list, setList] = useState<SpotlightVendor[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getSpotlights();
      if (res.success && res.data) setList(res.data);
      else setError(res.message || 'Failed to load spotlight');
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

  const handleRemove = (item: SpotlightVendor) => {
    Alert.alert('Remove from spotlight?', `${item.business_name} will stop leading the home carousel.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setRemovingId(item.vendor_id);
          try {
            const res = await adminApi.unspotlightVendor(item.vendor_id);
            if (res.success) setList((prev) => (prev ? prev.filter((v) => v.vendor_id !== item.vendor_id) : prev));
            else Alert.alert('Error', res.message || 'Failed to remove spotlight');
          } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
          } finally {
            setRemovingId(null);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.bookanizerOrange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Spotlight</Text>
        <Text style={styles.subtitle}>
          These beauticians lead the home carousel in the Bookanizer app and on the web, highest priority first. To add one, open a beautician and tap Spotlight.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {loading && !list ? (
          [0, 1, 2].map((i) => (
            <View key={i} style={styles.card}>
              <SkeletonBlock width={48} height={48} borderRadius={radius.pill} />
              <View style={{ flex: 1, gap: spacing.xs }}>
                <SkeletonBlock width="60%" height={16} />
                <SkeletonBlock width="80%" height={12} />
              </View>
            </View>
          ))
        ) : list && list.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="sparkles-outline" size={28} color={colors.textTertiary} />
            <Text style={styles.emptyTitle}>No one in the spotlight</Text>
            <Text style={styles.emptyText}>The carousel is showing automatic picks of verified beauticians.</Text>
          </View>
        ) : (
          (list || []).map((item) => (
            <TouchableOpacity
              key={item.vendor_id}
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => router.push({ pathname: '/(bookanizer)/beauticians/[id]', params: { id: item.vendor_id } })}
            >
              {item.profile_picture || item.cover_image ? (
                <Image source={{ uri: (item.profile_picture || item.cover_image)! }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarEmpty]}>
                  <Ionicons name="person" size={22} color={colors.textTertiary} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{item.business_name}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  Until {formatDate(item.spotlight_until)} · priority {item.spotlight_priority}
                </Text>
                {!!item.location && <Text style={styles.meta} numberOfLines={1}>{item.location}</Text>}
              </View>
              {canManage && (
                <TouchableOpacity
                  onPress={() => handleRemove(item)}
                  disabled={removingId === item.vendor_id}
                  hitSlop={8}
                  style={styles.removeBtn}
                  accessibilityLabel={`Remove ${item.business_name} from spotlight`}
                >
                  <Ionicons name="close-circle-outline" size={22} color={removingId === item.vendor_id ? colors.textTertiary : colors.danger} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  avatar: { width: 48, height: 48, borderRadius: radius.pill },
  avatarEmpty: { backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  meta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  removeBtn: { padding: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  emptyTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  emptyText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center' },
});
