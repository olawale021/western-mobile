import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { adminApi } from '../../services/api';
import { CustomerContextData, CustomerProfile } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
  // Either user_id or email — the server endpoint accepts both.
  identifier: string | null;
  // When set, booking rows pass this path to the booking detail so its back
  // button can return here instead of popping within the bookings stack
  // (which would land on the bookings list, not where the user came from).
  returnTo?: string;
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);
}

const bookingStatusColors = (
  colors: AppColors
): Record<string, { bg: string; text: string }> => ({
  completed: { bg: colors.successBg, text: colors.success },
  confirmed: { bg: colors.infoBg, text: colors.info },
  pending: { bg: colors.warningBg, text: colors.warning },
  cancelled: { bg: colors.dangerBg, text: colors.danger },
  expired: { bg: colors.divider, text: colors.textSecondary },
});

export default function CustomerContextSheet({ visible, onClose, identifier, returnTo }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [data, setData] = useState<CustomerContextData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeProfileIdx, setActiveProfileIdx] = useState(0);
  const [expanded, setExpanded] = useState<'bookings' | 'tickets' | 'chats' | null>('bookings');

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Swipe down on the grabber/header row to dismiss (visual handle had no gesture wired).
  const handlePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 48 || gesture.vy > 0.75) {
          onCloseRef.current();
        }
      },
    })
  ).current;

  const fetchContext = useCallback(async () => {
    if (!identifier) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getCustomerContext(identifier);
      if (res.success && res.data) {
        setData(res.data);
        setActiveProfileIdx(0);
      } else {
        setError(res.message || 'Failed to load customer');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    if (visible && identifier) {
      fetchContext();
    } else if (!visible) {
      // Reset accordion when sheet closes so it opens fresh next time
      setExpanded('bookings');
    }
  }, [visible, identifier, fetchContext]);

  const profile: CustomerProfile | undefined = data?.profiles?.[activeProfileIdx] || data?.profile;
  const hasDualAccount = (data?.profiles?.length || 0) > 1;
  const activeWallet =
    profile?.user_type === 'vendor' ? data?.wallet?.vendor : data?.wallet?.client;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFillObject}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close customer profile"
        />
        <View style={styles.sheet}>
          {/* Grabber + close — View (not Pressable) so taps reach the close button */}
          <View style={styles.handleRow}>
            <View style={styles.handleSwipeZone} {...handlePanResponder.panHandlers}>
              <View style={styles.handle} />
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading && !data ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.bookanizerOrange} />
              <Text style={styles.loadingText}>Loading customer…</Text>
            </View>
          ) : error || !data || !profile ? (
            <View style={styles.center}>
              <Ionicons name="alert-circle-outline" size={40} color={colors.textTertiary} />
              <Text style={styles.errorText}>{error || 'Customer not found'}</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Dual-account tabs */}
              {hasDualAccount && (
                <View style={styles.tabs}>
                  {data!.profiles.map((p, idx) => (
                    <TouchableOpacity
                      key={p.user_type}
                      onPress={() => setActiveProfileIdx(idx)}
                      style={[styles.tab, activeProfileIdx === idx && styles.tabActive]}
                    >
                      <Text style={[styles.tabText, activeProfileIdx === idx && styles.tabTextActive]}>
                        {p.user_type === 'client' ? 'Client' : 'Beautician'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Profile header */}
              <View style={styles.profileRow}>
                <View style={styles.avatar}>
                  {profile.profile_picture ? (
                    <Image source={{ uri: profile.profile_picture }} style={styles.avatarImg} />
                  ) : (
                    <Text style={styles.avatarFallback}>
                      {(profile.full_name || 'U')[0].toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {profile.full_name || profile.business_name || 'Unknown'}
                  </Text>
                  <Text style={styles.profileEmail} numberOfLines={1}>
                    {profile.email}
                  </Text>
                </View>
              </View>

              {hasDualAccount && (
                <View style={styles.dualBadgeWrap}>
                  <Text style={styles.dualBadge}>Dual Account: Client + Beautician</Text>
                </View>
              )}

              {/* Profile grid */}
              <View style={styles.grid}>
                <GridItem label="Type" value={profile.user_type === 'vendor' ? 'Beautician' : 'Client'} />
                <GridItem label="Joined" value={formatDate(profile.created_at)} />
                {profile.phone_number ? (
                  <GridItem label="Phone" value={profile.phone_number} />
                ) : null}
                {profile.user_type === 'vendor' && profile.status ? (
                  <GridItem label="Status" value={profile.status} capitalize />
                ) : null}
                {profile.user_type === 'vendor' && profile.business_name ? (
                  <GridItem label="Business" value={profile.business_name} fullWidth />
                ) : null}
                {profile.user_type === 'vendor' && profile.current_plan ? (
                  <GridItem label="Plan" value={profile.current_plan} capitalize />
                ) : null}
              </View>

              {/* Stats row */}
              <View style={styles.statsRow}>
                <StatCell label="Bookings" value={String(data.bookingStats.total)} />
                <StatCell label="Spent" value={formatCurrency(data.totalSpent)} />
                <StatCell label="Wallet" value={formatCurrency(activeWallet?.balance || 0)} />
              </View>

              {/* Bookings accordion */}
              <AccordionSection
                title="Recent Bookings"
                count={data.bookings.length}
                expanded={expanded === 'bookings'}
                onToggle={() => setExpanded(expanded === 'bookings' ? null : 'bookings')}
              >
                {data.bookings.length === 0 ? (
                  <Text style={styles.emptyText}>No bookings</Text>
                ) : (
                  data.bookings.slice(0, 10).map((b) => {
                    const statusColor =
                      bookingStatusColors(colors)[b.status] || bookingStatusColors(colors).pending;
                    return (
                      <TouchableOpacity
                        key={b.booking_id}
                        style={styles.listRow}
                        activeOpacity={0.6}
                        onPress={() => {
                          onClose();
                          router.push({
                            pathname: '/(bookanizer)/bookings/[id]',
                            params: {
                              id: b.booking_id,
                              ...(returnTo ? { returnTo } : {}),
                            },
                          });
                        }}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.listTitle} numberOfLines={1}>
                            {b.service_name}
                          </Text>
                          <Text style={styles.listSub} numberOfLines={1}>
                            {profile.user_type === 'client' ? b.vendor_name : b.client_name} ·{' '}
                            {b.appointment_date}
                          </Text>
                        </View>
                        <View style={styles.listRight}>
                          <Text style={styles.listTitle}>
                            {formatCurrency(parseFloat(b.total_amount))}
                          </Text>
                          <View style={[styles.tinyBadge, { backgroundColor: statusColor.bg }]}>
                            <Text style={[styles.tinyBadgeText, { color: statusColor.text }]}>
                              {b.status}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </AccordionSection>

              {/* Tickets accordion */}
              <AccordionSection
                title="Past Tickets"
                count={data.tickets.length}
                expanded={expanded === 'tickets'}
                onToggle={() => setExpanded(expanded === 'tickets' ? null : 'tickets')}
              >
                {data.tickets.length === 0 ? (
                  <Text style={styles.emptyText}>No tickets</Text>
                ) : (
                  data.tickets.map((t) => (
                    <View key={t.ticket_id} style={styles.listRow}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.listTitle} numberOfLines={1}>
                          {t.subject}
                        </Text>
                        <View style={styles.metaRow}>
                          <View style={[styles.tinyBadge, ticketBadgeStyle(t.status, colors)]}>
                            <Text style={[styles.tinyBadgeText, ticketBadgeTextStyle(t.status, colors)]}>
                              {t.status}
                            </Text>
                          </View>
                          <Text style={styles.listSub}>{formatDate(t.created_at)}</Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </AccordionSection>

              {/* Past chats accordion */}
              <AccordionSection
                title="Past Chats"
                count={data.chatSessions.length}
                expanded={expanded === 'chats'}
                onToggle={() => setExpanded(expanded === 'chats' ? null : 'chats')}
              >
                {data.chatSessions.length === 0 ? (
                  <Text style={styles.emptyText}>No chat history</Text>
                ) : (
                  data.chatSessions.map((c) => (
                    <View key={c.id} style={styles.listRow}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.listTitle} numberOfLines={1}>
                          {c.subject || 'Live Chat'}
                        </Text>
                        <View style={styles.metaRow}>
                          <View style={[styles.tinyBadge, chatBadgeStyle(c.status, colors)]}>
                            <Text style={[styles.tinyBadgeText, chatBadgeTextStyle(c.status, colors)]}>
                              {c.status}
                            </Text>
                          </View>
                          <Text style={styles.listSub}>{formatDate(c.created_at)}</Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </AccordionSection>

              {/* Wallet pending */}
              {activeWallet && activeWallet.pending_balance > 0 && (
                <View style={styles.pendingNote}>
                  <Text style={styles.pendingNoteText}>
                    Pending:{' '}
                    <Text style={styles.pendingNoteValue}>
                      {formatCurrency(activeWallet.pending_balance)}
                    </Text>
                  </Text>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function GridItem({
  label,
  value,
  capitalize,
  fullWidth,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
  fullWidth?: boolean;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.gridItem, fullWidth && styles.gridItemFull]}>
      <Text style={styles.gridLabel}>{label}</Text>
      <Text style={[styles.gridValue, capitalize && { textTransform: 'capitalize' }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.statCell}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function AccordionSection({
  title,
  count,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.accordion}>
      <TouchableOpacity onPress={onToggle} style={styles.accordionHeader} activeOpacity={0.7}>
        <Text style={styles.accordionTitle}>{title}</Text>
        <View style={styles.accordionRight}>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{count}</Text>
          </View>
          <Ionicons
            name="chevron-down"
            size={16}
            color={colors.textTertiary}
            style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}
          />
        </View>
      </TouchableOpacity>
      {expanded ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

function ticketBadgeStyle(status: string, colors: AppColors) {
  if (status === 'open') return { backgroundColor: colors.infoBg };
  if (status === 'in-progress') return { backgroundColor: colors.warningBg };
  return { backgroundColor: colors.divider };
}
function ticketBadgeTextStyle(status: string, colors: AppColors) {
  if (status === 'open') return { color: colors.info };
  if (status === 'in-progress') return { color: colors.warning };
  return { color: colors.textSecondary };
}
function chatBadgeStyle(status: string, colors: AppColors) {
  if (status === 'resolved') return { backgroundColor: colors.divider };
  if (status === 'admin_handling') return { backgroundColor: colors.successBg };
  return { backgroundColor: colors.warningBg };
}
function chatBadgeTextStyle(status: string, colors: AppColors) {
  if (status === 'resolved') return { color: colors.textSecondary };
  if (status === 'admin_handling') return { color: colors.success };
  return { color: colors.warning };
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '85%',
    minHeight: '50%',
    zIndex: 1,
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    position: 'relative',
    minHeight: 36,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  handleSwipeZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  closeBtn: {
    position: 'absolute',
    right: spacing.md,
    top: spacing.sm,
    padding: 4,
    zIndex: 2,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  center: {
    flex: 1,
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.textTertiary,
  },
  errorText: {
    marginTop: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.bookanizerOrange,
    backgroundColor: '#FFF4ED',
  },
  tabText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.bookanizerOrange,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarFallback: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  profileName: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  profileEmail: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  dualBadgeWrap: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
  dualBadge: {
    alignSelf: 'flex-start',
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: '#9A3412',
    backgroundColor: '#FED7AA',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  gridItem: {
    width: '48%',
  },
  gridItemFull: { width: '100%' },
  gridLabel: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    marginBottom: 2,
  },
  gridValue: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  statValue: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    marginTop: 2,
  },
  accordion: {
    borderTopWidth: 1,
    borderColor: colors.divider,
    marginTop: spacing.md,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  accordionTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  accordionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countPill: {
    backgroundColor: colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  countPillText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  accordionBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  listTitle: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  listSub: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    marginTop: 2,
  },
  listRight: {
    alignItems: 'flex-end',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  tinyBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  tinyBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  emptyText: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    paddingVertical: spacing.sm,
  },
  pendingNote: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  pendingNoteText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  pendingNoteValue: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
