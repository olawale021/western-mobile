import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminTransaction } from '../../types/global';
import { StatusBadge } from './StatusBadge';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface TransactionDetailModalProps {
  visible: boolean;
  transaction: AdminTransaction | null;
  onClose: () => void;
}

const labelType = (t: string) => {
  if (!t) return '—';
  return t
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

const fmtAmount = (n?: number | null) =>
  n === undefined || n === null ? '—' : `₦${Number(n).toLocaleString()}`;

const fmtDate = (s?: string) => {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  visible,
  transaction,
  onClose,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="overFullScreen"
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Drag handle */}
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Transaction Details</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {transaction && (
            <ScrollView
              contentContainerStyle={styles.body}
              showsVerticalScrollIndicator={false}
            >
              {/* Hero card */}
              <View style={styles.hero}>
                <Text style={styles.amount}>{fmtAmount(transaction.amount)}</Text>
                <Text style={styles.type}>{labelType(transaction.type)}</Text>
                <View style={styles.heroBadges}>
                  <StatusBadge status={transaction.status || 'pending'} size="md" />
                </View>
              </View>

              <Section title="Transaction">
                <Row label="ID" value={transaction.id} mono />
                <Row label="Type" value={labelType(transaction.type)} />
                <Row label="Status" value={transaction.status || 'Pending'} />
                {transaction.date ? <Row label="Date" value={transaction.date} /> : null}
              </Section>

              <Section title="User">
                <Row label="Name" value={transaction.user?.name || '—'} />
                <Row label="Type" value={transaction.user?.type || '—'} />
              </Section>

              {(transaction.description || transaction.explanation) && (
                <Section title="Description">
                  {transaction.description ? (
                    <Text style={styles.paragraph}>{transaction.description}</Text>
                  ) : null}
                  {transaction.explanation ? (
                    <Text style={styles.subParagraph}>{transaction.explanation}</Text>
                  ) : null}
                </Section>
              )}

              {(transaction.balanceBefore !== undefined ||
                transaction.balanceAfter !== undefined) &&
                (transaction.balanceBefore !== null || transaction.balanceAfter !== null) && (
                  <Section title="Balance">
                    {transaction.balanceBefore !== undefined &&
                    transaction.balanceBefore !== null ? (
                      <Row label="Before" value={fmtAmount(transaction.balanceBefore)} />
                    ) : null}
                    {transaction.balanceAfter !== undefined &&
                    transaction.balanceAfter !== null ? (
                      <Row label="After" value={fmtAmount(transaction.balanceAfter)} />
                    ) : null}
                  </Section>
                )}

              {transaction.booking && (
                <Section title="Related Booking">
                  {transaction.booking.service_name ? (
                    <Row label="Service" value={transaction.booking.service_name} />
                  ) : null}
                  {transaction.booking.vendor_name ? (
                    <Row label="Vendor" value={transaction.booking.vendor_name} />
                  ) : null}
                  {transaction.booking.client_name ? (
                    <Row label="Client" value={transaction.booking.client_name} />
                  ) : null}
                  {transaction.booking.appointment_date ? (
                    <Row label="Date" value={fmtDate(transaction.booking.appointment_date)} />
                  ) : null}
                  {transaction.booking.start_time || transaction.booking.end_time ? (
                    <Row
                      label="Time"
                      value={`${transaction.booking.start_time || 'N/A'} - ${
                        transaction.booking.end_time || 'N/A'
                      }`}
                    />
                  ) : null}
                  {transaction.booking.status ? (
                    <Row label="Status" value={labelType(transaction.booking.status)} />
                  ) : null}
                  {transaction.booking.booking_id ? (
                    <Row label="Booking ID" value={transaction.booking.booking_id} mono />
                  ) : null}

                  {transaction.servicePrice &&
                  transaction.serviceFee &&
                  transaction.vatFee ? (
                    <View style={styles.breakdown}>
                      <Text style={styles.breakdownTitle}>Booking Payment Breakdown</Text>
                      <Row
                        label="Service Price"
                        value={fmtAmount(transaction.servicePrice)}
                      />
                      <Row
                        label="Service Fee (3%, flat ₦5,000 from ₦100k)"
                        value={fmtAmount(transaction.serviceFee)}
                      />
                      <Row label="VAT (7.5%)" value={fmtAmount(transaction.vatFee)} />
                      {transaction.booking.promo_code &&
                      Number(transaction.booking.discount_amount) > 0 ? (
                        <>
                          <Row
                            label="Subtotal"
                            value={fmtAmount(
                              (transaction.servicePrice || 0) +
                                (transaction.serviceFee || 0) +
                                (transaction.vatFee || 0)
                            )}
                          />
                          <Row
                            label={`Promo (${transaction.booking.promo_code})`}
                            value={`-${fmtAmount(transaction.booking.discount_amount)}`}
                            valueStyle={styles.discountValue}
                          />
                        </>
                      ) : null}
                      <Row
                        label="Total Paid by Client"
                        value={fmtAmount(
                          transaction.booking.paid_amount ?? transaction.amount
                        )}
                        valueStyle={styles.totalValue}
                      />
                    </View>
                  ) : null}
                </Section>
              )}

              {transaction.referenceType && (
                <Section title="Reference">
                  <Row label="Type" value={labelType(transaction.referenceType)} />
                  {transaction.referenceId ? (
                    <Row label="ID" value={transaction.referenceId} mono />
                  ) : null}
                </Section>
              )}

              {transaction.metadata &&
                Object.keys(transaction.metadata).length > 0 && (
                  <Section title="Additional Information">
                    <Text style={styles.metaText}>
                      {JSON.stringify(transaction.metadata, null, 2)}
                    </Text>
                  </Section>
                )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
};

const Row: React.FC<{
  label: string;
  value: string;
  mono?: boolean;
  valueStyle?: any;
}> = ({ label, value, mono, valueStyle }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text
        style={[styles.kvValue, mono && styles.kvValueMono, valueStyle]}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  headerTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    alignItems: 'flex-start',
    gap: 4,
  },
  amount: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  type: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  heroBadges: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  sectionBody: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  kv: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kvLabel: { width: 90, fontSize: fontSize.sm, color: colors.textSecondary },
  kvValue: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  kvValueMono: {
    fontSize: 12,
    color: colors.bookanizerOrange,
    fontWeight: '700',
  },
  paragraph: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 22 },
  subParagraph: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 22,
    marginTop: 4,
  },
  breakdown: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  breakdownTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  discountValue: { color: colors.success },
  totalValue: { color: colors.bookanizerOrange, fontWeight: '700' },
  metaText: {
    fontSize: 12,
    color: colors.textPrimary,
    fontFamily: 'Courier',
    lineHeight: 18,
  },
});
