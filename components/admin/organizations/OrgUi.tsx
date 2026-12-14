/**
 * Small building blocks shared by the Organizations screens and forms.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SkeletonBlock } from '../../shared/Skeleton';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useTheme } from '../../../contexts/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { orgAdminApi, type AddressDetails } from '../../../services/orgAdmin';
import AddressAutocompleteInput from '../../shared/AddressAutocompleteInput';
import type { AttachableVendor, Tone } from '../../../types/organizations';

// ---------------------------------------------------------------------------
// Avatar / pill
// ---------------------------------------------------------------------------

export const OrgAvatar: React.FC<{ name: string; logo?: string | null; size?: number }> = ({ name, logo, size = 40 }) => {
  const { colors } = useTheme();
  if (logo) {
    return <Image source={{ uri: logo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.divider }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFF1EB', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#C2470F', fontWeight: '700', fontSize: size * 0.42 }}>{name.trim().charAt(0).toUpperCase() || 'O'}</Text>
    </View>
  );
};

export const Pill: React.FC<{ tone: Tone; label: string }> = ({ tone, label }) => {
  const { colors } = useTheme();
  const map: Record<Tone, { bg: string; fg: string }> = {
    green: { bg: colors.successBg, fg: colors.success },
    amber: { bg: colors.warningBg, fg: colors.warning },
    red: { bg: colors.dangerBg, fg: colors.danger },
    blue: { bg: colors.infoBg, fg: colors.info },
    gray: { bg: colors.divider, fg: colors.textSecondary },
  };
  const c = map[tone];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: c.bg, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill }}>
      <Text style={{ color: c.fg, fontSize: fontSize.xs, fontWeight: '600' }}>{label}</Text>
    </View>
  );
};

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

type BtnKind = 'primary' | 'outline' | 'danger';

export const OrgButton: React.FC<{
  label: string;
  onPress: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  style?: object;
}> = ({ label, onPress, kind = 'outline', disabled, busy, small, style }) => {
  const { colors } = useTheme();
  const bg = kind === 'primary' ? colors.bookanizerOrange : kind === 'danger' ? colors.danger : colors.surface;
  const fg = kind === 'outline' ? colors.textPrimary : colors.textInverse;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || busy}
      activeOpacity={0.8}
      style={[
        {
          backgroundColor: bg,
          borderWidth: kind === 'outline' ? 1 : 0,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: small ? spacing.md : spacing.lg,
          paddingVertical: small ? 6 : spacing.md,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: spacing.xs,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {busy && <ActivityIndicator size="small" color={fg} />}
      <Text style={{ color: fg, fontWeight: '600', fontSize: small ? fontSize.xs : fontSize.sm }}>{label}</Text>
    </TouchableOpacity>
  );
};

// ---------------------------------------------------------------------------
// Form sheet (modal) + fields
// ---------------------------------------------------------------------------

export const FormSheet: React.FC<{
  visible: boolean;
  title: string;
  onClose: () => void;
  saving: boolean;
  error: string | null;
  submitLabel: string;
  onSubmit: () => void;
  children: React.ReactNode;
}> = ({ visible, title, onClose, saving, error, submitLabel, onSubmit, children }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const close = () => { if (!saving) onClose(); };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={close}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.wrap, { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom + 12, spacing.md) }]}
        >
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.header}>
              <Text style={styles.title} numberOfLines={2}>{title}</Text>
              <TouchableOpacity onPress={close} hitSlop={8} disabled={saving}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {children}
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <TouchableOpacity style={[styles.submit, saving && { opacity: 0.7 }]} onPress={onSubmit} disabled={saving}>
                {saving ? <ActivityIndicator color={colors.textInverse} /> : <Text style={styles.submitText}>{submitLabel}</Text>}
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
};

export const FormField: React.FC<
  { label: string; hint?: string; value: string; onChangeText: (t: string) => void; multiline?: boolean } & Omit<TextInputProps, 'value' | 'onChangeText'>
> = ({ label, hint, multiline, ...input }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
        placeholderTextColor={colors.textTertiary}
        autoCorrect={false}
        multiline={multiline}
        {...input}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
};

/** Address with Google suggestions; picking one reports street / city / state / map pin. */
export const AddressField: React.FC<{
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  onSelect?: (d: AddressDetails) => void;
  placeholder?: string;
}> = ({ label, value, onChangeText, onSelect, placeholder }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      <AddressAutocompleteInput
        value={value}
        onChangeText={onChangeText}
        onSelect={onSelect}
        placeholder={placeholder}
        maxLength={500}
        inputStyle={styles.input}
      />
    </View>
  );
};

