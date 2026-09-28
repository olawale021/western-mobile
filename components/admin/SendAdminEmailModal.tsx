import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../services/api';
import { NotificationVendorOption } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';
import {
  AsyncSearch,
  CLIENT_SUBTARGETS,
  Dropdown,
  Field,
  VENDOR_SUBTARGETS,
} from './SendNotificationModal';

type EmailTarget = 'all' | 'clients' | 'vendors';

const TARGETS: { label: string; value: EmailTarget }[] = [
  { label: 'All users', value: 'all' },
  { label: 'Clients', value: 'clients' },
  { label: 'Beauticians', value: 'vendors' },
];

// `{{token}}` merge fields the server fills in per recipient at send time.
const PLACEHOLDERS: { token: string; hint: string }[] = [
  { token: 'name', hint: 'Recipient name' },
  { token: 'first_name', hint: 'First name' },
  { token: 'business_name', hint: 'Business name' },
];

const labelOf = (opts: { value: string; label: string }[], v: string) =>
  opts.find((o) => o.value === v)?.label ?? v;

interface SendAdminEmailModalProps {
  visible: boolean;
  onClose: () => void;
  onSent: () => void;
}

export const SendAdminEmailModal: React.FC<SendAdminEmailModalProps> = ({
  visible,
  onClose,
  onSent,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState<EmailTarget>('all');
  const [submitting, setSubmitting] = useState(false);

  // Beautician / client sub-targeting — same segments as the push composer.
  const [vendorSubTarget, setVendorSubTarget] = useState('all_vendors');
  const [clientSubTarget, setClientSubTarget] = useState('all_clients');
  const [filteredVendors, setFilteredVendors] = useState<NotificationVendorOption[]>([]);
  const [filteredVendorsLoading, setFilteredVendorsLoading] = useState(false);
  const [selectedVendors, setSelectedVendors] = useState<NotificationVendorOption[]>([]);

  const reset = () => {
    setSubject('');
    setBody('');
    setTarget('all');
    setVendorSubTarget('all_vendors');
    setClientSubTarget('all_clients');
    setFilteredVendors([]);
    setSelectedVendors([]);
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const changeVendorSubTarget = (val: string) => {
    setVendorSubTarget(val);
    setSelectedVendors([]);
    if (val !== 'all_vendors' && val !== 'select') {
      setFilteredVendorsLoading(true);
      adminApi
        .listNotificationVendorsByStatus(val)
        .then((res) => setFilteredVendors(res.success && res.data ? res.data : []))
        .catch(() => setFilteredVendors([]))
        .finally(() => setFilteredVendorsLoading(false));
    } else {
      setFilteredVendors([]);
    }
  };

  const toggleVendor = (v: NotificationVendorOption) => {
    setSelectedVendors((prev) =>
      prev.some((x) => x.vendor_id === v.vendor_id)
        ? prev.filter((x) => x.vendor_id !== v.vendor_id)
        : [...prev, v]
    );
  };

  const allFilteredSelected =
    filteredVendors.length > 0 && selectedVendors.length === filteredVendors.length;

  // Mirrors the web admin's target-string resolution (emails/send/page.tsx).
  const resolvedTarget = (): string => {
    if (target === 'vendors') {
      if (vendorSubTarget === 'all_vendors') return 'vendors';
      if (vendorSubTarget === 'select') return 'specific_vendors';
      if (selectedVendors.length > 0 && selectedVendors.length < filteredVendors.length) {
        return 'specific_vendors';
      }
      return `vendors_${vendorSubTarget}`;
    }
    if (target === 'clients') {
      return clientSubTarget === 'all_clients' ? 'clients' : `clients_${clientSubTarget}`;
    }
    return 'all';
  };

  const audienceLabel = (): string => {
    if (target === 'vendors') {
      if (vendorSubTarget === 'select') return `${selectedVendors.length} selected beautician(s)`;
      if (vendorSubTarget === 'all_vendors') return 'all beauticians';
      const base = labelOf(VENDOR_SUBTARGETS, vendorSubTarget);
      if (selectedVendors.length > 0 && selectedVendors.length < filteredVendors.length) {
        return `${selectedVendors.length} of ${filteredVendors.length} · ${base}`;
      }
      return `${filteredVendors.length} beautician(s) · ${base}`;
    }
    if (target === 'clients') {
      return clientSubTarget === 'all_clients'
        ? 'all clients'
        : `clients · ${labelOf(CLIENT_SUBTARGETS, clientSubTarget)}`;
    }
    return 'all users (clients + beauticians)';
  };

  const insertPlaceholder = (token: string) => {
    setBody((prev) => `${prev}{{${token}}}`);
  };

  const doSend = async () => {
    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    setSubmitting(true);
    try {
      const body_html = `<div style="font-family:sans-serif;line-height:1.5;">${trimmedBody
        .split('\n')
        .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
        .join('')}</div>`;

      const finalTarget = resolvedTarget();
      const res = await adminApi.sendAdminEmail({
        subject: trimmedSubject,
        body_html,
        target: finalTarget,
        ...(finalTarget === 'specific_vendors' && {
          target_vendor_ids: selectedVendors.map((v) => v.vendor_id),
        }),
      });

      if (res.success) {
        reset();
        onSent();
        onClose();
        Alert.alert('Sent', 'Email broadcast queued successfully.');
      } else {
        Alert.alert('Failed', res.message || (res as { error?: string }).error || 'Could not send email.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.error || err?.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSend = () => {
    if (!subject.trim() || !body.trim()) {
      Alert.alert('Missing fields', 'Subject and message are required.');
      return;
    }
    if (target === 'vendors' && vendorSubTarget === 'select' && selectedVendors.length === 0) {
      Alert.alert('No beauticians selected', 'Search and add at least one beautician.');
      return;
    }
    if (
      target === 'vendors' &&
      vendorSubTarget !== 'all_vendors' &&
      vendorSubTarget !== 'select'
    ) {
      if (filteredVendorsLoading) {
        Alert.alert('Still loading', 'Beauticians for this filter are still loading.');
        return;
      }
      if (filteredVendors.length === 0) {
        Alert.alert('No recipients', `No beauticians match "${labelOf(VENDOR_SUBTARGETS, vendorSubTarget)}".`);
        return;
      }
    }
    Alert.alert(
      'Confirm send',
      `Send "${subject.trim()}" to ${audienceLabel()}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send', style: 'default', onPress: doSend },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <Text style={styles.title}>Send Email</Text>
          <TouchableOpacity onPress={handleClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <Text style={styles.fieldLabel}>Audience</Text>
          <View style={styles.chipRow}>
            {TARGETS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.chip, target === opt.value && styles.chipActive]}
                onPress={() => setTarget(opt.value)}
              >
                <Text style={[styles.chipText, target === opt.value && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Beautician sub-targeting */}
          {target === 'vendors' && (
            <>
              <Field label="Beautician Filter">
                <Dropdown
                  value={vendorSubTarget}
                  options={VENDOR_SUBTARGETS}
                  onChange={changeVendorSubTarget}
                />
              </Field>

              {vendorSubTarget !== 'all_vendors' && vendorSubTarget !== 'select' && (
                <View style={styles.listBox}>
                  {filteredVendorsLoading ? (
                    <Text style={styles.listHint}>Loading beauticians…</Text>
                  ) : filteredVendors.length === 0 ? (
                    <Text style={styles.listHint}>No beauticians match this filter.</Text>
                  ) : (
                    <>
                      <View style={styles.listHeader}>
                        <Text style={styles.listCount}>
                          {selectedVendors.length === 0
                            ? `All ${filteredVendors.length} will receive this`
                            : `${selectedVendors.length} of ${filteredVendors.length} selected`}
                        </Text>
                        <TouchableOpacity
                          onPress={() =>
                            setSelectedVendors(allFilteredSelected ? [] : [...filteredVendors])
                          }
                        >
                          <Text style={styles.listAction}>
                            {allFilteredSelected ? 'Deselect all' : 'Select all'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      {filteredVendors.map((v) => {
                        const checked = selectedVendors.some((x) => x.vendor_id === v.vendor_id);
                        return (
                          <TouchableOpacity
                            key={v.vendor_id}
                            style={styles.checkRow}
                            onPress={() => toggleVendor(v)}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name={checked ? 'checkbox' : 'square-outline'}
                              size={20}
                              color={checked ? colors.bookanizerOrange : colors.textTertiary}
                            />
                            <View style={styles.checkText}>
                              <Text style={styles.checkPrimary}>{v.business_name}</Text>
                              {(v.owner_name && v.owner_name !== v.business_name) || v.email ? (
                                <Text style={styles.checkSecondary}>
                                  {[
                                    v.owner_name && v.owner_name !== v.business_name ? v.owner_name : null,
                                    v.email,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </>
                  )}
                </View>
              )}

              {vendorSubTarget === 'select' && (
                <Field label="Search & Add Beauticians">
                  <AsyncSearch<NotificationVendorOption>
                    placeholder="Search beautician by name…"
                    fetchFn={(q) =>
                      adminApi
                        .searchNotificationVendors(q)
                        .then((r) => (r.success && r.data ? r.data : []))
                    }
                    keyOf={(v) => v.vendor_id}
                    primary={(v) => v.business_name}
                    secondary={(v) => v.email}
                    onPick={(v) =>
                      setSelectedVendors((prev) =>
                        prev.some((x) => x.vendor_id === v.vendor_id) ? prev : [...prev, v]
                      )
                    }
                  />
                  {selectedVendors.length > 0 && (
                    <View style={styles.selectedChips}>
                      {selectedVendors.map((v) => (
                        <View key={v.vendor_id} style={styles.selectedChip}>
                          <Text style={styles.selectedChipText}>{v.business_name}</Text>
                          <TouchableOpacity onPress={() => toggleVendor(v)} hitSlop={6}>
                            <Ionicons name="close" size={14} color={colors.textSecondary} />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </Field>
              )}
            </>
          )}

          {/* Client sub-targeting */}
          {target === 'clients' && (
            <Field label="Client Filter" hint="Same segments as the push-notification composer.">
              <Dropdown
                value={clientSubTarget}
                options={CLIENT_SUBTARGETS}
                onChange={setClientSubTarget}
              />
            </Field>
          )}

          <Text style={styles.fieldLabel}>Subject</Text>
          <TextInput
            style={styles.input}
            value={subject}
            onChangeText={setSubject}
            placeholder="e.g. {{business_name}}, a quick update"
            placeholderTextColor={colors.textTertiary}
          />

          <Text style={styles.fieldLabel}>Message</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={body}
            onChangeText={setBody}
            placeholder={'Hi {{name}},\n\nWrite your message…'}
            placeholderTextColor={colors.textTertiary}
            multiline
            textAlignVertical="top"
          />
          <View style={styles.placeholderRow}>
            <Text style={styles.placeholderLabel}>Insert:</Text>
            {PLACEHOLDERS.map((p) => (
              <TouchableOpacity
                key={p.token}
                style={styles.placeholderChip}
                onPress={() => insertPlaceholder(p.token)}
                accessibilityLabel={`Insert ${p.hint}`}
              >
                <Text style={styles.placeholderChipText}>{`{{${p.token}}}`}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.helpText}>
            Placeholders are filled in for each recipient. For beauticians, {'{{name}}'} is the owner
            and {'{{business_name}}'} their business; for clients both use the client's name.
          </Text>

          <TouchableOpacity
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleSend}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <Text style={styles.submitBtnText}>Send broadcast</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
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
    form: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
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
      backgroundColor: colors.surface,
    },
    textArea: { minHeight: 140 },
    helpText: { fontSize: fontSize.xs, color: colors.textTertiary, lineHeight: 16 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    chipActive: {
      borderColor: colors.bookanizerOrange,
      backgroundColor: colors.brandLight,
    },
    chipText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
    chipTextActive: { color: colors.bookanizerOrange },
    placeholderRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: -spacing.xs,
    },
    placeholderLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
    placeholderChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.bookanizerOrange,
      backgroundColor: colors.brandLight,
    },
    placeholderChipText: {
      fontSize: fontSize.xs,
      color: colors.bookanizerOrange,
      fontWeight: '600',
    },
    listBox: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    listHint: { padding: spacing.md, fontSize: fontSize.sm, color: colors.textTertiary },
    listHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    listCount: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    listAction: { fontSize: fontSize.xs, fontWeight: '700', color: colors.bookanizerOrange },
    checkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    checkText: { flex: 1 },
    checkPrimary: { fontSize: fontSize.sm, color: colors.textPrimary },
    checkSecondary: { fontSize: fontSize.xs, color: colors.textSecondary },
    selectedChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    selectedChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.bookanizerOrange,
      backgroundColor: colors.brandLight,
    },
    selectedChipText: { fontSize: fontSize.xs, color: colors.bookanizerOrange, fontWeight: '600' },
    submitBtn: {
      marginTop: spacing.md,
      backgroundColor: colors.bookanizerOrange,
      paddingVertical: spacing.lg,
      borderRadius: radius.md,
      alignItems: 'center',
    },
    submitBtnDisabled: { opacity: 0.7 },
    submitBtnText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  });
