import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adminApi } from '../../services/api';
import { BookingDetail } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useTheme } from '../../contexts/ThemeContext';
import { useThemedStyles } from '../../hooks/useThemedStyles';

type Worker = { worker_id: string; full_name: string; status: string };

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function parseWhen(booking: BookingDetail): Date {
  const datePart = booking.appointment_date || '';
  const timePart = (booking.start_time || '09:00').slice(0, 5);
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  if (y && m && d) return new Date(y, m - 1, d, hh || 0, mm || 0);
  return new Date();
}

interface Props {
  visible: boolean;
  booking: BookingDetail;
  onClose: () => void;
  onUpdated: (next: BookingDetail) => void;
}

export const BookingModifySheet: React.FC<Props> = ({ visible, booking, onClose, onUpdated }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [when, setWhen] = useState(() => parseWhen(booking));
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [workerId, setWorkerId] = useState<string | null>(booking.worker_id || null);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [notes, setNotes] = useState(booking.booking_notes || '');
  const [address, setAddress] = useState(booking.service_address || '');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);

  const status = String(booking.booking_status).toLowerCase();
  const canReschedule = ['pending', 'confirmed', 'expired', 'no_show'].includes(status);
  const canCancel = ['pending', 'confirmed'].includes(status);

  useEffect(() => {
    if (!visible) return;
    setWhen(parseWhen(booking));
    setWorkerId(booking.worker_id || null);
    setNotes(booking.booking_notes || '');
    setAddress(booking.service_address || '');
    setReason('');
    setShowCancel(false);
    setCancelReason('');
    adminApi.getBookingTeam(booking.booking_id).then((r) => {
      if (r.success && r.data) setWorkers(r.data);
    }).catch(() => undefined);
  }, [visible, booking]);

  const workerLabel = useMemo(() => {
    if (!workerId) return 'Unassigned';
    return workers.find((w) => w.worker_id === workerId)?.full_name || booking.worker_name || 'Assigned';
  }, [workerId, workers, booking.worker_name]);

  const pickWorker = () => {
    const options = [
      { text: 'Unassigned', onPress: () => setWorkerId(null) },
      ...workers.map((w) => ({ text: w.full_name, onPress: () => setWorkerId(w.worker_id) })),
      { text: 'Cancel', style: 'cancel' as const },
    ];
    Alert.alert('Assign team member', undefined, options);
  };

  const onPick = (_e: any, picked?: Date) => {
    if (Platform.OS === 'android') setPicker(null);
    if (picked) {
      setWhen((prev) => {
        const next = new Date(prev);
        if (picker === 'date') {
          next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
        } else {
          next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
        }
        return next;
      });
    }
  };

  const onSave = async () => {
    if (!canReschedule) return;
    setSaving(true);
    try {
      const res = await adminApi.modifyBooking(booking.booking_id, {
        appointment_date: ymd(when),
        appointment_time: hm(when),
        worker_id: workerId,
        booking_notes: notes.trim() || null,
        ...(booking.is_home_service ? { service_address: address.trim() || null } : {}),
        reason: reason.trim() || undefined,
      });
      if (res.success && res.data) {
        onUpdated(res.data);
        onClose();
      } else {
        Alert.alert('Could not save', res.message || 'Try again.');
      }
    } catch (err: any) {
      Alert.alert('Could not save', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSaving(false);
    }
  };

  const onCancelBooking = () => {
    const why = cancelReason.trim();
    if (why.length < 3) {
      Alert.alert('Reason needed', 'Write a short reason so the client and beautician know why this was cancelled.');
      return;
    }
    Alert.alert(
      'Cancel this booking?',
      'The client is refunded in full to their Bookanizer wallet. The beautician is notified.',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel booking',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              const res = await adminApi.cancelBooking(booking.booking_id, why);
              if (res.success && res.data?.booking) {
                const refund = res.data.refund_processed
                  ? ` ₦${Number(res.data.refund_amount).toLocaleString()} was refunded to the client wallet.`
                  : '';
                Alert.alert('Cancelled', `The booking is cancelled.${refund}`);
                onUpdated(res.data.booking);
                onClose();
              } else {
                Alert.alert('Could not cancel', res.message || 'Try again.');
              }
            } catch (err: any) {
              Alert.alert('Could not cancel', err?.response?.data?.message || err?.message || 'Network error');
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom + 12, spacing.lg) }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>Modify booking</Text>
          <Text style={styles.sub}>{booking.service_booked} · {booking.client_name}</Text>

          <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Date & time</Text>
            <View style={styles.row}>
              <TouchableOpacity style={styles.chip} onPress={() => setPicker('date')} activeOpacity={0.8}>
                <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.chipText}>{when.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.chip} onPress={() => setPicker('time')} activeOpacity={0.8}>
                <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.chipText}>{when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
              </TouchableOpacity>
            </View>
            {picker && (
              <>
                <DateTimePicker value={when} mode={picker} display={Platform.OS === 'ios' ? 'spinner' : 'default'} onChange={onPick} />
                {Platform.OS === 'ios' && (
                  <TouchableOpacity onPress={() => setPicker(null)} style={styles.doneBtn}>
                    <Text style={styles.doneText}>Done</Text>
                  </TouchableOpacity>
                )}
              </>
            )}

            <Text style={styles.label}>Assigned to</Text>
            <TouchableOpacity style={styles.select} onPress={pickWorker} activeOpacity={0.8}>
              <Text style={styles.selectText}>{workerLabel}</Text>
              <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            {booking.is_home_service && (
              <>
                <Text style={styles.label}>Home address</Text>
                <TextInput
                  style={[styles.input, styles.area]}
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Client address"
                  placeholderTextColor={colors.textTertiary}
                  multiline
                />
              </>
            )}

            <Text style={styles.label}>Client note</Text>
            <TextInput
              style={[styles.input, styles.area]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes on this booking"
              placeholderTextColor={colors.textTertiary}
              multiline
            />

            <Text style={styles.label}>Reason (optional)</Text>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Shown on the reschedule notification"
              placeholderTextColor={colors.textTertiary}
            />

            {canCancel && (
              <View style={styles.cancelBox}>
                {!showCancel ? (
                  <TouchableOpacity onPress={() => setShowCancel(true)} activeOpacity={0.8}>
                    <Text style={styles.dangerLink}>Cancel this booking</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <Text style={styles.label}>Why is this being cancelled?</Text>
                    <TextInput
                      style={[styles.input, styles.area]}
                      value={cancelReason}
                      onChangeText={setCancelReason}
                      placeholder="e.g. Client asked support to cancel"
                      placeholderTextColor={colors.textTertiary}
                      multiline
                    />
                    <Text style={styles.hint}>The client is refunded in full to their wallet. Late-cancellation fees are not applied.</Text>
                    <TouchableOpacity
                      style={[styles.dangerBtn, cancelling && { opacity: 0.6 }]}
                      onPress={onCancelBooking}
                      disabled={cancelling}
                      activeOpacity={0.85}
                    >
                      {cancelling ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Confirm cancellation</Text>}
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.primary, saving && { opacity: 0.6 }]}
              onPress={onSave}
              disabled={saving || !canReschedule}
              activeOpacity={0.85}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save changes</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.ghost} onPress={onClose} disabled={saving || cancelling}>
              <Text style={styles.ghostText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: spacing.xs },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: fontSize.sm, color: colors.textSecondary, marginBottom: spacing.sm },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.textSecondary, marginTop: spacing.md, marginBottom: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.background,
  },
  chipText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  doneBtn: { alignSelf: 'flex-end', paddingVertical: spacing.xs },
  doneText: { color: colors.bookanizerOrange, fontWeight: '700' },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.background,
  },
  selectText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    fontSize: fontSize.sm,
  },
  area: { minHeight: 72, textAlignVertical: 'top' },
  hint: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: spacing.xs, lineHeight: 16 },
  cancelBox: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  dangerLink: { color: colors.danger, fontWeight: '700', fontSize: fontSize.sm },
  dangerBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  primary: { flex: 1, backgroundColor: colors.bookanizerOrange, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: fontSize.md },
  ghost: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.lg, justifyContent: 'center' },
  ghostText: { color: colors.textPrimary, fontWeight: '600' },
});
