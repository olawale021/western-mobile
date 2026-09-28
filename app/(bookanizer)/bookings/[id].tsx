import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useAuth } from '../../../contexts/AuthContext';
import { BookingDetail } from '../../../types/global';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

export default function BookingDetailScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  // `returnTo` is set when navigating from places outside the bookings stack
  // (e.g. customer context sheet inside a chat session). router.back() would
  // just pop within the bookings stack — useless for cross-stack returns —
  // so we honor `returnTo` first.
  const { id, returnTo } = useLocalSearchParams<{ id: string; returnTo?: string }>();
  const { isSuperAdmin } = useAuth();

  const handleBack = useCallback(() => {
    if (returnTo) {
      router.replace(returnTo as any);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(bookanizer)/bookings' as any);
    }
  }, [returnTo]);

  const [detail, setDetail] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await adminApi.getBookingById(id);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        setError(res.message || 'Booking not found');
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

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  // Force-complete confirmed or expired bookings. Super-admin only.
  const onForceComplete = () => {
    if (!id || !detail) return;
    const isExpiredRefunded =
      detail.booking_status === 'expired' && detail.payment_status === 'refunded';
    Alert.alert(
      'Force Complete Booking',
      isExpiredRefunded
        ? 'This marks the booking completed, charges the client again (reverses auto-refund), and pays the vendor. Continue?'
        : 'This marks the booking as completed and transfers funds to the vendor. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Force Complete',
          style: 'destructive',
          onPress: async () => {
            setCompleting(true);
            try {
              const res = await adminApi.completeBooking(id);
              if (res.success) {
                Alert.alert('Success', 'Booking force-completed successfully.');
                await load();
              } else {
                Alert.alert('Failed', res.message || 'Could not complete the booking.');
              }
            } catch (err: any) {
              Alert.alert(
                'Failed',
                err?.response?.data?.message || err?.message || 'Network error'
              );
            } finally {
              setCompleting(false);
            }
          },
        },
      ]
    );
  };

  // Guest deposit bookings: the beautician can't complete until the balance
  // is paid, so admins can nudge the guest with the pay-balance link.
  const showBalanceLink =
    !!detail &&
    detail.is_guest_booking === true &&
    detail.payment_status === 'deposit_paid' &&
    ['pending', 'confirmed'].includes(String(detail.booking_status).toLowerCase());

  const onSendBalanceLink = async () => {
    if (!id || sendingLink) return;
    setSendingLink(true);
    try {
      const res = await adminApi.sendBalanceLink(id);
      if (res.success) {
        Alert.alert('Link sent', 'The payment link was sent to the client by email and WhatsApp.');
      } else {
        Alert.alert('Failed', res.message || 'Could not send the payment link.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSendingLink(false);
    }
  };

  const fmtAmount = (n?: number | null) =>
    n === undefined || n === null ? '—' : `₦${Number(n).toLocaleString()}`;

  const fmtDateTime = (s?: string) => {

    if (!s) return '—';
    const d = new Date(s);
    return isNaN(d.getTime())
      ? s
      : d.toLocaleString('en-NG', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  };

  const showForceComplete =
    isSuperAdmin &&
    !!detail &&
    (detail.booking_status === 'confirmed' || detail.booking_status === 'expired');

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Booking Details</Text>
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
      ) : !detail ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Not found</Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: spacing.xxl + insets.bottom }]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.bookanizerOrange}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            {/* Hero card */}
            <View style={styles.heroCard}>
              <Text style={styles.bookingId} numberOfLines={1}>
                #{detail.booking_id}
              </Text>
              <Text style={styles.amount}>{fmtAmount(detail.amount)}</Text>
              <View style={styles.heroBadges}>
                <StatusBadge status={detail.booking_status} size="md" />
                <StatusBadge status={detail.payment_status} size="md" />
              </View>
              {!!detail.confirmation_code && (
                <Text style={styles.codeText}>
                  Confirmation code:{' '}
                  <Text style={styles.codeStrong}>{detail.confirmation_code}</Text>
                </Text>
              )}
            </View>

            {showBalanceLink && (
              <View style={styles.balanceCard}>
                <Text style={styles.balanceTitle}>
                  Balance unpaid{detail.remaining_amount ? ` — ${fmtAmount(detail.remaining_amount)}` : ''}
                </Text>
                <Text style={styles.balanceText}>
                  Guest paid a deposit. The beautician can&apos;t complete this booking until the balance is paid via the link.
                </Text>
                <TouchableOpacity
                  style={[styles.balanceBtn, sendingLink && styles.forceBtnDisabled]}
                  onPress={onSendBalanceLink}
                  disabled={sendingLink}
                  activeOpacity={0.85}
                >
                  {sendingLink ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.forceBtnText}>Send payment link</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            <Section title="Appointment">
              <Row label="Service" value={detail.service_booked} />
              <Row label="Date" value={detail.date} />
              <Row label="Time" value={detail.time} />
              {detail.duration_minutes ? (
                <Row label="Duration" value={`${detail.duration_minutes} mins`} />
              ) : null}
              {detail.worker_name ? (
                <Row label="Assigned to" value={detail.worker_name} />
              ) : null}
            </Section>

            <Section title="Client">
              <Row label="Name" value={detail.client_name} />
              <Row
                label="Type"
                value={detail.is_guest_booking ? 'Guest booking' : 'Registered client'}
              />
              {detail.client_email ? <Row label="Email" value={detail.client_email} /> : null}
              {detail.client_phone ? <Row label="Phone" value={detail.client_phone} /> : null}
            </Section>

            {detail.paid_with_gift ? (
              <Section title="Payment">
                <Row
                  label="Gift balance used"
                  value={`₦${(detail.gift_amount_paid ?? 0).toLocaleString()}`}
                />
              </Section>
            ) : null}

            <Section title="Beautician">
              <Row label="Business" value={detail.vendor} />
              {detail.vendor_location ? (
                <Row label="Location" value={detail.vendor_location} />
              ) : null}
              <Row
                label="Service type"
                value={detail.is_home_service ? 'Home appointment' : 'In-store appointment'}
              />
              {detail.is_home_service ? (
                <Row
                  label="Address"
                  value={detail.service_address || 'No address provided'}
                />
              ) : null}
            </Section>

            <Section title="Payment">
              <Row label="Service Price" value={fmtAmount(detail.service_price)} />
              {detail.commission_fee !== undefined && detail.commission_fee !== null ? (
                <Row label="Service Fee" value={fmtAmount(detail.commission_fee)} />
              ) : null}
              {detail.vat_fee !== undefined && detail.vat_fee !== null ? (
                <Row label="VAT" value={fmtAmount(detail.vat_fee)} />
              ) : null}
              {detail.promo_code && Number(detail.discount_amount) > 0 ? (
                <Row
                  label={`Promo (${detail.promo_code})`}
                  value={`-${fmtAmount(detail.discount_amount)}`}
                  valueStyle={styles.discountValue}
                />
              ) : null}
              <Row label="Total" value={fmtAmount(detail.amount)} />
              {detail.deposit_amount !== undefined && detail.deposit_amount !== null ? (
                <Row label="Deposit" value={fmtAmount(detail.deposit_amount)} />
              ) : null}
              {detail.remaining_amount !== undefined && detail.remaining_amount !== null ? (
                <Row label="Remaining" value={fmtAmount(detail.remaining_amount)} />
              ) : null}
            </Section>

            {!!detail.booking_notes && (
              <Section title="Client Note">
                <Text style={styles.notes}>{detail.booking_notes}</Text>
              </Section>
            )}

            {!!detail.cancellation_reason && (
              <Section title="Cancellation Reason">
                <Text style={styles.notes}>{detail.cancellation_reason}</Text>
              </Section>
            )}

            {(detail.created_at || detail.updated_at) && (
              <Section title="Timeline">
                {detail.created_at ? (
                  <Row label="Created" value={fmtDateTime(detail.created_at)} />
                ) : null}
                {detail.updated_at ? (
                  <Row label="Last updated" value={fmtDateTime(detail.updated_at)} />
                ) : null}
              </Section>
            )}
          </ScrollView>

          {showForceComplete && (
            <View style={[styles.footer, { paddingBottom: spacing.lg + insets.bottom }]}>
              <TouchableOpacity
                style={[styles.forceBtn, completing && styles.forceBtnDisabled]}
                onPress={onForceComplete}
                disabled={completing}
                activeOpacity={0.85}
              >
                {completing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-done" size={18} color="#fff" />
                    <Text style={styles.forceBtnText}>Force Complete</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </>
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

const Row: React.FC<{ label: string; value: string; valueStyle?: any }> = ({
  label,
  value,
  valueStyle,
}) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, valueStyle]} numberOfLines={2}>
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
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  bookingId: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontFamily: undefined,
  },
  amount: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  heroBadges: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginTop: spacing.xs,
  },
  codeText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  codeStrong: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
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
  notes: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 22 },
  kv: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kvLabel: { width: 110, fontSize: fontSize.sm, color: colors.textSecondary },
  kvValue: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  discountValue: { color: colors.success },
  footer: {
    padding: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  forceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  forceBtnDisabled: { opacity: 0.6 },
  balanceCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  balanceTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  balanceText: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  balanceBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  forceBtnText: { color: '#fff', fontSize: fontSize.md, fontWeight: '700' },
});
