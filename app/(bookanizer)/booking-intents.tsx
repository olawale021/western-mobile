import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { bookingIntentApi } from '../../services/orgAdmin';
import type { RecoverIntentResult } from '../../types/organizations';

/**
 * Recover Booking Intent (super admins only). For a checkout where the payment
 * succeeded at Paystack but the booking was never created. Mirrors the admin web
 * page /admin/booking-intents.
 */

const OPTIONS = [
  {
    value: false,
    title: 'Not yet',
    body: 'Creates the booking as pending. The beautician is notified of a new booking and the appointment goes ahead (reschedule it if the date has passed).',
  },
  {
    value: true,
    title: 'Yes, already done',
    body: 'Completes the booking on both parties’ behalf and pays the beautician out. Skips the “new booking” alert and sends the completion notice instead.',
  },
];

export default function RecoverBookingIntentScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin } = useAuth();
  const params = useLocalSearchParams<{ intent_id?: string }>();

  const [intentId, setIntentId] = useState('');
  const [serviceDelivered, setServiceDelivered] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message?: string; data?: RecoverIntentResult } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Prefill from an admin notification link (…/booking-intents?intent_id=…).
  useEffect(() => {
    if (params.intent_id) setIntentId(String(params.intent_id));
  }, [params.intent_id]);

  const canSubmit = !loading && !!intentId.trim() && serviceDelivered !== null;

  const recover = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setResult(null);
    setError(null);
    const r = await bookingIntentApi.recover(intentId.trim(), serviceDelivered === true);
    setLoading(false);
    if (r.success) setResult({ message: r.message, data: r.data });
    else setError(r.message || 'Recovery failed');
  };

  const onRecover = () => {
    if (serviceDelivered) {
      Alert.alert(
        'Release the payout now?',
        'This completes the booking and moves the beautician’s service price from pending to available balance straight away.',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Recover & complete', style: 'destructive', onPress: recover }]
      );
    } else {
      recover();
    }
  };

  if (!isSuperAdmin) {
    return (
      <View style={styles.container}>
        <AdminHeader />
        <View style={styles.scroll}>
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>This tool is restricted to Super Admins.</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AdminHeader />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Recover Booking Intent</Text>
          <Text style={styles.subtitle}>
            For a checkout where the <Text style={styles.bold}>payment succeeded at Paystack but the booking was never created</Text>{' '}
            (e.g. the intent expired before the webhook landed). This re-verifies the charge with Paystack, then creates the booking and
            notifies the beautician. It is safe to retry — it never creates a duplicate booking.
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Booking intent ID</Text>
            <TextInput
              style={styles.input}
              value={intentId}
              onChangeText={setIntentId}
              placeholder="e.g. 1261ab74-4c49-46e5-9396-16d5caedf264"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => canSubmit && onRecover()}
            />
            <Text style={styles.hint}>The intent_id from the booking_intents table.</Text>

            <Text style={[styles.label, { marginTop: spacing.md }]}>Did the beautician already carry out this service?</Text>
            {OPTIONS.map((opt) => {
              const selected = serviceDelivered === opt.value;
              return (
                <TouchableOpacity
                  key={String(opt.value)}
                  onPress={() => setServiceDelivered(opt.value)}
                  activeOpacity={0.8}
                  style={[styles.option, selected && styles.optionOn]}
                >
                  <View style={styles.optionHead}>
                    <View style={[styles.radio, selected && styles.radioOn]} />
                    <Text style={styles.optionTitle}>{opt.title}</Text>
                  </View>
                  <Text style={styles.hint}>{opt.body}</Text>
                </TouchableOpacity>
              );
            })}

            {serviceDelivered === true && (
              <View style={styles.warnBox}>
                <Text style={styles.warnText}>
                  This moves money: the beautician’s service price is released from pending to available balance straight away. Only
                  choose this once you have confirmed with them that the client was actually seen.
                </Text>
              </View>
            )}

            <TouchableOpacity style={[styles.submit, !canSubmit && { opacity: 0.5 }]} onPress={onRecover} disabled={!canSubmit}>
              {loading && <ActivityIndicator color={colors.textInverse} />}
              <Text style={styles.submitText}>{loading ? 'Verifying & recovering…' : 'Recover booking'}</Text>
            </TouchableOpacity>
          </View>

          {result && (
            <View style={[styles.resultBox, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
              <Text style={[styles.resultTitle, { color: colors.success }]}>
                {result.data?.already_existed ? 'Already recovered' : 'Booking created ✓'}
              </Text>
              {result.message ? <Text style={styles.resultText}>{result.message}</Text> : null}
              {result.data?.marked_completed && <Text style={styles.resultText}>Marked completed — the beautician’s payout has been released.</Text>}
              {result.data?.balance_outstanding && (
                <Text style={[styles.resultText, { color: colors.warning }]}>
                  This booking isn’t fully paid — the client still owes the balance, and the beautician’s payout stays in pending until it’s settled.
                </Text>
              )}
              {result.data?.booking_id && (
                <Text style={styles.hint} selectable>Booking ID: {result.data.booking_id}</Text>
              )}
            </View>
          )}

          {error && (
            <View style={[styles.resultBox, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
              <Text style={[styles.resultTitle, { color: colors.danger }]}>Could not recover</Text>
              <Text style={[styles.resultText, { color: colors.danger }]}>{error}</Text>
              <Text style={styles.hint}>
                Common causes: the Paystack charge wasn’t actually successful for this reference, the amount doesn’t match, or the time slot is now taken.
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
    title: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary },
    subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
    bold: { fontWeight: '700', color: colors.textPrimary },
    card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.sm },
    label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    input: {
      borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md,
      fontSize: fontSize.sm, color: colors.textPrimary, backgroundColor: colors.background,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    },
    hint: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 16 },
    option: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs, backgroundColor: colors.background },
    optionOn: { borderColor: colors.bookanizerOrange, backgroundColor: colors.brandLight },
    optionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    optionTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
    radio: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.border },
    radioOn: { borderColor: colors.bookanizerOrange, backgroundColor: colors.bookanizerOrange },
    warnBox: { backgroundColor: colors.warningBg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, padding: spacing.md },
    warnText: { fontSize: fontSize.xs, color: colors.textPrimary, lineHeight: 17 },
    submit: {
      marginTop: spacing.sm, backgroundColor: colors.bookanizerOrange, paddingVertical: spacing.md, borderRadius: radius.md,
      alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: spacing.sm,
    },
    submitText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
    resultBox: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.xs },
    resultTitle: { fontSize: fontSize.sm, fontWeight: '700' },
    resultText: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 19 },
  });
