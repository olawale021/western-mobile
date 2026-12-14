import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adminApi, RewardsBackfillResult, RewardsBeautician } from '../../../services/api';
import { Btn, Card, Pill, Row, SearchBar } from '../marketplace/MarketplaceShell';
import { errMsg, fmtBP, fmtDay, ListSkeleton, Notice } from './RewardsShared';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

const MAX = 50;

export const RewardsBackfill: React.FC<{ reloadKey: number; onDone: () => void }> = ({ reloadKey, onDone }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<RewardsBeautician[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Keep names so selections survive new searches.
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<RewardsBackfillResult | null>(null);
  const [crediting, setCrediting] = useState(false);

  const load = useCallback(async (q: string) => {
    setError(null);
    setRows(null);
    try {
      const r = await adminApi.searchRewardsBeauticians(q.trim() || undefined);
      if (r.success && r.data) setRows(r.data.items);
      else {
        setRows([]);
        setError(r.message || 'Could not search beauticians');
      }
    } catch (err) {
      setRows([]);
      setError(errMsg(err, 'Could not search beauticians'));
    } finally {
      onDone();
    }
  }, [onDone]);

  useEffect(() => {
    const t = setTimeout(() => load(search), 400);
    return () => clearTimeout(t);
  }, [search, load, reloadKey]);

  const ids = Object.keys(selected);
  const toggle = (v: RewardsBeautician) => {
    if (!selected[v.vendor_id] && ids.length >= MAX) {
      Alert.alert('Limit', `Choose up to ${MAX} beauticians at a time.`);
      return;
    }
    setSelected((p) => {
      const n = { ...p };
      if (n[v.vendor_id]) delete n[v.vendor_id];
      else n[v.vendor_id] = v.business_name || v.email;
      return n;
    });
  };

  const runPreview = async () => {
    if (!ids.length) return;
    setPreviewing(true);
    try {
      const r = await adminApi.backfillRewardsMilestones(ids, true);
      if (r.success && r.data) setPreview(r.data);
      else Alert.alert('Could not preview', r.message || 'Could not preview the backfill');
    } catch (err) {
      Alert.alert('Could not preview', errMsg(err, 'Could not preview the backfill'));
    } finally {
      setPreviewing(false);
    }
  };

  const creditNow = () => {
    if (!preview) return;
    Alert.alert(
      'Credit milestone points',
      `Credit ${fmtBP(preview.total_points)} to ${preview.rows.filter((r) => r.points > 0).length} beautician(s)? Their past bookings will count toward milestones from now on. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Credit now',
          onPress: async () => {
            setCrediting(true);
            try {
              const r = await adminApi.backfillRewardsMilestones(preview.rows.map((x) => x.vendor_id), false);
              if (r.success && r.data) {
                setPreview(null);
                setSelected({});
                Alert.alert('Done', `Credited ${fmtBP(r.data.total_points)} across ${r.data.beauticians} beautician(s).`);
                load(search);
              } else Alert.alert('Could not credit', r.message || 'Could not run the backfill');
            } catch (err) {
              Alert.alert('Could not credit', errMsg(err, 'Could not run the backfill'));
            } finally {
              setCrediting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ gap: spacing.md }}>
      <Notice text="Milestones only count bookings completed after the count-from date. Backfilling a beautician credits milestones already passed from their past paid bookings, and their full history keeps counting afterwards." />
      <SearchBar value={search} onChange={setSearch} placeholder="Search beauticians by name or email" />

      {ids.length > 0 && (
        <View style={styles.selBar}>
          <Text style={styles.selText}>{ids.length} selected</Text>
          <TouchableOpacity onPress={() => setSelected({})} hitSlop={8}>
            <Text style={styles.link}>Clear</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <Btn title="Preview" small onPress={runPreview} loading={previewing} />
        </View>
      )}

      {!!error && <Notice tone="danger" text={error} icon="alert-circle-outline" />}

      {!rows ? (
        <ListSkeleton rows={5} height={96} />
      ) : rows.length === 0 ? (
        !error && <Text style={styles.empty}>No beauticians match.</Text>
      ) : (
        rows.map((v) => {
          const on = !!selected[v.vendor_id];
          return (
            <TouchableOpacity key={v.vendor_id} activeOpacity={0.85} onPress={() => toggle(v)} style={[styles.card, on && styles.cardOn]}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.bookanizerOrange : colors.textTertiary} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.head}>
                  <Text style={styles.name} numberOfLines={1}>{v.business_name || '—'}</Text>
                  <Text style={styles.pts}>{fmtBP(v.points)}</Text>
                </View>
                <Text style={styles.meta} numberOfLines={1}>{v.email}</Text>
                <Text style={styles.meta}>
                  Past paid bookings: {v.qualifying_bookings_all_time.toLocaleString()} · counting now: {v.qualifying_bookings_counted.toLocaleString()}
                </Text>
                {v.history_counted && <Pill label={`History counted${v.history_counted_at ? ` · ${fmtDay(v.history_counted_at)}` : ''}`} tone="success" />}
              </View>
            </TouchableOpacity>
          );
        })
      )}

      <Modal visible={!!preview} transparent animationType="slide" onRequestClose={() => { if (!crediting) setPreview(null); }}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => !crediting && setPreview(null)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom + 12, spacing.lg) }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Backfill preview</Text>
              <TouchableOpacity onPress={() => setPreview(null)} disabled={crediting}>
                <Ionicons name="close-circle-outline" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {preview && (
              <>
                <View style={styles.totalBox}>
                  <Text style={styles.totalLabel}>Total to credit</Text>
                  <Text style={styles.totalValue}>{fmtBP(preview.total_points)}</Text>
                  <Text style={styles.meta}>{preview.beauticians} beautician(s) · ≈ ₦{preview.total_points.toLocaleString('en-NG')}</Text>
                </View>
                <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: spacing.sm }}>
                  {preview.rows.map((r) => (
                    <Card key={r.vendor_id}>
                      <View style={styles.head}>
                        <Text style={styles.name} numberOfLines={1}>{r.business_name || selected[r.vendor_id] || r.vendor_id}</Text>
                        <Text style={[styles.pts, { color: r.points > 0 ? colors.success : colors.textSecondary }]}>{r.points > 0 ? '+' : ''}{fmtBP(r.points)}</Text>
                      </View>
                      {r.already_backfilled && <Pill label="Already backfilled" tone="warning" />}
                      <Row label="Past bookings" value={r.history_bookings.toLocaleString()} />
                      <Row label="Milestones" value={r.milestones.length ? r.milestones.join(', ') : 'None reached'} />
                    </Card>
                  ))}
                </ScrollView>
                <View style={styles.sheetActions}>
                  <View style={{ flex: 1 }}>
                    <Btn title="Back" tone="outline" onPress={() => setPreview(null)} disabled={crediting} />
                  </View>
                  <View style={{ flex: 2 }}>
                    <Btn title="Credit now" onPress={creditNow} loading={crediting} disabled={preview.total_points <= 0} />
                  </View>
                </View>
                {preview.total_points <= 0 && <Text style={[styles.meta, { textAlign: 'center' }]}>Nothing to credit for this selection.</Text>}
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignItems: 'flex-start',
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    cardOn: { borderColor: colors.bookanizerOrange },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
    name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, flexShrink: 1 },
    pts: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
    meta: { fontSize: fontSize.xs, color: colors.textSecondary },
    link: { fontSize: fontSize.sm, color: colors.bookanizerOrange, fontWeight: '700' },
    empty: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.xxl },
    selBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.bookanizerOrange,
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
    },
    selText: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sheetTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
    totalBox: { backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, gap: 2 },
    totalLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
    totalValue: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.bookanizerOrange },
    sheetActions: { flexDirection: 'row', gap: spacing.sm },
  });
