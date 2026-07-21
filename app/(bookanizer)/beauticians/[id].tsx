import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { adminApi } from '../../../services/api';
import { VendorDetail, VendorStatus } from '../../../types/global';
import { useAuth } from '../../../contexts/AuthContext';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

export default function BeauticianDetailScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();
  const { isSuperAdmin } = useAuth();

  const [detail, setDetail] = useState<VendorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await adminApi.getVendorById(id);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        setError(res.message || 'Failed to load beautician');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const v = detail?.vendor;

  const fullName =
    [v?.first_name, v?.last_name].filter(Boolean).join(' ') ||
    v?.business_name ||
    'Unnamed';

  const handleToggleVerified = async () => {
    if (!isSuperAdmin || !v) return;
    const next = !v.verified_status;
    Alert.alert(
      next ? 'Verify beautician?' : 'Remove verification?',
      next
        ? 'This will mark this beautician as verified.'
        : 'This will remove the verified badge.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: next ? 'Verify' : 'Unverify',
          style: next ? 'default' : 'destructive',
          onPress: async () => {
            setUpdating(true);
            try {
              const res = await adminApi.verifyVendor(id, next);
              if (res.success) {
                setDetail((prev) =>
                  prev
                    ? { ...prev, vendor: { ...prev.vendor, verified_status: next } }
                    : prev
                );
              } else {
                Alert.alert('Error', res.message || 'Failed to update');
              }
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  const handleExtendTrial = () => {
    if (!isSuperAdmin || !v) return;
    const currentEnd = detail?.trialStatus?.expiresAt;
    const fromLabel = currentEnd
      ? `Current expiry: ${new Date(currentEnd).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })}.`
      : 'Trial has expired or never had one.';
    Alert.alert(
      'Add 30 days to trial?',
      `${fromLabel}\n\nThis grants 30 extra days of premium features.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add 30 days',
          onPress: async () => {
            setUpdating(true);
            try {
              const res = await adminApi.extendVendorTrial(id, 30);
              if (res.success) {
                await load();
                const newEnd = res.data?.trial_end
                  ? new Date(res.data.trial_end).toLocaleDateString('en-NG', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'updated';
                Alert.alert('Trial extended', `New expiry: ${newEnd}`);
              } else {
                Alert.alert('Error', res.message || 'Failed to extend trial');
              }
            } catch (err: any) {
              Alert.alert(
                'Error',
                err?.response?.data?.message || err?.message || 'Network error',
              );
            } finally {
              setUpdating(false);
            }
          },
        },
      ],
    );
  };

  const handleStatusChange = (next: VendorStatus) => {
    if (!isSuperAdmin || !v) return;
    Alert.alert(
      `Set status to ${next}?`,
      `The beautician's account will be set to ${next}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: next === 'suspended' ? 'destructive' : 'default',
          onPress: async () => {
            setUpdating(true);
            try {
              const res = await adminApi.updateVendorStatus(id, next);
              if (res.success) {
                setDetail((prev) =>
                  prev ? { ...prev, vendor: { ...prev.vendor, status: next } } : prev
                );
              } else {
                Alert.alert('Error', res.message || 'Failed to update');
              }
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Beautician Details</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading && !detail ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.bookanizerOrange} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : !v ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Not found</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: spacing.xxl + insets.bottom }]}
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
        >
          <View style={styles.identityCard}>
            <View style={styles.avatar}>
              {v.profile_picture ? (
                <Image source={{ uri: v.profile_picture }} style={styles.avatarImg} />
              ) : (
                <Ionicons name="person" size={36} color={colors.textTertiary} />
              )}
            </View>
            <View style={styles.identityName}>
              <Text style={styles.businessName} numberOfLines={1}>
                {v.business_name || fullName}
              </Text>
              <Text style={styles.fullName} numberOfLines={1}>
                {fullName}
              </Text>
              <View style={styles.identityBadges}>
                <StatusBadge status={v.status || 'pending'} size="md" />
                {v.verified_status && (
                  <View style={styles.verifiedPill}>
                    <Ionicons name="checkmark-circle" size={14} color={colors.info} />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          <Section title="Contact">
            <Row label="Email" value={v.email || '—'} />
            <Row label="Phone" value={v.phone_number || '—'} />
            <Row label="Location" value={v.location || '—'} />
            <Row label="Instagram" value={v.instagram_username ? `@${String(v.instagram_username).replace(/^@/, '')}` : '—'} />
          </Section>

          {!!v.bio && (
            <Section title="Bio">
              <Text style={styles.bio}>{v.bio}</Text>
            </Section>
          )}

          <Section title="Account">
            <Row label="Plan" value={v.current_plan || 'free'} />
            <Row label="Rating" value={(v.average_rating ?? 0).toFixed(1)} />
            <Row
              label="Joined"
              value={v.created_at ? new Date(v.created_at).toLocaleDateString('en-NG') : '—'}
            />
            {detail?.trialStatus?.inTrial ? (
              <Row
                label="Trial"
                value={
                  detail.trialStatus.expiresAt
                    ? `${detail.trialStatus.daysRemaining}d left · expires ${new Date(
                        detail.trialStatus.expiresAt,
                      ).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })}`
                    : `${detail.trialStatus.daysRemaining}d left`
                }
              />
            ) : (v.current_plan || 'free') === 'free' ? (
              <Row label="Trial" value="Expired" />
            ) : null}
            <Row
              label="Categories"
              value={
                detail?.categories?.length
                  ? detail.categories.map((c) => c.name).filter(Boolean).join(', ')
                  : '—'
              }
            />
          </Section>

          {detail?.bookingStats && (
            <Section title="Bookings">
              <Row label="Total" value={String(detail.bookingStats.total ?? 0)} />
              <Row label="Completed" value={String(detail.bookingStats.completed ?? 0)} />
              <Row label="Pending" value={String(detail.bookingStats.pending ?? 0)} />
              <Row label="Cancelled" value={String(detail.bookingStats.cancelled ?? 0)} />
            </Section>
          )}

          {detail?.wallet && (
            <Section title="Wallet">
              <Row
                label="Available"
                value={`₦${(detail.wallet.balance ?? 0).toLocaleString()}`}
              />
              <Row
                label="Pending"
                value={`₦${(detail.wallet.pending_balance ?? 0).toLocaleString()}`}
              />
            </Section>
          )}

          {/* Actions — super admin only */}
          {isSuperAdmin ? (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, v.verified_status ? styles.btnSecondary : styles.btnPrimary]}
                onPress={handleToggleVerified}
                disabled={updating}
                activeOpacity={0.8}
              >
                {updating ? (
                  <ActivityIndicator color={colors.textInverse} />
                ) : (
                  <>
                    <Ionicons
                      name={v.verified_status ? 'close-circle-outline' : 'checkmark-circle-outline'}
                      size={18}
                      color={v.verified_status ? colors.textPrimary : colors.textInverse}
                    />
                    <Text
                      style={[
                        styles.btnText,
                        v.verified_status && { color: colors.textPrimary },
                      ]}
                    >
                      {v.verified_status ? 'Remove Verification' : 'Verify Beautician'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.statusBtnGrid}>
                {(['active', 'suspended', 'pending'] as VendorStatus[]).map((s) => {
                  const active = v.status === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      style={[styles.statusBtn, active && styles.statusBtnActive]}
                      onPress={() => handleStatusChange(s)}
                      disabled={updating || active}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[styles.statusBtnText, active && styles.statusBtnTextActive]}
                      >
                        {s}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[styles.btn, styles.btnSecondary]}
                onPress={handleExtendTrial}
                disabled={updating}
                activeOpacity={0.8}
              >
                {updating ? (
                  <ActivityIndicator color={colors.textPrimary} />
                ) : (
                  <>
                    <Ionicons name="time-outline" size={18} color={colors.textPrimary} />
                    <Text style={[styles.btnText, { color: colors.textPrimary }]}>
                      {detail?.trialStatus?.inTrial ? 'Add 30 More Trial Days' : 'Grant 30-Day Trial'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.viewerNote}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.viewerNoteText}>
                Only super admins can verify or change a beautician's status.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  identityCard: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  identityName: { flex: 1, justifyContent: 'center', gap: 2 },
  businessName: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  fullName: { fontSize: fontSize.sm, color: colors.textSecondary },
  identityBadges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, flexWrap: 'wrap' },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.infoBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  verifiedText: { color: colors.info, fontSize: fontSize.xs, fontWeight: '600' },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  sectionBody: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  bio: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 22 },
  kv: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kvLabel: { width: 110, fontSize: fontSize.sm, color: colors.textSecondary },
  kvValue: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  actions: { gap: spacing.md, marginTop: spacing.sm },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  btnPrimary: { backgroundColor: colors.bookanizerOrange, borderColor: colors.bookanizerOrange },
  btnSecondary: { backgroundColor: colors.surface, borderColor: colors.border },
  btnText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  statusBtnGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  statusBtnActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  statusBtnText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  statusBtnTextActive: { color: colors.textInverse },
  viewerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  viewerNoteText: { flex: 1, fontSize: fontSize.xs, color: colors.textSecondary },
});
