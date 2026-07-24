import React, { useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../services/api';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type PromoType = 'flat_discount' | 'percentage_discount';
type AppliesTo = 'users' | 'vendors' | 'all';

interface CreatePromotionModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const PROMO_TYPES: { label: string; value: PromoType }[] = [
  { label: 'Flat amount (₦)', value: 'flat_discount' },
  { label: 'Percentage (%)', value: 'percentage_discount' },
];

const APPLIES_TO: { label: string; value: AppliesTo }[] = [
  { label: 'Clients', value: 'users' },
  { label: 'Beauticians', value: 'vendors' },
  { label: 'Everyone', value: 'all' },
];

export const CreatePromotionModal: React.FC<CreatePromotionModalProps> = ({
  visible,
  onClose,
  onCreated,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [promoCode, setPromoCode] = useState('');
  const [promoName, setPromoName] = useState('');
  const [promoType, setPromoType] = useState<PromoType>('percentage_discount');
  const [discountValue, setDiscountValue] = useState('');
  const [appliesTo, setAppliesTo] = useState<AppliesTo>('users');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [maxRedemptions, setMaxRedemptions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setPromoCode('');
    setPromoName('');
    setPromoType('percentage_discount');
    setDiscountValue('');
    setAppliesTo('users');
    setStartDate('');
    setEndDate('');
    setMaxRedemptions('');
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    const code = promoCode.trim().toUpperCase();
    const name = promoName.trim();
    const value = Number(discountValue);
    if (!code || !name || !startDate || !endDate || !Number.isFinite(value) || value <= 0) {
      Alert.alert('Missing fields', 'Fill in code, name, discount, and both dates.');
      return;
    }
    if (promoType === 'percentage_discount' && value > 100) {
      Alert.alert('Invalid discount', 'Percentage cannot exceed 100.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminApi.createPromotion({
        promo_code: code,
        promo_name: name,
        promo_type: promoType,
        discount_value: value,
        applies_to: appliesTo,
        start_date: new Date(startDate).toISOString(),
        end_date: new Date(endDate).toISOString(),
        max_redemptions: maxRedemptions.trim() ? Number(maxRedemptions) : null,
      });
      if (res.success) {
        reset();
        onCreated();
        onClose();
        Alert.alert('Created', 'Promotion created successfully.');
      } else {
        Alert.alert('Failed', res.message || res.error || 'Could not create promotion.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.error || err?.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.keyboardWrap,
            { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md },
          ]}
        >
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.header}>
              <Text style={styles.title}>Create Promotion</Text>
              <TouchableOpacity onPress={handleClose} hitSlop={8} disabled={submitting}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.form}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Field label="Promo code">
                <TextInput
                  style={styles.input}
                  value={promoCode}
                  onChangeText={(t) => setPromoCode(t.toUpperCase())}
                  autoCapitalize="characters"
                  placeholder="e.g. SUMMER20"
                  placeholderTextColor={colors.textTertiary}
                />
              </Field>
              <Field label="Promo name">
                <TextInput
                  style={styles.input}
                  value={promoName}
                  onChangeText={setPromoName}
                  placeholder="Summer sale"
                  placeholderTextColor={colors.textTertiary}
                />
              </Field>

              <Text style={styles.fieldLabel}>Discount type</Text>
              <View style={styles.chipRow}>
                {PROMO_TYPES.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.chip, promoType === opt.value && styles.chipActive]}
                    onPress={() => setPromoType(opt.value)}
                  >
                    <Text style={[styles.chipText, promoType === opt.value && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Field label="Discount value">
                <TextInput
                  style={styles.input}
                  value={discountValue}
                  onChangeText={setDiscountValue}
                  keyboardType="decimal-pad"
                  placeholder={promoType === 'percentage_discount' ? '10' : '500'}
                  placeholderTextColor={colors.textTertiary}
                />
              </Field>

              <Text style={styles.fieldLabel}>Applies to</Text>
              <View style={styles.chipRow}>
                {APPLIES_TO.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.chip, appliesTo === opt.value && styles.chipActive]}
                    onPress={() => setAppliesTo(opt.value)}
                  >
                    <Text style={[styles.chipText, appliesTo === opt.value && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Field label="Start date (YYYY-MM-DD)">
                <TextInput
                  style={styles.input}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="2026-06-08"
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="none"
                />
              </Field>
              <Field label="End date (YYYY-MM-DD)">
                <TextInput
                  style={styles.input}
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="2026-12-31"
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="none"
                />
              </Field>
              <Field label="Max redemptions (optional)">
                <TextInput
                  style={styles.input}
                  value={maxRedemptions}
                  onChangeText={setMaxRedemptions}
                  keyboardType="number-pad"
                  placeholder="Unlimited"
                  placeholderTextColor={colors.textTertiary}
                />
              </Field>

              <TouchableOpacity
                style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.textInverse} />
                ) : (
                  <Text style={styles.submitBtnText}>Create Promotion</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    keyboardWrap: {
      flex: 1,
      justifyContent: 'center',
      width: '100%',
    },
    sheet: {
      width: '100%',
      maxHeight: '92%',
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 24,
      elevation: 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
    scroll: { flexGrow: 0 },
    form: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg },
    field: { gap: spacing.xs },
    fieldLabel: {
      fontSize: fontSize.sm,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: fontSize.md,
      color: colors.textPrimary,
      backgroundColor: colors.background,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    chipActive: {
      borderColor: colors.bookanizerOrange,
      backgroundColor: colors.brandLight,
    },
    chipText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
    chipTextActive: { color: colors.bookanizerOrange },
    submitBtn: {
      marginTop: spacing.sm,
      backgroundColor: colors.bookanizerOrange,
      paddingVertical: spacing.lg,
      borderRadius: radius.md,
      alignItems: 'center',
    },
    submitBtnDisabled: { opacity: 0.7 },
    submitBtnText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  });
