import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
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
import { adminApi, BookingCompletionPreview, ShortfallHandling } from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import { BookingDetail } from '../../../types/global';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { BookingModifySheet } from '../../../components/admin/BookingModifySheet';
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
  const { isSuperAdmin, isSupportAdmin } = useAuth();
  const canModify = isSuperAdmin || isSupportAdmin;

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
  // Force-complete preview (same flow as web): what will move, and a shortfall
  // choice when the client's wallet can't cover the clawback.
  const [preview, setPreview] = useState<BookingCompletionPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [shortfallChoice, setShortfallChoice] = useState<ShortfallHandling | null>(null);
  const [sendingLink, setSendingLink] = useState(false);
  const [modifyOpen, setModifyOpen] = useState(false);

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

  // Force-complete confirmed / expired / no-show bookings. Super-admin only.
  // Step 1: load the preview; step 2: confirm (with a shortfall choice if needed).
  const onForceComplete = async () => {
    if (!id || !detail) return;
    setLoadingPreview(true);
    setShortfallChoice(null);
    try {
      const res = await adminApi.getCompletionPreview(id);
      if (res.success && res.data) setPreview(res.data);
      else Alert.alert('Failed', res.message || 'Could not load the completion preview.');
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoadingPreview(false);
    }
  };

  const closePreview = () => {
    if (completing) return;
    setPreview(null);
    setShortfallChoice(null);
  };

  const onConfirmForceComplete = async () => {
    if (!id || !preview) return;
    if (preview.requiresShortfallDecision && !shortfallChoice) return;
    setCompleting(true);
    try {
      const res = await adminApi.completeBooking(id, shortfallChoice ?? undefined);
      if (res.success) {
        setPreview(null);
        setShortfallChoice(null);
        Alert.alert('Success', 'Booking force-completed successfully.');
        await load();
      } else {
        Alert.alert('Failed', res.message || 'Could not complete the booking.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setCompleting(false);
    }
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

  const naira = (n?: number) => `₦${Number(n || 0).toLocaleString()}`;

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
    ['confirmed', 'expired', 'no_show'].includes(String(detail.booking_status).toLowerCase());

  const showModify =
    canModify &&
    !!detail &&
    ['pending', 'confirmed', 'expired', 'no_show'].includes(String(detail.booking_status).toLowerCase());

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Booking Details</Text>
        {showModify ? (
          <TouchableOpacity onPress={() => setModifyOpen(true)} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="create-outline" size={22} color={colors.bookanizerOrange} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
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

          {showModify && !showForceComplete && (
            <View style={[styles.footer, { paddingBottom: spacing.lg + insets.bottom }]}>
              <TouchableOpacity style={[styles.modifyBtn, { flex: 1 }]} onPress={() => setModifyOpen(true)} activeOpacity={0.85}>
                <Ionicons name="create-outline" size={18} color={colors.bookanizerOrange} />
                <Text style={styles.modifyBtnText}>Modify booking</Text>
              </TouchableOpacity>
            </View>
          )}

          {showForceComplete && (
            <View style={[styles.footer, { paddingBottom: spacing.lg + insets.bottom }]}>
              {showModify && (
                <TouchableOpacity style={styles.modifyBtn} onPress={() => setModifyOpen(true)} activeOpacity={0.85}>
                  <Ionicons name="create-outline" size={18} color={colors.bookanizerOrange} />
                  <Text style={styles.modifyBtnText}>Modify</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.forceBtn, { flex: 1 }, (completing || loadingPreview) && styles.forceBtnDisabled]}
                onPress={onForceComplete}
                disabled={completing || loadingPreview}
                activeOpacity={0.85}
              >
                {loadingPreview ? (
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

          {detail && (
            <BookingModifySheet
              visible={modifyOpen}
              booking={detail}
              onClose={() => setModifyOpen(false)}
              onUpdated={(next) => { setDetail(next); setModifyOpen(false); }}
            />
          )}

          <Modal visible={!!preview} transparent animationType="slide" onRequestClose={closePreview}>
            <View style={styles.sheetOverlay}>
              <Pressable style={StyleSheet.absoluteFill} onPress={closePreview} />
              <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom + 12, spacing.lg) }]}>
                <Text style={styles.sheetTitle}>Force Complete — preview</Text>
                {preview && (
                  <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: spacing.sm }}>
                    {!preview.isCorrectionCase ? (
                      <Text style={styles.sheetText}>
                        This will complete the booking and release <Text style={styles.sheetStrong}>{naira(preview.vendorCredit)}</Text> to the vendor.
                      </Text>
                    ) : (
                      <>
                        <Text style={styles.sheetText}>
                          This booking was settled as {detail?.booking_status} — the vendor was underpaid and the client was refunded. Correcting:
                        </Text>
                        <View style={styles.previewGrid}>
                          <View style={styles.previewCell}>
                            <Text style={styles.previewLabel}>Credit vendor</Text>
                            <Text style={[styles.previewValue, { color: colors.success }]}>+{naira(preview.vendorCredit)}</Text>
                          </View>
                          <View style={styles.previewCell}>
                            <Text style={styles.previewLabel}>Claw back from client</Text>
                            <Text style={[styles.previewValue, { color: colors.danger }]}>-{naira(preview.clientClawback)}</Text>
                          </View>
                        </View>
                        <Text style={styles.previewHint}>Client&apos;s current wallet balance: {naira(preview.clientBalance)}</Text>

                        {preview.requiresShortfallDecision && (
                          <View style={styles.shortfallBox}>
                            <Text style={styles.shortfallTitle}>
                              ⚠ Shortfall: the client&apos;s balance can&apos;t cover the full {naira(preview.shortfall)} clawback. Choose how to handle it:
                            </Text>
                            {([
                              ['force_negative', 'Force negative', 'Debit the full amount; wallet goes negative (client owes the rest)'],
                              ['cap_at_available', 'Cap at available', `Only debit what's there (${naira(preview.clientBalance)}), absorb the rest`],
                              ['skip_client', 'Skip client entirely', 'Only fix the vendor side; leave the client wallet untouched'],
                            ] as [ShortfallHandling, string, string][]).map(([key, title, body]) => (
                              <TouchableOpacity key={key} style={styles.radioRow} onPress={() => setShortfallChoice(key)} activeOpacity={0.7}>
                                <Ionicons
                                  name={shortfallChoice === key ? 'radio-button-on' : 'radio-button-off'}
                                  size={20}
                                  color={shortfallChoice === key ? colors.bookanizerOrange : colors.textSecondary}
                                />
                                <Text style={styles.radioText}><Text style={styles.sheetStrong}>{title}</Text> — {body}</Text>
                              </TouchableOpacity>
                            ))}
                            {!!preview.recentClientTransactions?.length && (
                              <View style={styles.recentBox}>
                                <Text style={styles.previewLabel}>Client&apos;s recent wallet activity:</Text>
                                {preview.recentClientTransactions.map((t, i) => (
                                  <Text key={i} style={styles.previewHint}>
                                    {new Date(t.created_at).toLocaleDateString()} · {t.transaction_type} {naira(t.amount)} — {t.description}
                                  </Text>
                                ))}
                              </View>
                            )}
                          </View>
                        )}
                      </>
                    )}
                  </ScrollView>
                )}
                <View style={styles.sheetActions}>
                  <TouchableOpacity
                    style={[styles.forceBtn, { flex: 1 }, (completing || (!!preview?.requiresShortfallDecision && !shortfallChoice)) && styles.forceBtnDisabled]}
                    onPress={onConfirmForceComplete}
                    disabled={completing || (!!preview?.requiresShortfallDecision && !shortfallChoice)}
                    activeOpacity={0.85}
                  >
                    {completing ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.forceBtnText}>Confirm & Apply</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelBtn} onPress={closePreview} disabled={completing} activeOpacity={0.85}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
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
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  modifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
  },
  modifyBtnText: { color: colors.bookanizerOrange, fontSize: fontSize.md, fontWeight: '700' },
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
  sheetOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  sheetText: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 21 },
  sheetStrong: { fontWeight: '700', color: colors.textPrimary },
  previewGrid: { flexDirection: 'row', gap: spacing.sm },
  previewCell: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.background },
  previewLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
  previewValue: { fontSize: fontSize.lg, fontWeight: '800', marginTop: 2 },
  previewHint: { fontSize: fontSize.xs, color: colors.textSecondary },
  shortfallBox: { borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  shortfallTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.danger },
  radioRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  radioText: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 20 },
  recentBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: 2 },
  sheetActions: { flexDirection: 'row', gap: spacing.sm },
  cancelBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { fontSize: fontSize.md, fontWeight: '600', color: colors.textPrimary },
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
