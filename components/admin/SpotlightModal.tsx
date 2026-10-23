import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adminApi } from '../../services/api';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

/**
 * Spotlight a beautician: they lead the client home carousel (Bookanizer app
 * Home + web client dashboard) until the end date. Higher priority shows first.
 * Server: POST /admin/vendors/:id/spotlight (max 90 days).
 */

const QUICK_DAYS = [7, 14, 30] as const;
const DEFAULT_DAYS = 14;

const endOfDayIn = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  return d;
};

const formatDate = (d: Date) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

interface SpotlightModalProps {
  visible: boolean;
  vendorId: string;
  vendorName: string;
  /** Current spotlight, when editing an existing one. */
  current?: { until: string | null; priority: number | null } | null;
  onClose: () => void;
  onSaved: (result: { spotlight_until: string; spotlight_priority: number }) => void;
}

export const SpotlightModal: React.FC<SpotlightModalProps> = ({ visible, vendorId, vendorName, current, onClose, onSaved }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [days, setDays] = useState<number>(DEFAULT_DAYS);
  const [priority, setPriority] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Reset each time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setDays(DEFAULT_DAYS);
    setPriority(Math.min(Math.max(current?.priority || 1, 1), 100));
  }, [visible, current?.priority]);

  const until = endOfDayIn(days);

  const handleClose = () => {
    if (!submitting) onClose();
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      const res = await adminApi.spotlightVendor(vendorId, until.toISOString(), priority);
      if (res.success && res.data) {
        onSaved({ spotlight_until: res.data.spotlight_until, spotlight_priority: res.data.spotlight_priority });
        onClose();
      } else {
        Alert.alert('Not spotlighted', res.message || 'Could not spotlight this beautician');
      }
    } catch (err: any) {
      Alert.alert('Not spotlighted', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <Pressable style={[styles.overlay, { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom + 12, spacing.lg) }]} onPress={handleClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>{current?.until ? 'Edit Spotlight' : 'Spotlight'}</Text>
            <TouchableOpacity onPress={handleClose} hitSlop={8} disabled={submitting}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.noticeRow}>
              <Ionicons name="sparkles-outline" size={16} color={colors.bookanizerOrange} />
              <Text style={styles.noticeText}>
                {vendorName} will lead the home carousel in the Bookanizer app and on the web until the end date. They get a notification.
              </Text>
            </View>

            <Text style={styles.label}>Run for</Text>
            <View style={styles.chipRow}>
              {QUICK_DAYS.map((d) => {
                const active = days === d;
                return (
                  <TouchableOpacity
                    key={d}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDays(d)}
                    disabled={submitting}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{d} days</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.hint}>Ends {formatDate(until)}</Text>

            <Text style={styles.label}>Priority</Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setPriority((p) => Math.max(1, p - 1))}
                disabled={submitting || priority <= 1}
                accessibilityLabel="Lower priority"
              >
                <Ionicons name="remove" size={20} color={priority <= 1 ? colors.textTertiary : colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.stepValue}>{priority}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setPriority((p) => Math.min(100, p + 1))}
                disabled={submitting || priority >= 100}
                accessibilityLabel="Raise priority"
              >
                <Ionicons name="add" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>Higher priority shows first in the carousel.</Text>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSave}
              disabled={submitting}
            >
              {submitting ? <ActivityIndicator color={colors.textInverse} /> : <Text style={styles.submitBtnText}>{current?.until ? 'Save Spotlight' : 'Spotlight Beautician'}</Text>}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: spacing.lg },
    sheet: {
      width: '100%',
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
    body: { padding: spacing.lg, gap: spacing.sm },
    noticeRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      backgroundColor: colors.background,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    noticeText: { flex: 1, fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 16 },
    label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary, marginTop: spacing.sm },
    chipRow: { flexDirection: 'row', gap: spacing.sm },
    chip: {
      flex: 1,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
    },
    chipActive: { borderColor: colors.bookanizerOrange, backgroundColor: colors.bookanizerOrange },
    chipText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    chipTextActive: { color: colors.textInverse },
    hint: { fontSize: fontSize.xs, color: colors.textSecondary },
    stepperRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    stepBtn: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepValue: { fontSize: fontSize.xl, fontWeight: '700', color: colors.textPrimary, minWidth: 32, textAlign: 'center' },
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