export const PasswordField: React.FC<{ label: string; value: string; onChangeText: (t: string) => void }> = ({ label, value, onChangeText }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          style={[styles.input, { paddingRight: 64 }]}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          maxLength={128}
          placeholderTextColor={colors.textTertiary}
        />
        <TouchableOpacity onPress={() => setShow((s) => !s)} style={styles.pwToggle} hitSlop={8}>
          <Text style={styles.hint}>{show ? 'Hide' : 'Show'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const FormNote: React.FC<{ children: React.ReactNode; tone?: 'muted' | 'warn' }> = ({ children, tone = 'muted' }) => {
  const styles = useThemedStyles(createStyles);
  return <Text style={tone === 'warn' ? styles.warnNote : styles.note}>{children}</Text>;
};

export const FormLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.label}>{children}</Text>;
};

/** Two-up choice cards (e.g. role picker, create vs link). */
export const ChoiceCard: React.FC<{ title: string; body?: string; selected: boolean; onPress: () => void }> = ({ title, body, selected, onPress }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={[styles.choice, selected && styles.choiceOn]}>
      <View style={[styles.radio, selected && styles.radioOn]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.choiceTitle}>{title}</Text>
        {body ? <Text style={styles.hint}>{body}</Text> : null}
      </View>
    </TouchableOpacity>
  );
};

// ---------------------------------------------------------------------------
// Find a beautician account that can join an organization
// ---------------------------------------------------------------------------

export const VendorSearch: React.FC<{
  picked: AttachableVendor | null;
  onPick: (v: AttachableVendor | null) => void;
}> = ({ picked, onPick }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<AttachableVendor[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const term = search.trim();
    if (term.length < 2 || picked) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      const r = await orgAdminApi.attachableVendors(term);
      setResults(r.success && r.data ? r.data : []);
      setSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [search, picked]);

  if (picked) {
    return (
      <View style={[styles.choice, styles.choiceOn]}>
        <OrgAvatar name={picked.business_name} logo={picked.profile_picture} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={styles.choiceTitle} numberOfLines={1}>{picked.business_name}</Text>
          <Text style={styles.hint} numberOfLines={1}>{picked.email}{picked.location ? ` · ${picked.location}` : ''}</Text>
        </View>
        <TouchableOpacity onPress={() => onPick(null)} hitSlop={8}>
          <Text style={{ color: colors.bookanizerOrange, fontWeight: '600', fontSize: fontSize.sm }}>Change</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>Find beautician account</Text>
      <TextInput
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholder="Business name or email"
        placeholderTextColor={colors.textTertiary}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View style={styles.results}>
        {searching ? (
          [0, 1, 2].map((i) => (
            <View key={i} style={styles.resultRow}>
              <SkeletonBlock width={36} height={36} borderRadius={radius.pill} />
              <View style={{ flex: 1, gap: 6 }}>
                <SkeletonBlock width="60%" height={14} />
                <SkeletonBlock width="40%" height={10} />
              </View>
            </View>
          ))
        ) : search.trim().length < 2 ? (
          <Text style={[styles.hint, { padding: spacing.md }]}>Type at least 2 characters.</Text>
        ) : results.length === 0 ? (
          <Text style={[styles.hint, { padding: spacing.md }]}>
            No matching accounts. Accounts already in an organization and shop-only sellers aren’t listed.
          </Text>
        ) : (
          results.map((v) => (
            <TouchableOpacity key={v.vendor_id} style={styles.resultRow} onPress={() => onPick(v)} activeOpacity={0.7}>
              <OrgAvatar name={v.business_name} logo={v.profile_picture} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.choiceTitle} numberOfLines={1}>
                  {v.business_name}
                  {v.status !== 'active' ? <Text style={{ color: colors.warning, fontWeight: '400' }}> ({v.status})</Text> : null}
                </Text>
                <Text style={styles.hint} numberOfLines={1}>{v.email}{v.location ? ` · ${v.location}` : ''}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: spacing.lg },
    wrap: { flex: 1, justifyContent: 'center', width: '100%' },
    sheet: { width: '100%', maxHeight: '92%', backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    title: { flex: 1, fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
    form: { padding: spacing.lg, gap: spacing.md },
    label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: fontSize.md, color: colors.textPrimary, backgroundColor: colors.background },
    pwToggle: { position: 'absolute', right: spacing.md, top: 0, bottom: 0, justifyContent: 'center' },
    hint: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 16 },
    note: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
    warnNote: { fontSize: fontSize.sm, color: colors.warning, lineHeight: 19, backgroundColor: colors.warningBg, padding: spacing.md, borderRadius: radius.md },
    error: { fontSize: fontSize.sm, color: colors.danger },
    submit: { marginTop: spacing.sm, backgroundColor: colors.bookanizerOrange, paddingVertical: spacing.lg, borderRadius: radius.md, alignItems: 'center' },
    submitText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
    choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.background },
    choiceOn: { borderColor: colors.bookanizerOrange, backgroundColor: colors.brandLight },
    choiceTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.border },
    radioOn: { borderColor: colors.bookanizerOrange, backgroundColor: colors.bookanizerOrange },
    results: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, overflow: 'hidden' },
    resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  });
