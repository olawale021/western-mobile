import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SkeletonBlock } from '../../shared/Skeleton';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

/** Admin-facing labels for loyalty_transactions.transaction_type. */
export const TYPE_LABEL: Record<string, string> = {
  signup_bonus: 'Welcome bonus',
  referral_bonus: 'Referral bonus',
  referee_bonus: 'Referral bonus',
  milestone_bonus: 'Milestone bonus',
  booking_earn: 'Earned on booking',
  bp_spend: 'Used at checkout',
  bp_refund: 'Returned',
  withdrawal: 'Withdrawn to wallet',
  redemption: 'Withdrawn to wallet',
  subscription_payment: 'Paid for plan',
  admin_adjustment: 'Admin adjustment',
  promo_discount: 'Promo savings',
};

export const typeLabel = (t?: string | null) =>
  (t && TYPE_LABEL[t]) || (t ? t.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—');

/** Filter chips for the history list (types sharing a label are disambiguated). */
export const TYPE_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All types' },
  { key: 'booking_earn', label: 'Earned on booking' },
  { key: 'milestone_bonus', label: 'Milestone bonus' },
  { key: 'signup_bonus', label: 'Welcome bonus' },
  { key: 'referral_bonus', label: 'Referral bonus (referrer)' },
  { key: 'referee_bonus', label: 'Referral bonus (referee)' },
  { key: 'bp_spend', label: 'Used at checkout' },
  { key: 'bp_refund', label: 'Returned' },
  { key: 'withdrawal', label: 'Withdrawn to wallet' },
  { key: 'redemption', label: 'Withdrawn (redemption)' },
  { key: 'subscription_payment', label: 'Paid for plan' },
  { key: 'admin_adjustment', label: 'Admin adjustment' },
  { key: 'promo_discount', label: 'Promo savings' },
];

/** 1 BP = ₦1 */
export const fmtBP = (n: number | string | null | undefined) =>
  `${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })} BP`;

export const fmtSignedBP = (n: number | string | null | undefined) => {
  const v = Number(n || 0);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtBP(Math.abs(v))}`;
};

export const fmtDay = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pull a readable message out of an axios error (400s carry { message, errors[] }). */
export const errMsg = (err: any, fallback: string) => {
  const d = err?.response?.data;
  if (Array.isArray(d?.errors) && d.errors.length) return d.errors.join('\n');
  return d?.message || err?.message || fallback;
};

export const SectionTitle: React.FC<{ title: string; hint?: string }> = ({ title, hint }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!hint && <Text style={styles.sectionHint}>{hint}</Text>}
    </View>
  );
};

export const Notice: React.FC<{ text: string; tone?: 'info' | 'warning' | 'danger'; icon?: React.ComponentProps<typeof Ionicons>['name'] }> = ({
  text,
  tone = 'info',
  icon = 'information-circle-outline',
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [bg, fg] =
    tone === 'warning' ? [colors.warningBg, colors.warning] : tone === 'danger' ? [colors.dangerBg, colors.danger] : [colors.infoBg, colors.info];
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={16} color={fg} />
      <Text style={[styles.noticeText, { color: tone === 'danger' ? fg : colors.textPrimary }]}>{text}</Text>
    </View>
  );
};

/** Card-shaped skeleton rows for lists (history, search results). */
export const ListSkeleton: React.FC<{ rows?: number; height?: number }> = ({ rows = 5, height = 76 }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: spacing.md }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[styles.skelCard, { minHeight: height }]}>
          <View style={styles.skelRow}>
            <SkeletonBlock width="55%" height={14} />
            <SkeletonBlock width={64} height={14} />
          </View>
          <SkeletonBlock width="40%" height={11} />
          <SkeletonBlock width="75%" height={11} />
        </View>
      ))}
    </View>
  );
};

/** Shaped like the settings form: section headings + field rows. */
export const SettingsSkeleton: React.FC = () => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: spacing.md }}>
      {[3, 4, 4, 4].map((fields, i) => (
        <View key={i} style={styles.skelCard}>
          <SkeletonBlock width="40%" height={16} />
          {Array.from({ length: fields }).map((__, j) => (
            <View key={j} style={styles.skelRow}>
              <SkeletonBlock width="50%" height={13} />
              <SkeletonBlock width={j % 2 ? 48 : 88} height={j % 2 ? 26 : 36} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};

/** Shaped like the overview: 3 stat cards + a breakdown card. */
export const OverviewSkeleton: React.FC = () => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: spacing.md }}>
      <SkeletonBlock height={92} borderRadius={radius.lg} />
      <View style={styles.skelRow}>
        <SkeletonBlock width="48%" height={78} borderRadius={radius.lg} />
        <SkeletonBlock width="48%" height={78} borderRadius={radius.lg} />
      </View>
      <View style={styles.skelCard}>
        <SkeletonBlock width="45%" height={16} />
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={styles.skelRow}>
            <SkeletonBlock width="45%" height={13} />
            <SkeletonBlock width={70} height={13} />
          </View>
        ))}
      </View>
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    sectionHead: { gap: 2, marginTop: spacing.sm },
    sectionTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
    sectionHint: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 16 },
    notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', borderRadius: radius.md, padding: spacing.md },
    noticeText: { flex: 1, fontSize: fontSize.sm, lineHeight: 18 },
    skelCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: 10,
    },
    skelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  });
