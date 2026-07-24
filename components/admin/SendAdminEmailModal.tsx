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
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type EmailTarget = 'all' | 'clients' | 'vendors';

const TARGETS: { label: string; value: EmailTarget }[] = [
  { label: 'All users', value: 'all' },
  { label: 'Clients', value: 'clients' },
  { label: 'Beauticians', value: 'vendors' },
];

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

  const reset = () => {
    setSubject('');
    setBody('');
    setTarget('all');
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const handleSend = async () => {
    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    if (!trimmedSubject || !trimmedBody) {
      Alert.alert('Missing fields', 'Subject and message are required.');
      return;
    }

    setSubmitting(true);
    try {
      const body_html = `<div style="font-family:sans-serif;line-height:1.5;">${trimmedBody
        .split('\n')
        .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
        .join('')}</div>`;

      const res = await adminApi.sendAdminEmail({
        subject: trimmedSubject,
        body_html,
        target,
      });

      if (res.success) {
        reset();
        onSent();
        onClose();
        Alert.alert('Sent', 'Email broadcast queued successfully.');
      } else {
        Alert.alert('Failed', res.message || res.error || 'Could not send email.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.error || err?.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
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

          <Text style={styles.fieldLabel}>Subject</Text>
          <TextInput
            style={styles.input}
            value={subject}
            onChangeText={setSubject}
            placeholder="Email subject"
            placeholderTextColor={colors.textTertiary}
          />

          <Text style={styles.fieldLabel}>Message</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={body}
            onChangeText={setBody}
            placeholder="Write your message..."
            placeholderTextColor={colors.textTertiary}
            multiline
            textAlignVertical="top"
          />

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
