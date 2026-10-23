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

/**
 * Super admin: create a beautician (or shop-only seller) with a temporary
 * password. Mirrors the web admin's AddVendorModal; same server endpoint.
 */

const EMPTY = { business_name: '', first_name: '', last_name: '', email: '', phone_number: '', location: '', password: '' };
type Field = keyof typeof EMPTY;

const FIELDS: { key: Field; label: string; placeholder: string; keyboardType?: 'email-address' | 'phone-pad'; autoCapitalize?: 'none' | 'words' }[] = [
  { key: 'business_name', label: 'Business name *', placeholder: 'e.g. Glow by Ada', autoCapitalize: 'words' },
  { key: 'first_name', label: 'Owner first name', placeholder: 'First name', autoCapitalize: 'words' },
  { key: 'last_name', label: 'Owner last name', placeholder: 'Last name', autoCapitalize: 'words' },
  { key: 'email', label: 'Email (their login) *', placeholder: 'owner@example.com', keyboardType: 'email-address', autoCapitalize: 'none' },
  { key: 'phone_number', label: 'Phone (WhatsApp)', placeholder: '08012345678', keyboardType: 'phone-pad', autoCapitalize: 'none' },
  { key: 'location', label: 'Business address', placeholder: '54 Diya Street, Ifako-Gbagada, Lagos', autoCapitalize: 'words' },
  { key: 'password', label: 'Temporary password * (min 8)', placeholder: 'They change it after signing in', autoCapitalize: 'none' },
];

export const AddBeauticianModal: React.FC<{ visible: boolean; onClose: () => void; onCreated: (vendorId: string) => void }> = ({ visible, onClose, onCreated }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState(EMPTY);
  const [type, setType] = useState<'beautician' | 'seller'>('beautician');
  const [saving, setSaving] = useState(false);

  const close = () => { if (saving) return; setForm(EMPTY); setType('beautician'); onClose(); };

  const submit = async () => {
    const email = form.email.trim().toLowerCase();
    if (!form.business_name.trim()) return Alert.alert('Missing name', 'Enter the business name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Alert.alert('Invalid email', 'Enter a valid email address.');
    if (form.password.length < 8) return Alert.alert('Password too short', 'The temporary password must be at least 8 characters.');
    setSaving(true);
    try {
      const r = await adminApi.createVendorAdmin({ ...form, email, phone_number: form.phone_number.trim() || null, account_type: type });
      if (!r.success || !r.data) throw new Error(r.message || 'Could not create the account');
      const id = r.data.vendor_id;
      const pw = form.password;
      setForm(EMPTY);
      setType('beautician');
      onClose();
      Alert.alert(
        'Account created',
        `${r.data.business_name} can sign in now with:\n\nEmail: ${email}\nPassword: ${pw}\n\nShare these privately and ask them to change the password after signing in. This password won't be shown again.`,
        [{ text: 'Add logo & services', onPress: () => onCreated(id) }],
      );
    } catch (err: any) {
      Alert.alert('Not created', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={close}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.wrap, { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom + 12, spacing.md) }]}
        >
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.header}>
              <Text style={styles.title}>Add beautician</Text>
              <TouchableOpacity onPress={close} hitSlop={8} disabled={saving}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.typeRow}>
                {(['beautician', 'seller'] as const).map((t) => (
                  <TouchableOpacity key={t} onPress={() => setType(t)} style={[styles.typeBtn, type === t && styles.typeBtnOn]} activeOpacity={0.8}>
                    <Text style={[styles.typeTitle, type === t && styles.typeTitleOn]}>{t === 'beautician' ? 'Beautician' : 'Shop-only seller'}</Text>
                    <Text style={styles.typeSub}>{t === 'beautician' ? 'Bookings, services, shop' : 'Sells products only'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {FIELDS.map((f) => (
                <View key={f.key} style={{ gap: spacing.xs }}>
                  <Text style={styles.label}>{f.label}</Text>
                  <TextInput
                    style={styles.input}
                    value={form[f.key]}
                    onChangeText={(t) => setForm({ ...form, [f.key]: t })}
                    placeholder={f.placeholder}
                    placeholderTextColor={colors.textTertiary}
                    keyboardType={f.keyboardType}
                    autoCapitalize={f.autoCapitalize ?? 'sentences'}
                    autoCorrect={false}
                    editable={!saving}
                  />
                </View>
              ))}
              <Text style={styles.hint}>Starts like a normal sign-up: free trial on, not verified until KYC.</Text>
              <TouchableOpacity style={[styles.submit, saving && { opacity: 0.7 }]} onPress={submit} disabled={saving}>
                {saving ? <ActivityIndicator color={colors.textInverse} /> : <Text style={styles.submitText}>Create account</Text>}
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: spacing.lg },
    wrap: { flex: 1, justifyContent: 'center', width: '100%' },
    sheet: { width: '100%', maxHeight: '92%', backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
    form: { padding: spacing.lg, gap: spacing.md },
    typeRow: { flexDirection: 'row', gap: spacing.sm },
    typeBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.background },
    typeBtnOn: { borderColor: colors.bookanizerOrange, backgroundColor: colors.brandLight },
    typeTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    typeTitleOn: { color: colors.brandText, fontWeight: '700' },
    typeSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
    label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: fontSize.md, color: colors.textPrimary, backgroundColor: colors.background },
    hint: { fontSize: fontSize.xs, color: colors.textSecondary },
    submit: { marginTop: spacing.sm, backgroundColor: colors.bookanizerOrange, paddingVertical: spacing.lg, borderRadius: radius.md, alignItems: 'center' },
    submitText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  });
