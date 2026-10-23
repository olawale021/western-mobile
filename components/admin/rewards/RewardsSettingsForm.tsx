import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { adminApi, RewardsSettings } from '../../../services/api';
import { Btn, Card } from '../marketplace/MarketplaceShell';
import { errMsg, fmtBP, fmtDay, Notice, SectionTitle, SettingsSkeleton } from './RewardsShared';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type ToggleKey = 'enabled' | 'client_spend_bookings' | 'client_spend_shop' | 'vendor_withdraw' | 'vendor_subscription';
type BonusKey = 'client_signup_bonus' | 'vendor_signup_bonus' | 'referrer_bonus' | 'referee_bonus';

interface FormState {
  enabled: boolean;
  client_earn_percent: string;
  milestones: { bookings: string; points: string }[];
  repeat_on: boolean;
  repeat_every: string;
  repeat_step: string;
  count_from: string | null; // ISO
  client_spend_bookings: boolean;
  client_spend_shop: boolean;
  vendor_withdraw: boolean;
  vendor_subscription: boolean;
  client_signup_bonus: string;
  vendor_signup_bonus: string;
  referrer_bonus: string;
  referee_bonus: string;
}

const toForm = (s: RewardsSettings): FormState => ({
  enabled: s.enabled,
  client_earn_percent: String(s.client_earn_percent ?? ''),
  milestones: (s.milestones || []).map((m) => ({ bookings: String(m.bookings), points: String(m.points) })),
  repeat_on: !!s.milestone_repeat,
  repeat_every: s.milestone_repeat ? String(s.milestone_repeat.every) : '100',
  repeat_step: s.milestone_repeat ? String(s.milestone_repeat.points_step) : '0',
  count_from: s.milestones_count_from,
  client_spend_bookings: s.client_spend_bookings,
  client_spend_shop: s.client_spend_shop,
  vendor_withdraw: s.vendor_withdraw,
  vendor_subscription: s.vendor_subscription,
  client_signup_bonus: String(s.client_signup_bonus ?? 0),
  vendor_signup_bonus: String(s.vendor_signup_bonus ?? 0),
  referrer_bonus: String(s.referrer_bonus ?? 0),
  referee_bonus: String(s.referee_bonus ?? 0),
});

const isWhole = (v: string) => /^\d+$/.test(v.trim());

/** Light client-side checks; the server is the source of truth (400 → errors[]). */
const toPayload = (f: FormState): { payload?: Partial<RewardsSettings>; errors: string[] } => {
  const errors: string[] = [];
  const earn = Number(f.client_earn_percent.trim());
  if (f.client_earn_percent.trim() === '' || !Number.isFinite(earn) || earn < 0 || earn > 100) errors.push('Client earn % must be between 0 and 100.');
  const milestones = f.milestones.map((m) => ({ bookings: m.bookings.trim(), points: m.points.trim() }));
  if (milestones.some((m) => !isWhole(m.bookings) || Number(m.bookings) < 1 || !isWhole(m.points))) {
    errors.push('Each milestone needs whole-number bookings (1 or more) and points.');
  }
  const ms = milestones.map((m) => ({ bookings: Number(m.bookings), points: Number(m.points) })).sort((a, b) => a.bookings - b.bookings);
  if (new Set(ms.map((m) => m.bookings)).size !== ms.length) errors.push('Each milestone booking count must be different.');
  if (f.repeat_on && (!isWhole(f.repeat_every) || Number(f.repeat_every) < 1 || !isWhole(f.repeat_step))) {
    errors.push('Repeat rule needs whole numbers: every (1 or more) and points step.');
  }
  const bonuses: BonusKey[] = ['client_signup_bonus', 'vendor_signup_bonus', 'referrer_bonus', 'referee_bonus'];
  for (const k of bonuses) if (!isWhole(f[k])) errors.push('Bonuses must be whole numbers (0 or more).');
  if (errors.length) return { errors: Array.from(new Set(errors)) };
  return {
    errors,
    payload: {
      enabled: f.enabled,
      client_earn_percent: earn,
      milestones: ms,
      milestone_repeat: f.repeat_on ? { every: Number(f.repeat_every), points_step: Number(f.repeat_step) } : null,
      milestones_count_from: f.count_from,
      client_spend_bookings: f.client_spend_bookings,
      client_spend_shop: f.client_spend_shop,
      vendor_withdraw: f.vendor_withdraw,
      vendor_subscription: f.vendor_subscription,
      client_signup_bonus: Number(f.client_signup_bonus),
      vendor_signup_bonus: Number(f.vendor_signup_bonus),
      referrer_bonus: Number(f.referrer_bonus),
      referee_bonus: Number(f.referee_bonus),
    },
  };
};

