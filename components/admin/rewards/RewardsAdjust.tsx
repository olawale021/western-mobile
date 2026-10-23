import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { adminApi, RewardsUserType } from '../../../services/api';
import type { NotificationUserOption } from '../../../types/global';
import { Btn, Card, Chips, SearchBar } from '../marketplace/MarketplaceShell';
import { errMsg, fmtBP, ListSkeleton, Notice, SectionTitle, UUID_RE } from './RewardsShared';
import type { HistoryUserFilter } from './RewardsHistory';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

const USER_TYPES = [
  { key: 'client', label: 'Client' },
  { key: 'vendor', label: 'Beautician' },
];
const DIRECTIONS = [
  { key: 'add', label: 'Add points' },
  { key: 'remove', label: 'Remove points' },
];

interface Picked {
  user_id: string;
  name: string;
  email?: string;
}

export const RewardsAdjust: React.FC<{ onViewHistory: (f: HistoryUserFilter) => void }> = ({ onViewHistory }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [userType, setUserType] = useState<RewardsUserType>('client');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NotificationUserOption[] | null>([]);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);

  // Live search (reuses the admin notifications user search: name/email, 5 per type).
  useEffect(() => {
    const q = query.trim();
    if (picked || q.length < 2 || UUID_RE.test(q)) {
      setResults([]);
      return;
    }
    setResults(null);
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await adminApi.searchNotificationUsers(q, userType);
        if (!cancelled) setResults((r.data || []).filter((u) => u.user_type === userType));
      } catch {
        if (!cancelled) setResults([]);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, userType, picked]);

  const switchType = (k: string) => {
    setUserType(k as RewardsUserType);
    setPicked(null);
    setResults([]);
  };

  const points = Number(amount) || 0;
  const signed = direction === 'add' ? points : -points;
  const kind = userType === 'vendor' ? 'beautician' : 'client';

  const submit = () => {
    if (!picked) return Alert.alert('Choose a user', `Search for a ${kind} or paste their ID.`);
    if (!Number.isInteger(points) || points <= 0) return Alert.alert('Amount', 'Enter a whole number of points greater than 0.');
    if (reason.trim().length < 3) return Alert.alert('Reason', 'Add a reason (it is shown to the user and kept in the audit log).');
    Alert.alert(
      direction === 'add' ? 'Add points' : 'Remove points',
      `${direction === 'add' ? 'Add' : 'Remove'} ${fmtBP(points)} ${direction === 'add' ? 'to' : 'from'} ${picked.name}?\n\nReason: ${reason.trim()}\n\nThey will be notified.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: direction === 'add' ? 'Add' : 'Remove',
          style: direction === 'add' ? 'default' : 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              const r = await adminApi.adjustRewardsPoints({ user_type: userType, user_id: picked.user_id, points: signed, reason: reason.trim() });
              if (r.success && r.data) {
                const msg = `${direction === 'add' ? 'Added' : 'Removed'} ${fmtBP(points)}. ${picked.name} now has ${fmtBP(r.data.balance_after)}.`;
                setLastResult(msg);
                setAmount('');
                setReason('');
                Alert.alert('Points updated', msg);
              } else {
                Alert.alert('Could not adjust', r.message || 'Could not adjust points');
              }
            } catch (err) {
              Alert.alert('Could not adjust', errMsg(err, 'Could not adjust points'));
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const q = query.trim();

  return (
    <View style={{ gap: spacing.md }}>
      <Notice text="Adjustments are applied immediately, notify the user, and are written to the audit log." />

      <SectionTitle title="Who" />
      <Chips options={USER_TYPES} value={userType} onChange={switchType} />
      {picked ? (
        <Card>
          <View style={styles.pickedRow}>
            <Ionicons name={userType === 'vendor' ? 'storefront-outline' : 'person-outline'} size={20} color={colors.bookanizerOrange} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{picked.name}</Text>
              {!!picked.email && <Text style={styles.meta} numberOfLines={1}>{picked.email}</Text>}
              <Text style={styles.meta} numberOfLines={1} selectable>{picked.user_id}</Text>
            </View>
            <TouchableOpacity onPress={() => { setPicked(null); setLastResult(null); }} hitSlop={8}>
              <Text style={styles.link}>Change</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => onViewHistory({ user_type: userType, user_id: picked.user_id, name: picked.name })}>
            <Text style={styles.link}>View points history →</Text>
          </TouchableOpacity>
        </Card>
      ) : (
        <>
          <SearchBar value={query} onChange={setQuery} placeholder={`Search ${kind} by name or email, or paste ID`} />
          {UUID_RE.test(q) ? (
            <Card onPress={() => setPicked({ user_id: q.toLowerCase(), name: `${userType === 'vendor' ? 'Beautician' : 'Client'} ${q.slice(0, 8)}…` })}>
              <Text style={styles.name}>Use this ID</Text>
              <Text style={styles.meta}>{q}</Text>
            </Card>
          ) : results === null ? (
            <ListSkeleton rows={3} height={56} />
          ) : results.length > 0 ? (
            results.map((u) => (
              <Card key={u.user_id} onPress={() => { setPicked({ user_id: u.user_id, name: u.name, email: u.email }); setLastResult(null); }}>
                <Text style={styles.name} numberOfLines={1}>{u.name}</Text>
                <Text style={styles.meta} numberOfLines={1}>{u.email}</Text>
              </Card>
            ))
          ) : q.length >= 2 ? (
            <Text style={styles.empty}>No {kind}s match “{q}”.</Text>
          ) : null}
        </>
      )}

      <SectionTitle title="How many points" />
      <Chips options={DIRECTIONS} value={direction} onChange={(k) => setDirection(k as 'add' | 'remove')} />
      <View style={styles.amountRow}>
        <Text style={[styles.sign, { color: direction === 'add' ? colors.success : colors.danger }]}>{direction === 'add' ? '+' : '−'}</Text>
        <TextInput
          style={styles.amountInput}
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={colors.textTertiary}
        />
        <Text style={styles.unit}>BP</Text>
      </View>
      {points > 0 && <Text style={styles.meta}>≈ ₦{points.toLocaleString('en-NG')}</Text>}

      <SectionTitle title="Reason" hint="Shown to the user in their notification and stored in the audit log." />
      <TextInput
        style={styles.reason}
        value={reason}
        onChangeText={setReason}
        placeholder="e.g. Goodwill credit for delayed booking"
        placeholderTextColor={colors.textTertiary}
        multiline
        maxLength={300}
      />

      {!!lastResult && <Notice text={lastResult} icon="checkmark-circle-outline" />}

      <Btn
        title={direction === 'add' ? 'Add points' : 'Remove points'}
        tone={direction === 'add' ? 'primary' : 'danger'}
        onPress={submit}
        loading={busy}
        disabled={!picked || points <= 0 || reason.trim().length < 3}
      />
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    pickedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
    meta: { fontSize: fontSize.xs, color: colors.textSecondary },
    link: { fontSize: fontSize.sm, color: colors.bookanizerOrange, fontWeight: '700' },
    empty: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
    amountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
    },
    sign: { fontSize: fontSize.xxl, fontWeight: '800' },
    amountInput: { flex: 1, fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary, paddingVertical: 10 },
    unit: { fontSize: fontSize.md, fontWeight: '700', color: colors.textSecondary },
    reason: {
      minHeight: 80,
      textAlignVertical: 'top',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontSize: fontSize.sm,
      backgroundColor: colors.surface,
    },
  });
