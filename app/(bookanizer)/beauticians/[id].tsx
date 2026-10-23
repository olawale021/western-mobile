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
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { adminApi } from '../../../services/api';
import {
  VendorAuditLogEntry,
  VendorDetail,
  VendorDetailsUpdateResponse,
  VendorStatus,
} from '../../../types/global';
import { useAuth } from '../../../contexts/AuthContext';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { EditVendorDetailsModal } from '../../../components/admin/EditVendorDetailsModal';
import { SpotlightModal } from '../../../components/admin/SpotlightModal';
import { VendorServicesSection } from '../../../components/admin/VendorServicesSection';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

export default function BeauticianDetailScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  // Details editing + audit log are open to super AND support admins (server: requireAnyRole)
  const canEditDetails = isSuperAdmin || isSupportAdmin;
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const changeLogo = () => {
    const run = async (source: 'camera' | 'library') => {
      try {
        if (source === 'camera') {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) { Alert.alert('Camera access needed', 'Allow camera access to take a photo.'); return; }
        }
        const picked = source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
        if (picked.canceled || !picked.assets?.[0]) return;
        setLogoUploading(true);
        const r = await adminApi.uploadVendorLogoAdmin(String(id), picked.assets[0].uri);
        if (!r.success || !r.data) throw new Error(r.message || 'Upload failed');
        setLogoUrl(r.data.profile_picture);
      } catch (err: any) {
        Alert.alert('Logo not updated', err?.response?.data?.message || err?.message || 'Upload failed');
      } finally {
        setLogoUploading(false);
      }
    };
    Alert.alert('Change logo', 'This becomes their profile picture everywhere on Bookanizer.', [
      { text: 'Take Photo', onPress: () => void run('camera') },
      { text: 'Choose from Gallery', onPress: () => void run('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const [detail, setDetail] = useState<VendorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [spotlightVisible, setSpotlightVisible] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyEntries, setHistoryEntries] = useState<VendorAuditLogEntry[] | null>(null);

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
  // Shop-only "Join Marketplace" sellers: no bookings, plan, trial or services — show the shop instead.
  const isSeller = detail?.account_type === 'seller' || v?.account_type === 'seller';
  const shopInfo = detail?.shop ?? null;
  const naira = (n: number) => `₦${Math.round(Number(n) || 0).toLocaleString()}`;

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

  // Spotlight = leads the client home carousel until spotlight_until (server: super/support admin).
  const spotlightUntil: string | null = v?.spotlight_until ?? null;
  const isSpotlighted = !!spotlightUntil && (v?.spotlight_priority ?? 0) > 0 && new Date(spotlightUntil).getTime() > Date.now();
  const spotlightLabel = isSpotlighted
    ? `Until ${new Date(spotlightUntil!).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })} · priority ${v?.spotlight_priority}`
    : 'Not spotlighted';

  const handleRemoveSpotlight = () => {
    if (!v) return;
    Alert.alert('Remove from spotlight?', `${v.business_name || 'This beautician'} will stop leading the home carousel.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setUpdating(true);
          try {
            const res = await adminApi.unspotlightVendor(id);
            if (res.success) {
              setDetail((prev) => (prev ? { ...prev, vendor: { ...prev.vendor, spotlight_until: null, spotlight_priority: 0 } } : prev));
            } else {
              Alert.alert('Error', res.message || 'Failed to remove spotlight');
            }
          } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const handleDetailsSaved = (result: VendorDetailsUpdateResponse) => {
    // Merge the corrected fields into local state so the screen reflects the edit
    setDetail((prev) =>
      prev ? { ...prev, vendor: { ...prev.vendor, ...result.vendor } } : prev
    );
    // Invalidate any previously loaded history — the edit just added an entry
    setHistoryEntries(null);
    if (historyOpen) loadHistory(true);
  };

  const loadHistory = useCallback(
    async (force = false) => {
      if (!id) return;
      if (historyEntries && !force) return;
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const res = await adminApi.getVendorAuditLog(id);
        if (res.success && res.data) {
          setHistoryEntries(res.data.entries || []);
        } else {
          setHistoryError(res.message || 'Failed to load edit history');
        }
      } catch (err: any) {
        setHistoryError(
          err?.response?.data?.message || err?.message || 'Network error'
        );
      } finally {
        setHistoryLoading(false);
      }
    },
    [id, historyEntries]
  );

  const toggleHistory = () => {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next) loadHistory();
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
        <Text style={styles.headerTitle}>{isSeller ? 'Seller Details' : 'Beautician Details'}</Text>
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
            {/* Logo (profile picture) — any admin can change it */}
            <TouchableOpacity onPress={changeLogo} disabled={logoUploading} activeOpacity={0.8} accessibilityLabel="Change logo">
              <View style={styles.avatar}>
                {logoUrl || v.profile_picture ? (
                  <Image source={{ uri: logoUrl || v.profile_picture! }} style={styles.avatarImg} />
                ) : (
                  <Ionicons name="person" size={36} color={colors.textTertiary} />
                )}
                {logoUploading ? (
                  <View style={styles.avatarBusy}><ActivityIndicator color="#fff" /></View>
                ) : null}
              </View>
              <View style={styles.avatarBadge}>
                <Ionicons name="camera" size={13} color={colors.textPrimary} />
              </View>
            </TouchableOpacity>
            <View style={styles.identityName}>
              <Text style={styles.businessName} numberOfLines={1}>
                {v.business_name || fullName}
              </Text>
              <Text style={styles.fullName} numberOfLines={1}>
                {fullName}
              </Text>
              <View style={styles.identityBadges}>
                <StatusBadge status={v.status || 'pending'} size="md" />
                {isSeller && (
                  <View style={styles.verifiedPill}>
                    <Ionicons name="storefront-outline" size={14} color={colors.bookanizerOrange} />
                    <Text style={[styles.verifiedText, { color: colors.bookanizerOrange }]}>Marketplace seller</Text>
                  </View>
                )}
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
            {!isSeller && <Row label="Plan" value={v.current_plan || 'free'} />}
            {!isSeller && <Row label="Rating" value={(v.average_rating ?? 0).toFixed(1)} />}
            <Row
              label="Joined"
              value={v.created_at ? new Date(v.created_at).toLocaleDateString('en-NG') : '—'}
            />
            {isSeller ? null : detail?.trialStatus?.inTrial ? (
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
            {!isSeller && (
              <Row
                label="Categories"
                value={
                  detail?.categories?.length
                    ? detail.categories.map((c) => c.name).filter(Boolean).join(', ')
                    : '—'
                }
              />
            )}
          </Section>

          {(isSeller || shopInfo) && (
            <Section title="Shop">
              {!shopInfo ? (
                <Text style={styles.bio}>This seller hasn&apos;t set up their shop yet.</Text>
              ) : (
                <>
                  <Row label="Store" value={shopInfo.shop.store_name} />
                  <Row label="Status" value={`${shopInfo.shop.status}${shopInfo.shop.paused_reason ? ` · ${shopInfo.shop.paused_reason}` : ''}`} />
                  <Row
                    label="Live products"
                    value={`${shopInfo.products.active}${shopInfo.products.total > shopInfo.products.active ? ` / ${shopInfo.products.total}` : ''}`}
                  />
                  <Row label="Orders" value={`${shopInfo.orders.count} · ${naira(shopInfo.orders.gmv)}`} />
                  <Row label="Missed orders" value={String(shopInfo.shop.auto_decline_count ?? 0)} />
                  <Row
                    label="Fulfilment"
                    value={[shopInfo.shop.pickup_enabled && 'Pickup', shopInfo.shop.delivery_enabled && 'Delivery'].filter(Boolean).join(' · ') || '—'}
                  />
                  {shopInfo.recent_orders.map((o) => (
                    <Row key={o.order_id} label={`#${o.order_number}`} value={`${o.status.replace(/_/g, ' ')} · ${naira(o.total)}`} />
                  ))}
                </>
              )}
            </Section>
          )}

          {!isSeller && detail?.bookingStats && (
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

          {!isSeller && (
            <Section title="Spotlight">
              <Row label="Home carousel" value={spotlightLabel} />
              {canEditDetails ? (
                <View style={styles.spotlightActions}>
                  <TouchableOpacity
                    style={[styles.btn, isSpotlighted ? styles.btnSecondary : styles.btnPrimary, styles.spotlightBtn]}
                    onPress={() => setSpotlightVisible(true)}
                    disabled={updating}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="sparkles-outline" size={18} color={isSpotlighted ? colors.textPrimary : colors.textInverse} />
                    <Text style={[styles.btnText, isSpotlighted && { color: colors.textPrimary }]}>
                      {isSpotlighted ? 'Edit' : 'Spotlight'}
                    </Text>
                  </TouchableOpacity>
                  {isSpotlighted && (
                    <TouchableOpacity
                      style={[styles.btn, styles.btnSecondary, styles.spotlightBtn]}
                      onPress={handleRemoveSpotlight}
                      disabled={updating}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="close-circle-outline" size={18} color={colors.danger} />
                      <Text style={[styles.btnText, { color: colors.danger }]}>Remove</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : null}
            </Section>
          )}

          {/* Edit details — super OR support admin */}
          {canEditDetails && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, styles.btnSecondary]}
                onPress={() => setEditVisible(true)}
                disabled={updating}
                activeOpacity={0.8}
              >
                <Ionicons name="create-outline" size={18} color={colors.textPrimary} />
                <Text style={[styles.btnText, { color: colors.textPrimary }]}>Edit Details</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Verify / status / trial actions — super admin only */}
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
                      {v.verified_status ? 'Remove Verification' : isSeller ? 'Verify Seller' : 'Verify Beautician'}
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

              {!isSeller && (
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
              )}
            </View>
          ) : (
            <View style={styles.viewerNote}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.viewerNoteText}>
                Only super admins can verify or change {isSeller ? "a seller's" : "a beautician's"} status.
              </Text>
            </View>
          )}

          {/* Services & pricing — any admin */}
          {id && !isSeller ? (
            <VendorServicesSection vendorId={String(id)} vendorName={v.business_name || fullName || 'This beautician'} />
          ) : null}

          {/* Edit history — super OR support admin (matches server requireAnyRole gate) */}
          {canEditDetails && (
            <View style={styles.historySection}>
              <TouchableOpacity
                style={styles.historyToggle}
                onPress={toggleHistory}
                activeOpacity={0.7}
              >
                <View style={styles.historyToggleLeft}>
                  <Ionicons name="time-outline" size={18} color={colors.textPrimary} />
                  <Text style={styles.historyToggleText}>Edit History</Text>
                </View>
                <Ionicons
                  name={historyOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {historyOpen && (
                <View style={styles.historyBody}>
                  {historyLoading ? (
                    <ActivityIndicator
                      color={colors.bookanizerOrange}
                      style={{ paddingVertical: spacing.md }}
                    />
                  ) : historyError ? (
                    <Text style={styles.historyErrorText}>{historyError}</Text>
                  ) : !historyEntries || historyEntries.length === 0 ? (
                    <Text style={styles.historyEmptyText}>
                      No admin edits recorded for this beautician yet.
                    </Text>
                  ) : (
                    historyEntries.map((entry) => (
                      <AuditLogEntry key={String(entry.id)} entry={entry} />
                    ))
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {v && !isSeller && (
        <SpotlightModal
          visible={spotlightVisible}
          vendorId={String(id)}
          vendorName={v.business_name || fullName}
          current={isSpotlighted ? { until: spotlightUntil, priority: v.spotlight_priority ?? 1 } : null}
          onClose={() => setSpotlightVisible(false)}
          onSaved={(r) =>
            setDetail((prev) => (prev ? { ...prev, vendor: { ...prev.vendor, spotlight_until: r.spotlight_until, spotlight_priority: r.spotlight_priority } } : prev))
          }
        />
      )}

      {v && (
        <EditVendorDetailsModal
          visible={editVisible}
          vendorId={id}
          vendor={{
            first_name: v.first_name ?? null,
            last_name: v.last_name ?? null,
            business_name: v.business_name ?? null,
            email: v.email ?? null,
            phone_number: v.phone_number ?? null,
            location: v.location ?? null,
            bio: v.bio ?? null,
            website: v.website ?? null,
            instagram_username: v.instagram_username ?? null,
          }}
          onClose={() => setEditVisible(false)}
          onSaved={handleDetailsSaved}
        />
      )}
    </View>
  );
}

const ACTION_LABELS: Record<string, string> = {
  update_vendor_details: 'Details edited',
  update_vendor_status: 'Status changed',
  verify_vendor: 'Verification changed',
  extend_vendor_trial: 'Trial extended',
};

const FIELD_LABELS: Record<string, string> = {
  first_name: 'First name',
  last_name: 'Last name',
  business_name: 'Business name',
  email: 'Email',
  phone_number: 'Phone number',
  location: 'Location',
  bio: 'Bio',
  website: 'Website',
  instagram_username: 'Instagram',
};

const AuditLogEntry: React.FC<{ entry: VendorAuditLogEntry }> = ({ entry }) => {
  const styles = useThemedStyles(createStyles);
  const when = entry.created_at
    ? new Date(entry.created_at).toLocaleString('en-NG', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
  const who =
    (entry.admin_name
      ? `${entry.admin_name}${entry.admin_email || entry.details?.admin_email ? ` (${entry.admin_email || entry.details?.admin_email})` : ''}`
      : entry.admin_email || entry.details?.admin_email || entry.admin_id) || 'Unknown admin';
  const actionLabel =
    ACTION_LABELS[entry.action] || String(entry.action || '').replace(/_/g, ' ');
  const changes =
    entry.action === 'update_vendor_details' && entry.details?.changes
      ? Object.entries(entry.details.changes)
      : [];

  return (
    <View style={styles.historyEntry}>
      <View style={styles.historyEntryHeader}>
        <Text style={styles.historyAction}>{actionLabel}</Text>
        <Text style={styles.historyDate}>{when}</Text>
      </View>
      <Text style={styles.historyAdmin} numberOfLines={1}>
        by {who}
      </Text>
      {changes.map(([field, diff]) => (
        <Text key={field} style={styles.historyChange}>
          {FIELD_LABELS[field] || field}:{' '}
          <Text style={styles.historyChangeFrom}>{diff?.from ?? '—'}</Text>
          {'  →  '}
          <Text style={styles.historyChangeTo}>{diff?.to ?? '—'}</Text>
        </Text>
      ))}
    </View>
  );
};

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
  spotlightActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  spotlightBtn: { flex: 1 },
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
  avatarBusy: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  avatarBadge: {
    position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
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
  historySection: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  historyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  historyToggleLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyToggleText: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  historyBody: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  historyErrorText: { fontSize: fontSize.sm, color: colors.danger },
  historyEmptyText: { fontSize: fontSize.sm, color: colors.textSecondary },
  historyEntry: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  historyEntryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyAction: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  historyDate: { fontSize: fontSize.xs, color: colors.textTertiary },
  historyAdmin: { fontSize: fontSize.xs, color: colors.textSecondary },
  historyChange: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  historyChangeFrom: { color: colors.danger, textDecorationLine: 'line-through' },
  historyChangeTo: { color: colors.success, fontWeight: '600' },
});