export const RewardsSettingsForm: React.FC<{ reloadKey: number; onDone: () => void; canEdit: boolean }> = ({ reloadKey, onDone, canEdit }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [initial, setInitial] = useState<FormState | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await adminApi.getRewardsSettings();
      if (r.success && r.data) {
        const f = toForm(r.data);
        setInitial(f);
        setForm(f);
      } else setError(r.message || 'Could not load rewards settings');
    } catch (err) {
      setError(errMsg(err, 'Could not load rewards settings'));
    } finally {
      onDone();
    }
  }, [onDone]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const dirty = useMemo(() => !!form && JSON.stringify(form) !== JSON.stringify(initial), [form, initial]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((p) => (p ? { ...p, [k]: v } : p));
  const num = (v: string, decimal = false) => v.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');

  const save = async () => {
    if (!form) return;
    const { payload, errors } = toPayload(form);
    if (!payload) {
      Alert.alert('Check settings', errors.join('\n'));
      return;
    }
    setSaving(true);
    try {
      const r = await adminApi.updateRewardsSettings(payload);
      if (r.success && r.data) {
        const f = toForm(r.data);
        setInitial(f);
        setForm(f);
        Alert.alert('Saved', 'Rewards settings saved.');
      } else {
        Alert.alert('Could not save', (r.errors?.length ? r.errors.join('\n') : r.message) || 'Could not save rewards settings');
      }
    } catch (err) {
      Alert.alert('Could not save', errMsg(err, 'Could not save rewards settings'));
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return error ? <Notice tone="danger" text={error} icon="alert-circle-outline" /> : <SettingsSkeleton />;
  }

  const ro = !canEdit;
  const toggle = (k: ToggleKey, label: string, hint?: string) => (
    <View style={styles.fieldRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <Switch
        value={form[k]}
        onValueChange={(v) => set(k, v)}
        disabled={ro}
        trackColor={{ false: colors.border, true: colors.bookanizerOrange }}
        thumbColor={colors.textInverse}
      />
    </View>
  );
  const numField = (label: string, value: string, onChange: (v: string) => void, opts?: { hint?: string; suffix?: string; decimal?: boolean }) => (
    <View style={styles.fieldRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {!!opts?.hint && <Text style={styles.hint}>{opts.hint}</Text>}
      </View>
      <View style={styles.inputWrap}>
        <TextInput
          style={[styles.input, ro && styles.inputRo]}
          value={value}
          onChangeText={(v) => onChange(num(v, opts?.decimal))}
          keyboardType={opts?.decimal ? 'decimal-pad' : 'number-pad'}
          editable={!ro}
          placeholderTextColor={colors.textTertiary}
        />
        {!!opts?.suffix && <Text style={styles.suffix}>{opts.suffix}</Text>}
      </View>
    </View>
  );

  const updateMilestone = (i: number, k: 'bookings' | 'points', v: string) =>
    set('milestones', form.milestones.map((m, j) => (j === i ? { ...m, [k]: num(v) } : m)));
  const removeMilestone = (i: number) => set('milestones', form.milestones.filter((_, j) => j !== i));
  const addMilestone = () => {
    const last = form.milestones[form.milestones.length - 1];
    const nextBookings = last && isWhole(last.bookings) ? String(Number(last.bookings) + 10) : '10';
    set('milestones', [...form.milestones, { bookings: nextBookings, points: last?.points || '0' }]);
  };
  const lastMs = [...form.milestones].filter((m) => isWhole(m.bookings)).sort((a, b) => Number(a.bookings) - Number(b.bookings)).pop();

  return (
    <View style={{ gap: spacing.md }}>
      {ro && <Notice text="Read-only. Only super admins can change rewards settings." icon="lock-closed-outline" />}
      {!!error && <Notice tone="danger" text={error} icon="alert-circle-outline" />}

      <SectionTitle title="Program" />
      <Card>{toggle('enabled', 'Bookanizer Points', 'Turn the whole BP program on or off. 1 BP = ₦1.')}</Card>

      <SectionTitle title="Client earning" />
      <Card>
        {numField('Earn on bookings', form.client_earn_percent, (v) => set('client_earn_percent', v), {
          hint: 'Percent of the service price (after promos) clients earn as BP.',
          suffix: '%',
          decimal: true,
        })}
      </Card>

      <SectionTitle title="Beautician milestones" hint="BP paid when a beautician reaches a number of completed, paid bookings." />
      <Card>
        <View style={styles.msHead}>
          <Text style={[styles.msCol, styles.msHeadText]}>Bookings</Text>
          <Text style={[styles.msCol, styles.msHeadText]}>Points</Text>
          <View style={{ width: 28 }} />
        </View>
        {form.milestones.length === 0 && <Text style={styles.hint}>No milestones.</Text>}
        {form.milestones.map((m, i) => (
          <View key={i} style={styles.msRow}>
            <TextInput style={[styles.input, styles.msCol, ro && styles.inputRo]} value={m.bookings} onChangeText={(v) => updateMilestone(i, 'bookings', v)} keyboardType="number-pad" editable={!ro} />
            <TextInput style={[styles.input, styles.msCol, ro && styles.inputRo]} value={m.points} onChangeText={(v) => updateMilestone(i, 'points', v)} keyboardType="number-pad" editable={!ro} />
            {ro ? (
              <View style={{ width: 28 }} />
            ) : (
              <TouchableOpacity onPress={() => removeMilestone(i)} hitSlop={8} style={styles.msDel}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </TouchableOpacity>
            )}
          </View>
        ))}
        {!ro && (
          <TouchableOpacity onPress={addMilestone} style={styles.addBtn} disabled={form.milestones.length >= 50}>
            <Ionicons name="add-circle-outline" size={18} color={colors.bookanizerOrange} />
            <Text style={styles.addText}>Add milestone</Text>
          </TouchableOpacity>
        )}
        <View style={styles.divider} />
        <View style={styles.fieldRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Repeat after the last milestone</Text>
            <Text style={styles.hint}>Keep paying beyond the table on a fixed step.</Text>
          </View>
          <Switch
            value={form.repeat_on}
            onValueChange={(v) => set('repeat_on', v)}
            disabled={ro}
            trackColor={{ false: colors.border, true: colors.bookanizerOrange }}
            thumbColor={colors.textInverse}
          />
        </View>
        {form.repeat_on && (
          <>
            {numField('Every', form.repeat_every, (v) => set('repeat_every', v), { suffix: 'bookings' })}
            {numField('Points increase by', form.repeat_step, (v) => set('repeat_step', v), { suffix: 'BP' })}
            {lastMs && isWhole(form.repeat_every) && isWhole(form.repeat_step) && Number(form.repeat_every) > 0 && (
              <Text style={styles.hint}>
                e.g. {Number(lastMs.bookings) + Number(form.repeat_every)} bookings → {fmtBP(Number(lastMs.points || 0) + Number(form.repeat_step))}, then{' '}
                {Number(lastMs.bookings) + 2 * Number(form.repeat_every)} → {fmtBP(Number(lastMs.points || 0) + 2 * Number(form.repeat_step))}, …
              </Text>
            )}
          </>
        )}
        <View style={styles.divider} />
        <View style={styles.fieldRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Count bookings from</Text>
            <Text style={styles.hint}>Only bookings completed after this date count, unless a beautician is backfilled.</Text>
          </View>
          <TouchableOpacity style={[styles.dateBtn, ro && styles.inputRo]} onPress={() => setShowPicker(true)} disabled={ro}>
            <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
            <Text style={styles.dateText}>{form.count_from ? fmtDay(form.count_from) : 'All history'}</Text>
          </TouchableOpacity>
        </View>
        {!ro && form.count_from && (
          <TouchableOpacity onPress={() => set('count_from', null)} style={styles.linkBtn}>
            <Text style={styles.linkText}>Count all history (clear date)</Text>
          </TouchableOpacity>
        )}
        {showPicker && (
          <DateTimePicker
            value={form.count_from ? new Date(form.count_from) : new Date()}
            mode="date"
            onChange={(_e, picked) => {
              setShowPicker(false);
              if (picked) {
                const d = new Date(picked);
                d.setHours(0, 0, 0, 0);
                set('count_from', d.toISOString());
              }
            }}
          />
        )}
      </Card>

      <SectionTitle title="Spending" />
      <Card>
        {toggle('client_spend_bookings', 'Clients pay for bookings with BP')}
        {toggle('client_spend_shop', 'Clients pay in the shop with BP')}
        {toggle('vendor_withdraw', 'Beauticians withdraw BP to wallet')}
        {toggle('vendor_subscription', 'Beauticians pay for plans with BP')}
      </Card>

      <SectionTitle title="Bonuses" />
      <Card>
        {numField('Client welcome bonus', form.client_signup_bonus, (v) => set('client_signup_bonus', v), { suffix: 'BP' })}
        {numField('Beautician welcome bonus', form.vendor_signup_bonus, (v) => set('vendor_signup_bonus', v), { suffix: 'BP' })}
        {numField('Referrer bonus', form.referrer_bonus, (v) => set('referrer_bonus', v), { suffix: 'BP', hint: 'Paid to the person who referred.' })}
        {numField('Referee bonus', form.referee_bonus, (v) => set('referee_bonus', v), { suffix: 'BP', hint: 'Paid to the person who was referred.' })}
      </Card>

      {canEdit && (
        <View style={styles.actions}>
          <View style={{ flex: 1 }}>
            <Btn title="Discard" tone="outline" disabled={!dirty || saving} onPress={() => initial && setForm(initial)} />
          </View>
          <View style={{ flex: 2 }}>
            <Btn title={dirty ? 'Save changes' : 'Saved'} onPress={save} loading={saving} disabled={!dirty} />
          </View>
        </View>
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 4 },
    label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    hint: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },
    inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 8,
      minWidth: 80,
      textAlign: 'right',
      color: colors.textPrimary,
      fontSize: fontSize.sm,
      backgroundColor: colors.background,
    },
    inputRo: { opacity: 0.7 },
    suffix: { fontSize: fontSize.xs, color: colors.textSecondary },
    msHead: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
    msHeadText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '700' },
    msRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
    msCol: { flex: 1 },
    msDel: { width: 28, alignItems: 'center' },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, alignSelf: 'flex-start' },
    addText: { fontSize: fontSize.sm, color: colors.bookanizerOrange, fontWeight: '700' },
    divider: { height: 1, backgroundColor: colors.divider, marginVertical: 6 },
    dateBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 8,
      backgroundColor: colors.background,
    },
    dateText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
    linkBtn: { alignSelf: 'flex-end', paddingVertical: 2 },
    linkText: { fontSize: fontSize.xs, color: colors.bookanizerOrange, fontWeight: '700' },
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  });
