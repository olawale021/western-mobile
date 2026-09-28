import React, { useEffect, useState } from 'react';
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
import { VendorDetailsUpdateResponse, VendorEditableDetails } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type EditableField = keyof VendorEditableDetails;

const FIELDS: {
  key: EditableField;
  label: string;
  placeholder: string;
  keyboardType?: 'email-address' | 'phone-pad' | 'url';
  autoCapitalize?: 'none' | 'words' | 'sentences';
  multiline?: boolean;
}[] = [
  { key: 'first_name', label: 'First name', placeholder: 'First name', autoCapitalize: 'words' },
  { key: 'last_name', label: 'Last name', placeholder: 'Last name', autoCapitalize: 'words' },
  { key: 'business_name', label: 'Business name', placeholder: 'Business name', autoCapitalize: 'words' },
  { key: 'email', label: 'Email', placeholder: 'email@example.com', keyboardType: 'email-address', autoCapitalize: 'none' },
  { key: 'phone_number', label: 'Phone number', placeholder: '+2348012345678', keyboardType: 'phone-pad', autoCapitalize: 'none' },
  { key: 'location', label: 'Location', placeholder: 'Lagos, Nigeria', autoCapitalize: 'words' },
  { key: 'bio', label: 'Bio', placeholder: 'Short description…', autoCapitalize: 'sentences', multiline: true },
  { key: 'website', label: 'Website', placeholder: 'https://example.com', keyboardType: 'url', autoCapitalize: 'none' },
  { key: 'instagram_username', label: 'Instagram username', placeholder: 'username (without @)', autoCapitalize: 'none' },
];

interface EditVendorDetailsModalProps {
  visible: boolean;
  vendorId: string;
  vendor: VendorEditableDetails;
  onClose: () => void;
  /** Called after a successful save with the updated vendor fields + change diff. */
  onSaved: (result: VendorDetailsUpdateResponse) => void;
}

export const EditVendorDetailsModal: React.FC<EditVendorDetailsModalProps> = ({
  visible,
  vendorId,
  vendor,
  onClose,
  onSaved,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [values, setValues] = useState<Record<EditableField, string>>(() => toFormValues(vendor));
  const [submitting, setSubmitting] = useState(false);

  // Re-seed the form each time the modal opens with the latest vendor data
  useEffect(() => {
    if (visible) setValues(toFormValues(vendor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const setField = (key: EditableField, text: string) =>
    setValues((prev) => ({ ...prev, [key]: text }));

  const changedPayload = (): VendorEditableDetails => {
    const payload: VendorEditableDetails = {};
    for (const { key } of FIELDS) {
      const current = (vendor[key] ?? '') as string;
      const next = values[key];
      if (next.trim() === String(current).trim()) continue;
      payload[key] = next.trim() === '' ? null : next.trim();
    }
    return payload;
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleSubmit = async () => {
    const payload = changedPayload();
    if (Object.keys(payload).length === 0) {
      Alert.alert('No changes', 'Edit at least one field before saving.');
      return;
    }
    if (payload.email !== undefined) {
      const email = (payload.email || '').toLowerCase().trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        Alert.alert('Invalid email', 'Please provide a valid email address.');
        return;
      }
      payload.email = email;
    }
    if (payload.instagram_username) {
      payload.instagram_username = payload.instagram_username.replace(/^@/, '');
    }

    setSubmitting(true);
    try {
      const res = await adminApi.updateVendorDetails(vendorId, payload);
      if (res.success && res.data) {
        onSaved(res.data);
        onClose();
        Alert.alert('Saved', res.message || 'Beautician details updated.');
      } else {
        Alert.alert('Failed', res.message || 'Could not update details.');
      }
    } catch (err: any) {
      Alert.alert(
        'Failed',
        err?.response?.data?.message || err?.message || 'Network error'
      );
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
              <Text style={styles.title}>Edit Details</Text>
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
              <View style={styles.noticeRow}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.noticeText}>
                  Changing the email also updates the beautician's login email. Every edit is
                  recorded in the audit log.
                </Text>
              </View>

              {FIELDS.map((f) => (
                <View key={f.key} style={styles.field}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.input, f.multiline && styles.inputMultiline]}
                    value={values[f.key]}
                    onChangeText={(t) => setField(f.key, t)}
                    placeholder={f.placeholder}
                    placeholderTextColor={colors.textTertiary}
                    keyboardType={f.keyboardType}
                    autoCapitalize={f.autoCapitalize ?? 'sentences'}
                    autoCorrect={false}
                    multiline={f.multiline}
                    editable={!submitting}
                  />
                </View>
              ))}

              <TouchableOpacity
                style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.textInverse} />
                ) : (
                  <Text style={styles.submitBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
};

function toFormValues(vendor: VendorEditableDetails): Record<EditableField, string> {
  const out = {} as Record<EditableField, string>;
  for (const { key } of FIELDS) {
    out[key] = vendor[key] != null ? String(vendor[key]) : '';
  }
  return out;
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
    noticeRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      backgroundColor: colors.background,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    noticeText: { flex: 1, fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 16 },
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
    inputMultiline: {
      minHeight: 90,
      textAlignVertical: 'top',
    },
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
