import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  adminApi,
  AdminServiceCategory,
  AdminServiceMode,
  AdminVendorService,
  AdminVendorServiceInput,
} from '../../services/api';
import { SkeletonBlock } from '../shared/Skeleton';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

/**
 * Admins (any role): a beautician's services & pricing — add, edit, turn on/off,
 * delete. Mirrors the web admin (VendorServicesManager). The server reuses the
 * beautician's own validation, skips the plan's service cap, audit-logs every
 * change and notifies the beautician (in-app + push).
 */

const DURATIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480];
const durationLabel = (m: number) => (m < 60 ? `${m} mins` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`);
const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const MODES: { key: AdminServiceMode; label: string }[] = [
  { key: 'in_store', label: 'In salon' },
  { key: 'home', label: 'Home service' },
  { key: 'both', label: 'Salon or home' },
];

interface FormState {
  title: string;
  categoryId: number | null;
  price: string;
  discount: string;
  duration: number;
  description: string;
  mode: AdminServiceMode;
  aftercare: string;
  rebookDays: string;
  allowQuantity: boolean;
  quantityUnit: string;
  maxQuantity: string;
}

const EMPTY: FormState = { title: '', categoryId: null, price: '', discount: '', duration: 60, description: '', mode: 'in_store', aftercare: '', rebookDays: '', allowQuantity: false, quantityUnit: '', maxQuantity: '10' };

const errMsg = (err: any, fallback: string) => err?.response?.data?.message || err?.message || fallback;

export const VendorServicesSection: React.FC<{ vendorId: string; vendorName: string }> = ({ vendorId, vendorName }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [services, setServices] = useState<AdminVendorService[] | null>(null);
  const [categories, setCategories] = useState<AdminServiceCategory[]>([]);
  const [editing, setEditing] = useState<AdminVendorService | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [newCategory, setNewCategory] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [svc, cats] = await Promise.all([
        adminApi.getVendorServicesAdmin(vendorId),
        adminApi.getVendorServiceCategoriesAdmin(vendorId),
      ]);
      setServices(svc.success ? svc.data || [] : []);
      if (cats.success && cats.data) setCategories([...(cats.data.vendor_categories || []), ...(cats.data.global_categories || [])]);
    } catch (err) {
      setServices([]);
      Alert.alert('Could not load services', errMsg(err, 'Network error'));
    }
  }, [vendorId]);

  useEffect(() => { void load(); }, [load]);

  const writeDescriptionWithAi = async () => {
    if (!form.title.trim()) return Alert.alert('Add a service name', 'Add a service name first so the AI has something to work with.');
    setGenerating(true);
    try {
      const r = await adminApi.generateServiceDescriptionAdmin({
        serviceName: form.title.trim(),
        category: categories.find((c) => c.id === form.categoryId)?.name,
        businessName: vendorName,
        price: form.price || undefined,
        duration: form.duration || undefined,
        existing: form.description.trim() || undefined,
      });
      if (r.success && r.data?.text) setForm((f) => ({ ...f, description: r.data!.text.slice(0, 500) }));
      else Alert.alert('Could not generate description', r.message || 'Please try again.');
    } catch (err) {
      Alert.alert('Could not generate description', errMsg(err, 'Network error'));
    } finally {
      setGenerating(false);
    }
  };

  const openNew = () => { setForm({ ...EMPTY, categoryId: categories[0]?.id ?? null }); setNewCategory(null); setEditing('new'); };
  const openEdit = (s: AdminVendorService) => {
    setForm({
      title: s.title || '',
      categoryId: s.category_id ?? s.service_categories?.id ?? null,
      price: String(s.price ?? ''),
      discount: s.discount ? String(s.discount) : '',
      duration: s.duration || 60,
      description: s.description || '',
      mode: s.service_mode || 'in_store',
      aftercare: s.aftercare_instructions || '',
      rebookDays: s.rebook_reminder_days ? String(s.rebook_reminder_days) : '',
      allowQuantity: s.allow_quantity === true,
      quantityUnit: s.quantity_unit || '',
      maxQuantity: String(s.max_quantity || 10),
    });
    setNewCategory(null);
    setEditing(s);
  };

  const addCategory = async () => {
    const name = (newCategory || '').trim();
    if (name.length < 2) return;
    try {
      const r = await adminApi.createVendorServiceCategoryAdmin(vendorId, name);
      if (!r.success || !r.data) throw new Error(r.message || 'Could not add category');
      setCategories((c) => [r.data!, ...c]);
      setForm((f) => ({ ...f, categoryId: r.data!.id }));
      setNewCategory(null);
    } catch (err) {
      Alert.alert('Category not added', errMsg(err, 'Could not add category'));
    }
  };

  const save = async () => {
    const price = parseFloat(form.price.replace(/,/g, ''));
    const discount = form.discount ? parseFloat(form.discount) : 0;
    if (!form.title.trim()) return Alert.alert('Missing name', 'Enter a service name.');
    if (!form.categoryId) return Alert.alert('Missing category', 'Choose a category.');
    if (!(price > 0)) return Alert.alert('Invalid price', 'Enter a price above ₦0.');
    if (!(discount >= 0 && discount < 100)) return Alert.alert('Invalid discount', 'Discount must be between 0 and 99%.');
    if (form.rebookDays && !(Number(form.rebookDays) >= 1 && Number(form.rebookDays) <= 365)) return Alert.alert('Invalid reminder', 'Rebook reminder must be 1–365 days.');
    if (form.allowQuantity && !(Number(form.maxQuantity) >= 1 && Number(form.maxQuantity) <= 50)) return Alert.alert('Invalid quantity', 'Max per booking must be 1–50.');

    const payload: AdminVendorServiceInput = {
      category_id: form.categoryId,
      title: form.title.trim(),
      description: form.description.trim(),
      price,
      discount,
      duration: form.duration,
      service_mode: form.mode,
      aftercare_instructions: form.aftercare.trim() || null,
      rebook_reminder_days: form.rebookDays ? Number(form.rebookDays) : null,
      allow_quantity: form.allowQuantity,
      quantity_unit: form.allowQuantity ? form.quantityUnit.trim() || null : null,
      max_quantity: form.allowQuantity ? Number(form.maxQuantity) || 10 : 10,
    };
    setSaving(true);
    try {
      const isNew = editing === 'new';
      const r = isNew
        ? await adminApi.createVendorServiceAdmin(vendorId, payload)
        : await adminApi.updateVendorServiceAdmin(vendorId, (editing as AdminVendorService).id, payload);
      if (!r.success) throw new Error(r.message || 'Could not save');
      setEditing(null);
      Alert.alert(isNew ? 'Service added' : 'Service saved', `${vendorName} has been notified.`);
      await load();
    } catch (err) {
      Alert.alert('Not saved', errMsg(err, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (s: AdminVendorService) => {
    setBusyId(s.id);
    try {
      const r = await adminApi.setVendorServiceAvailabilityAdmin(vendorId, s.id, !s.is_available);
      if (!r.success) throw new Error(r.message || 'Could not update');
      setServices((list) => (list || []).map((x) => (x.id === s.id ? { ...x, is_available: !s.is_available } : x)));
    } catch (err) {
      Alert.alert('Not updated', errMsg(err, 'Could not update'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (s: AdminVendorService) => {
    Alert.alert('Delete service?', `"${s.title}" will be removed from ${vendorName}'s services.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusyId(s.id);
          try {
            const r = await adminApi.deleteVendorServiceAdmin(vendorId, s.id);
            if (!r.success) throw new Error(r.message || 'Could not delete');
            setServices((list) => (list || []).filter((x) => x.id !== s.id));
          } catch (err) {
            Alert.alert('Not deleted', errMsg(err, 'Could not delete'));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const finalPrice = (() => {
    const p = parseFloat(form.price.replace(/,/g, ''));
    const d = parseFloat(form.discount);
    return p > 0 && d > 0 && d < 100 ? p * (1 - d / 100) : null;
  })();

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Services{services ? ` (${services.length})` : ''}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openNew} disabled={services === null} activeOpacity={0.8}>
          <Ionicons name="add" size={16} color={colors.textInverse} />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {services === null ? (
        <View style={{ gap: spacing.sm }}>
          {[0, 1, 2].map((i) => <SkeletonBlock key={i} height={64} />)}
        </View>
      ) : services.length === 0 ? (
        <Text style={styles.empty}>No services yet.</Text>
      ) : (
        services.map((s) => {
          const final = s.discount ? s.price * (1 - s.discount / 100) : s.price;
          return (
            <View key={s.id} style={styles.row}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.rowTitle} numberOfLines={2}>{s.title}</Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {durationLabel(s.duration)}
                    {s.service_categories?.name ? ` · ${s.service_categories.name}` : ''}
                    {s.service_mode && s.service_mode !== 'in_store' ? ` · ${MODES.find((m) => m.key === s.service_mode)?.label}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.price}>{naira(final)}</Text>
                  {!!s.discount && s.discount > 0 && <Text style={styles.strike}>{naira(s.price)}</Text>}
                </View>
              </View>
              <View style={styles.rowActions}>
                <View style={[styles.pill, s.is_available ? styles.pillOn : styles.pillOff]}>
                  <Text style={[styles.pillText, { color: s.is_available ? colors.success : colors.danger }]}>{s.is_available ? 'On' : 'Off'}</Text>
                </View>
                <View style={{ flex: 1 }} />
                <TouchableOpacity onPress={() => openEdit(s)} hitSlop={6}><Text style={styles.action}>Edit</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => toggle(s)} disabled={busyId === s.id} hitSlop={6}>
                  <Text style={styles.actionMuted}>{busyId === s.id ? '…' : s.is_available ? 'Turn off' : 'Turn on'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(s)} disabled={busyId === s.id} hitSlop={6}>
                  <Text style={styles.actionDanger}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      <Modal visible={editing !== null} transparent animationType="fade" onRequestClose={() => { if (!saving) setEditing(null); }} statusBarTranslucent>
        <Pressable style={styles.overlay} onPress={() => !saving && setEditing(null)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.keyboardWrap, { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom + 12, spacing.md) }]}
          >
            <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{editing === 'new' ? 'New service' : 'Edit service'}</Text>
                <TouchableOpacity onPress={() => setEditing(null)} hitSlop={8} disabled={saving}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Field label="Service name *" styles={styles}>
                  <TextInput style={styles.input} value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="e.g. Knotless braids (medium)" placeholderTextColor={colors.textTertiary} maxLength={120} />
                </Field>

                <Field label="Category *" styles={styles}>
                  {newCategory === null ? (
                    <View style={styles.chips}>
                      {categories.map((c) => (
                        <TouchableOpacity key={c.id} onPress={() => setForm({ ...form, categoryId: c.id })} style={[styles.chip, form.categoryId === c.id && styles.chipOn]}>
                          <Text style={[styles.chipText, form.categoryId === c.id && styles.chipTextOn]}>{c.name}</Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity onPress={() => setNewCategory('')} style={styles.chip}>
                        <Text style={styles.chipText}>+ New</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      <TextInput style={[styles.input, { flex: 1 }]} autoFocus value={newCategory} onChangeText={setNewCategory} placeholder="New category name" placeholderTextColor={colors.textTertiary} maxLength={60} />
                      <TouchableOpacity style={styles.smallBtn} onPress={addCategory}><Text style={styles.smallBtnText}>Add</Text></TouchableOpacity>
                      <TouchableOpacity style={styles.smallBtnGhost} onPress={() => setNewCategory(null)}><Ionicons name="close" size={18} color={colors.textSecondary} /></TouchableOpacity>
                    </View>
                  )}
                </Field>

                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Field label="Price (₦) *" styles={styles}>
                      <TextInput style={styles.input} value={form.price} onChangeText={(t) => setForm({ ...form, price: t.replace(/[^\d.,]/g, '') })} keyboardType="decimal-pad" placeholder="25000" placeholderTextColor={colors.textTertiary} />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Discount (%)" styles={styles}>
                      <TextInput style={styles.input} value={form.discount} onChangeText={(t) => setForm({ ...form, discount: t.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.textTertiary} />
                    </Field>
                  </View>
                </View>
                {finalPrice !== null && <Text style={styles.hint}>Clients pay {naira(finalPrice)} after the discount.</Text>}

                <Field label="Duration *" styles={styles}>
                  <View style={styles.chips}>
                    {DURATIONS.map((m) => (
                      <TouchableOpacity key={m} onPress={() => setForm({ ...form, duration: m })} style={[styles.chip, form.duration === m && styles.chipOn]}>
                        <Text style={[styles.chipText, form.duration === m && styles.chipTextOn]}>{durationLabel(m)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Field>

                <Field label="Where" styles={styles}>
                  <View style={styles.chips}>
                    {MODES.map((m) => (
                      <TouchableOpacity key={m.key} onPress={() => setForm({ ...form, mode: m.key })} style={[styles.chip, form.mode === m.key && styles.chipOn]}>
                        <Text style={[styles.chipText, form.mode === m.key && styles.chipTextOn]}>{m.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Field>

                <Field label="Client picks a quantity (price & duration per unit)" styles={styles}>
                  <View style={styles.chips}>
                    {[false, true].map((v) => (
                      <TouchableOpacity key={String(v)} onPress={() => setForm({ ...form, allowQuantity: v })} style={[styles.chip, form.allowQuantity === v && styles.chipOn]}>
                        <Text style={[styles.chipText, form.allowQuantity === v && styles.chipTextOn]}>{v ? 'Yes' : 'No'}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Field>
                {form.allowQuantity && (
                  <>
                    <Field label="Unit name" styles={styles}>
                      <TextInput style={styles.input} value={form.quantityUnit} onChangeText={(t) => setForm({ ...form, quantityUnit: t })} placeholder="e.g. finger" placeholderTextColor={colors.textTertiary} maxLength={30} autoCapitalize="none" />
                    </Field>
                    <Field label="Max per booking" styles={styles}>
                      <TextInput style={styles.input} value={form.maxQuantity} onChangeText={(t) => setForm({ ...form, maxQuantity: t.replace(/\D/g, '') })} keyboardType="number-pad" placeholder="10" placeholderTextColor={colors.textTertiary} maxLength={2} />
                    </Field>
                  </>
                )}

                <Field label="Description" styles={styles}>
                  <TextInput style={[styles.input, styles.multiline]} value={form.description} onChangeText={(t) => setForm({ ...form, description: t })} multiline placeholder="What's included" placeholderTextColor={colors.textTertiary} maxLength={500} />
                  <TouchableOpacity onPress={writeDescriptionWithAi} disabled={generating} style={[styles.aiBtn, generating && { opacity: 0.6 }]}>
                    {generating ? <ActivityIndicator size="small" color={colors.bookanizerOrange} /> : <Ionicons name="sparkles" size={14} color={colors.bookanizerOrange} />}
                    <Text style={styles.aiBtnText}>{generating ? 'Writing...' : form.description.trim() ? 'Rewrite with AI' : 'Write with AI'}</Text>
                  </TouchableOpacity>
                </Field>
                <Field label="Aftercare instructions (optional)" styles={styles}>
                  <TextInput style={[styles.input, styles.multiline]} value={form.aftercare} onChangeText={(t) => setForm({ ...form, aftercare: t })} multiline placeholderTextColor={colors.textTertiary} maxLength={1000} />
                </Field>
                <Field label="Rebook reminder after (days, optional)" styles={styles}>
                  <TextInput style={styles.input} value={form.rebookDays} onChangeText={(t) => setForm({ ...form, rebookDays: t.replace(/\D/g, '') })} keyboardType="number-pad" placeholder="e.g. 42" placeholderTextColor={colors.textTertiary} />
                </Field>

                <Text style={styles.hint}>{vendorName} gets an in-app + push notification. Plan service limits don&apos;t apply to admin changes.</Text>

                <TouchableOpacity style={[styles.submit, saving && { opacity: 0.7 }]} onPress={save} disabled={saving}>
                  {saving ? <ActivityIndicator color={colors.textInverse} /> : <Text style={styles.submitText}>{editing === 'new' ? 'Add service' : 'Save changes'}</Text>}
                </TouchableOpacity>
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
};

const Field: React.FC<{ label: string; styles: ReturnType<typeof createStyles>; children: React.ReactNode }> = ({ label, styles, children }) => (
  <View style={{ gap: spacing.xs }}>
    <Text style={styles.fieldLabel}>{label}</Text>
    {children}
  </View>
);

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.sm },
    cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
    cardTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.bookanizerOrange, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    addBtnText: { color: colors.textInverse, fontWeight: '700', fontSize: fontSize.sm },
    empty: { color: colors.textSecondary, fontSize: fontSize.sm },
    row: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, backgroundColor: colors.background },
    rowTop: { flexDirection: 'row', gap: spacing.md },
    rowTitle: { fontSize: fontSize.md, fontWeight: '600', color: colors.textPrimary },
    rowMeta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
    price: { fontSize: fontSize.md, fontWeight: '700', color: colors.bookanizerOrange },
    strike: { fontSize: fontSize.xs, color: colors.textTertiary, textDecorationLine: 'line-through' },
    rowActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    pill: { borderRadius: 999, paddingHorizontal: spacing.sm, paddingVertical: 2 },
    pillOn: { backgroundColor: colors.successBg },
    pillOff: { backgroundColor: colors.dangerBg },
    pillText: { fontSize: fontSize.xs, fontWeight: '700' },
    action: { fontSize: fontSize.sm, fontWeight: '600', color: colors.bookanizerOrange },
    actionMuted: { fontSize: fontSize.sm, color: colors.textSecondary },
    actionDanger: { fontSize: fontSize.sm, color: colors.danger },
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: spacing.lg },
    keyboardWrap: { flex: 1, justifyContent: 'center', width: '100%' },
    sheet: { width: '100%', maxHeight: '92%', backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    sheetTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
    form: { padding: spacing.lg, gap: spacing.md },
    fieldLabel: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: fontSize.md, color: colors.textPrimary, backgroundColor: colors.background },
    multiline: { minHeight: 72, textAlignVertical: 'top' },
    aiBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.bookanizerOrange, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 6 },
    aiBtnText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.bookanizerOrange },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 6, backgroundColor: colors.background },
    chipOn: { borderColor: colors.bookanizerOrange, backgroundColor: colors.brandLight },
    chipText: { fontSize: fontSize.sm, color: colors.textPrimary },
    chipTextOn: { fontWeight: '700', color: colors.brandText },
    smallBtn: { backgroundColor: colors.textPrimary, borderRadius: radius.md, paddingHorizontal: spacing.md, justifyContent: 'center' },
    smallBtnText: { color: colors.surface, fontWeight: '700', fontSize: fontSize.sm },
    smallBtnGhost: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, justifyContent: 'center' },
    hint: { fontSize: fontSize.xs, color: colors.textSecondary },
    submit: { marginTop: spacing.sm, backgroundColor: colors.bookanizerOrange, paddingVertical: spacing.lg, borderRadius: radius.md, alignItems: 'center' },
    submitText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  });
