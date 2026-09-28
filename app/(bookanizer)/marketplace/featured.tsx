/**
 * Featured banner editor (with "Suggest with AI") + the list of boosted products.
 * Mirrors bookanizer-web/app/admin/marketplace/featured.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, TextInput, Image } from 'react-native';
import { MarketplaceShell, Card, Pill, Btn, Empty } from '../../../components/admin/marketplace/MarketplaceShell';
import { marketplaceAdminApi, naira, boostLabel, type FeaturedBanner } from '../../../services/marketplaceAdminApi';
import { spacing, fontSize, radius } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';

type CopyKey = 'eyebrow' | 'title' | 'subtitle' | 'cta_label';
const LIMITS: Record<CopyKey, number> = { eyebrow: 40, title: 60, subtitle: 120, cta_label: 24 };
const FIELDS: Array<{ key: CopyKey; label: string; multiline?: boolean }> = [
  { key: 'eyebrow', label: 'Eyebrow (small uppercase label)' },
  { key: 'title', label: 'Title' },
  { key: 'subtitle', label: 'Subtitle', multiline: true },
  { key: 'cta_label', label: 'Button text' },
];

export default function AdminFeaturedScreen() {
  const { colors } = useTheme();
  const { isSuperAdmin, isProductAdmin } = useAuth();
  const canEdit = isSuperAdmin || isProductAdmin;
  const styles = useThemedStyles(createStyles);
  const [banner, setBanner] = useState<FeaturedBanner | null>(null);
  const [saved, setSaved] = useState<FeaturedBanner | null>(null);
  const [defaults, setDefaults] = useState<FeaturedBanner | null>(null);
  const [theme, setTheme] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [boosted, setBoosted] = useState<any[] | null>(null);
  const [heroId, setHeroId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Product picker: search live products that are not boosted yet.
  const [pickSearch, setPickSearch] = useState('');
  const [pickRows, setPickRows] = useState<any[]>([]);
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    const q = pickSearch.trim();
    if (!q) { setPickRows([]); return; }
    let live = true; setPicking(true);
    const t = setTimeout(async () => {
      const r = await marketplaceAdminApi.products({ search: q, status: 'active', limit: 8 });
      if (!live) return;
      setPickRows(r.success && r.data ? r.data.items.filter((x: any) => !x.admin_hidden && !x.is_boosted) : []);
      setPicking(false);
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [pickSearch]);

  const load = useCallback(async () => {
    const [b, p] = await Promise.all([marketplaceAdminApi.featuredBanner(), marketplaceAdminApi.products({ status: 'boosted', limit: 100 })]);
    if (b.success && b.data) { const { defaults: d, hero_product_id, ...rest } = b.data; setBanner(rest); setSaved(rest); setDefaults(d); setHeroId(hero_product_id); }
    if (p.success && p.data) setBoosted(p.data.items);
    setRefreshing(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const dirty = !!banner && !!saved && JSON.stringify(banner) !== JSON.stringify(saved);

  const save = async () => {
    if (!banner) return;
    for (const f of FIELDS) {
      const v = banner[f.key].trim();
      if (!v) { Alert.alert('Missing text', `${f.label} cannot be empty`); return; }
      if (v.length > LIMITS[f.key]) { Alert.alert('Too long', `${f.label} must be ${LIMITS[f.key]} characters or fewer`); return; }
    }
    setSaving(true);
    const r = await marketplaceAdminApi.setFeaturedBanner({ eyebrow: banner.eyebrow, title: banner.title, subtitle: banner.subtitle, cta_label: banner.cta_label });
    setSaving(false);
    if (!r.success || !r.data) { Alert.alert('Failed', r.message); return; }
    setBanner(r.data); setSaved(r.data); load();
    Alert.alert('Saved', 'Clients see the new banner the next time the marketplace loads.');
  };

  const suggest = async () => {
    setSuggesting(true);
    const r = await marketplaceAdminApi.suggestFeaturedBanner({ theme: theme.trim() || undefined, notes: notes.trim() || undefined });
    setSuggesting(false);
    if (!r.success || !r.data) { Alert.alert('Failed', r.message || 'Could not generate a suggestion'); return; }
    setBanner((b) => ({ ...(b || {}), ...r.data! }));
  };

  const boost = (p: any) => {
    const run = async (days: number) => { const until = new Date(); until.setDate(until.getDate() + days); until.setHours(23, 59, 0, 0); const r = await marketplaceAdminApi.boostProduct(p.product_id, until.toISOString()); if (!r.success) Alert.alert('Failed', r.message); else { setPickSearch(''); load(); } };
    Alert.alert('Boost product', `Feature "${p.name}" on the marketplace home. For how long?`, [
      { text: 'Cancel', style: 'cancel' }, { text: '1 week', onPress: () => run(7) }, { text: '2 weeks', onPress: () => run(14) }, { text: '30 days', onPress: () => run(30) },
    ]);
  };
  const useInBanner = async (p: any) => {
    const r = await marketplaceAdminApi.setFeaturedBanner({ product_id: p.product_id });
    if (!r.success) { Alert.alert('Failed', r.message); return; }
    setHeroId(p.product_id);
    Alert.alert('Banner product set', `"${p.name}" is now the banner product. Tap "Suggest banner copy" to write copy about it.`);
  };
  const hero = boosted?.find((p) => p.product_id === heroId) || null;

  const unboost = (p: any) => Alert.alert('Stop featuring', `Stop featuring "${p.name}"?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Unboost', onPress: async () => { const r = await marketplaceAdminApi.unboostProduct(p.product_id); if (!r.success) Alert.alert('Failed', r.message); else load(); } }]);

  return (
    <MarketplaceShell title="Featured banner" refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      {banner && (
        <View style={styles.preview}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>{banner.eyebrow}</Text>
            <Text style={styles.title}>{banner.title}</Text>
            <Text style={styles.subtitle}>{banner.subtitle}</Text>
            <View style={styles.cta}><Text style={styles.ctaText}>{banner.cta_label || 'Shop Now'}</Text></View>
          </View>
          {hero ? (
            <View style={styles.heroBox}>
              {hero.cover_image ? <Image source={{ uri: hero.cover_image }} style={styles.heroImg} /> : <View style={styles.heroImg} />}
              <Text style={styles.heroName} numberOfLines={1}>{hero.name}</Text>
              <Text style={styles.muted}>{naira(hero.price)}</Text>
            </View>
          ) : <Text style={styles.sparkle}>✨</Text>}
        </View>
      )}

      <Card>
        <Text style={styles.section}>Banner copy</Text>
        {!banner ? <Empty text="" loading /> : FIELDS.map((f) => (
          <View key={f.key} style={styles.field}>
            <View style={styles.labelRow}><Text style={styles.label}>{f.label}</Text><Text style={[styles.count, banner[f.key].length > LIMITS[f.key] && { color: colors.danger }]}>{banner[f.key].length}/{LIMITS[f.key]}</Text></View>
            <TextInput style={[styles.input, f.multiline && styles.inputMulti]} value={banner[f.key]} editable={canEdit} multiline={!!f.multiline} placeholderTextColor={colors.textTertiary} onChangeText={(t) => setBanner({ ...banner, [f.key]: f.key === 'eyebrow' ? t.toUpperCase() : t })} />
          </View>
        ))}
        {canEdit && (
          <View style={styles.actions}>
            {defaults ? <Btn title="Reset to default" tone="outline" small onPress={() => setBanner((b) => ({ ...defaults, product_id: b?.product_id ?? null }))} /> : null}
            {saved ? <Btn title="Discard" tone="outline" small onPress={() => setBanner(saved)} disabled={!dirty} /> : null}
            <View style={{ flex: 1 }} />
            <Btn title="Save" small onPress={save} loading={saving} disabled={!dirty} />
          </View>
        )}
      </Card>

      {canEdit && (
        <Card>
          <Text style={styles.section}>Suggest with AI</Text>
          <Text style={styles.muted}>Writes fresh copy that fits the products currently boosted. Nothing is saved until you press Save.</Text>
          <TextInput style={styles.input} placeholder="Theme or occasion (optional)" placeholderTextColor={colors.textTertiary} value={theme} maxLength={120} onChangeText={setTheme} />
          <TextInput style={[styles.input, styles.inputMulti]} placeholder="Direction, e.g. playful tone, mention hair care (optional)" placeholderTextColor={colors.textTertiary} value={notes} maxLength={400} multiline onChangeText={setNotes} />
          <Btn title="Suggest banner copy" onPress={suggest} loading={suggesting} disabled={!banner} />
        </Card>
      )}

      {canEdit && (
        <Card>
          <Text style={styles.section}>Pick a product to boost</Text>
          <Text style={styles.muted}>Search any live product. Boosting puts it in the featured carousel and first in Recommended.</Text>
          <TextInput style={styles.input} placeholder="Search products by name" placeholderTextColor={colors.textTertiary} value={pickSearch} onChangeText={setPickSearch} />
          {pickSearch.trim() ? (picking && pickRows.length === 0 ? <Empty text="" loading /> : pickRows.length === 0 ? <Text style={styles.muted}>No live, unboosted products match.</Text> : pickRows.map((p) => (
            <View key={p.product_id} style={styles.head}>
              {p.cover_image ? <Image source={{ uri: p.cover_image }} style={styles.thumb} /> : <View style={styles.thumb} />}
              <View style={{ flex: 1 }}><Text style={styles.name} numberOfLines={1}>{p.name}</Text><Text style={styles.muted} numberOfLines={1}>{p.store_name || p.vendor_name} · {naira(p.price)}</Text></View>
              <Btn title="Boost" small onPress={() => boost(p)} />
            </View>
          ))) : null}
        </Card>
      )}

      <Text style={styles.section}>Boosted products{boosted ? ` (${boosted.length})` : ''}</Text>
      {!boosted ? <Empty text="" loading /> : boosted.length === 0 ? <Empty text="Nothing is boosted yet. Search for a product above and press Boost." /> : boosted.map((p) => (
        <Card key={p.product_id}>
          <View style={styles.head}>
            {p.cover_image ? <Image source={{ uri: p.cover_image }} style={styles.thumb} /> : <View style={styles.thumb} />}
            <View style={{ flex: 1 }}><Text style={styles.name}>{p.name}</Text><Text style={styles.muted}>{p.store_name || p.vendor_name} · {naira(p.price)}</Text></View>
          </View>
          <View style={styles.actions}>
            <Pill label={boostLabel(p)} tone="orange" />
            {p.product_id === heroId ? <Pill label="In banner" tone="success" /> : null}
            <View style={{ flex: 1 }} />
            {canEdit && p.product_id !== heroId && <Btn title="Use in banner" tone="outline" small onPress={() => useInBanner(p)} />}
            {canEdit && <Btn title="Unboost" tone="outline" small onPress={() => unboost(p)} />}
          </View>
        </Card>
      ))}
    </MarketplaceShell>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.bookanizerOrange + '1A', borderRadius: radius.xl, padding: spacing.lg },
  eyebrow: { fontSize: 10, letterSpacing: 1, fontWeight: '700', color: colors.bookanizerOrange },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary, marginTop: 2 },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  cta: { alignSelf: 'flex-start', backgroundColor: colors.bookanizerOrange, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 7, marginTop: 10 },
  ctaText: { color: colors.textInverse, fontSize: fontSize.xs, fontWeight: '700' },
  sparkle: { fontSize: 40, opacity: 0.6 },
  heroBox: { width: 92, alignItems: 'center' },
  heroImg: { width: 88, height: 88, borderRadius: radius.lg, backgroundColor: colors.surface },
  heroName: { fontSize: fontSize.xs, fontWeight: '600', color: colors.textPrimary, marginTop: 4 },
  section: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm },
  field: { gap: 4 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  count: { fontSize: fontSize.xs, color: colors.textTertiary },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.sm, color: colors.textPrimary, fontSize: fontSize.sm, backgroundColor: colors.surface },
  inputMulti: { minHeight: 64, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', marginTop: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.divider },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  muted: { fontSize: 12, color: colors.textSecondary },
});
