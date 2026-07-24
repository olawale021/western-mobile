import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { adminApi } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface GiftCatalogItem {
  id: string;
  name: string;
  amount_naira: number;
  description: string | null;
  is_active: boolean;
}

interface GiftGrant {
  grant_id: string;
  client_id: string;
  amount_naira: number;
  remaining_naira: number;
  note: string | null;
  created_at: string;
  clients?: { full_name: string; email: string };
}

interface ClientSearchResult {
  client_id: string;
  full_name: string;
  email: string;
}

export function GiftsTab() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const { isSuperAdmin } = useAuth();
  const [catalog, setCatalog] = useState<GiftCatalogItem[]>([]);
  const [grants, setGrants] = useState<GiftGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState<GiftCatalogItem | null>(null);

  const [catalogForm, setCatalogForm] = useState({
    name: '',
    amount_naira: '',
    description: '',
    is_active: true,
  });
  const [assignAmount, setAssignAmount] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [clientResults, setClientResults] = useState<ClientSearchResult[]>([]);
  const [selectedClient, setSelectedClient] = useState<ClientSearchResult | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, grantsRes] = await Promise.all([
        adminApi.getGiftCatalog(),
        adminApi.getGiftGrants({ limit: 30 }),
      ]);
      if (catRes.success) {
        setCatalog((catRes.data as { catalog?: GiftCatalogItem[] })?.catalog ?? []);
      }
      if (grantsRes.success) {
        setGrants((grantsRes.data as { grants?: GiftGrant[] })?.grants ?? []);
      }
    } catch {
      Alert.alert('Error', 'Failed to load gift data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!clientSearch.trim() || clientSearch.length < 2 || selectedClient) {
      setClientResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await adminApi.getUsers({
          search: clientSearch.trim(),
          sort: 'recent',
          segment: 'all',
        });
        if (res.success && Array.isArray(res.data)) {
          setClientResults(
            res.data.slice(0, 8).map((u) => ({
              client_id: u.client_id,
              full_name: u.name,
              email: u.email,
            }))
          );
        }
      } catch {
        setClientResults([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [clientSearch, selectedClient]);

  const openNewCatalog = () => {
    setEditingCatalog(null);
    setCatalogForm({ name: '', amount_naira: '', description: '', is_active: true });
    setCatalogModalOpen(true);
  };

  const openEditCatalog = (item: GiftCatalogItem) => {
    setEditingCatalog(item);
    setCatalogForm({
      name: item.name,
      amount_naira: String(item.amount_naira),
      description: item.description || '',
      is_active: item.is_active,
    });
    setCatalogModalOpen(true);
  };

  const openAssignFromCatalog = (item: GiftCatalogItem) => {
    setAssignAmount(String(item.amount_naira));
    setAssignModalOpen(true);
  };

  const saveCatalog = async () => {
    if (!catalogForm.name.trim() || !catalogForm.amount_naira) {
      Alert.alert('Required', 'Name and amount are required');
      return;
    }
    const amount = parseFloat(catalogForm.amount_naira);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Invalid', 'Enter a valid amount');
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        name: catalogForm.name.trim(),
        amount_naira: amount,
        description: catalogForm.description.trim() || null,
        is_active: catalogForm.is_active,
      };
      const res = editingCatalog
        ? await adminApi.updateGiftCatalog(editingCatalog.id, body)
        : await adminApi.createGiftCatalog(body);
      if (res.success) {
        setCatalogModalOpen(false);
        await loadData();
      } else {
        Alert.alert('Error', res.message || 'Failed to save template');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const assignGift = async () => {
    if (!selectedClient || !assignAmount) {
      Alert.alert('Required', 'Select a client and enter an amount');
      return;
    }
    const amount = parseFloat(assignAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Invalid', 'Enter a valid amount');
      return;
    }
    setSubmitting(true);
    try {
      const res = await adminApi.assignGift({
        client_id: selectedClient.client_id,
        amount_naira: amount,
        note: assignNote.trim() || undefined,
      });
      if (res.success) {
        Alert.alert('Success', `₦${amount.toLocaleString()} gift assigned to ${selectedClient.full_name}`);
        setAssignModalOpen(false);
        setAssignAmount('');
        setAssignNote('');
        setSelectedClient(null);
        setClientSearch('');
        await loadData();
      } else {
        Alert.alert('Error', res.message || 'Failed to assign gift');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.bookanizerOrange} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>Gift balance rules</Text>
        <Text style={styles.infoText}>
          Gifts are credited in Naira and can only pay for bookings. They cannot be withdrawn.
        </Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Gift templates</Text>
        {isSuperAdmin && (
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.outlineBtn} onPress={openNewCatalog}>
              <Text style={styles.outlineBtnText}>+ Template</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => {
                setAssignAmount('');
                setAssignModalOpen(true);
              }}
            >
              <Text style={styles.primaryBtnText}>Assign</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {catalog.length === 0 ? (
        <Text style={styles.empty}>No gift templates yet.</Text>
      ) : (
        catalog.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              {item.description ? (
                <Text style={styles.cardSub}>{item.description}</Text>
              ) : null}
              <Text style={styles.cardAmount}>₦{Number(item.amount_naira).toLocaleString()}</Text>
              <Text
                style={[
                  styles.statusPill,
                  item.is_active ? styles.statusActive : styles.statusInactive,
                ]}
              >
                {item.is_active ? 'Active' : 'Inactive'}
              </Text>
            </View>
            {isSuperAdmin && (
              <View style={styles.cardActions}>
                <TouchableOpacity onPress={() => openAssignFromCatalog(item)}>
                  <Text style={styles.linkOrange}>Assign</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => openEditCatalog(item)}>
                  <Text style={styles.linkMuted}>Edit</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}

      <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Recent assignments</Text>
      {grants.length === 0 ? (
        <Text style={styles.empty}>No gift assignments yet.</Text>
      ) : (
        grants.map((g) => (
          <View key={g.grant_id} style={styles.grantRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.grantName}>
                {g.clients?.full_name || g.client_id.slice(0, 8)}
              </Text>
              <Text style={styles.grantEmail}>{g.clients?.email}</Text>
            </View>
            <View style={styles.grantAmounts}>
              <Text style={styles.grantAmount}>₦{Number(g.amount_naira).toLocaleString()}</Text>
              <Text style={styles.grantRemain}>
                ₦{Number(g.remaining_naira).toLocaleString()} left
              </Text>
            </View>
          </View>
        ))
      )}

      {/* Catalog modal */}
      <Modal visible={catalogModalOpen} transparent animationType="slide">
        <Pressable style={styles.overlay} onPress={() => setCatalogModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>
                {editingCatalog ? 'Edit template' : 'New gift template'}
              </Text>
              <Text style={styles.label}>Name</Text>
              <TextInput
                style={styles.input}
                value={catalogForm.name}
                onChangeText={(v) => setCatalogForm((f) => ({ ...f, name: v }))}
                placeholder="e.g. Welcome gift"
                placeholderTextColor={colors.textTertiary}
              />
              <Text style={styles.label}>Amount (₦)</Text>
              <TextInput
                style={styles.input}
                value={catalogForm.amount_naira}
                onChangeText={(v) => setCatalogForm((f) => ({ ...f, amount_naira: v }))}
                keyboardType="decimal-pad"
                placeholder="5000"
                placeholderTextColor={colors.textTertiary}
              />
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={catalogForm.description}
                onChangeText={(v) => setCatalogForm((f) => ({ ...f, description: v }))}
                multiline
                placeholder="Optional"
                placeholderTextColor={colors.textTertiary}
              />
              <View style={styles.switchRow}>
                <Text style={styles.label}>Active</Text>
                <Switch
                  value={catalogForm.is_active}
                  onValueChange={(v) => setCatalogForm((f) => ({ ...f, is_active: v }))}
                  trackColor={{ true: colors.bookanizerOrange }}
                />
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => setCatalogModalOpen(false)}
                >
                  <Text style={styles.outlineBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, submitting && styles.disabled]}
                  onPress={saveCatalog}
                  disabled={submitting}
                >
                  <Text style={styles.primaryBtnText}>{submitting ? 'Saving…' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Assign modal */}
      <Modal visible={assignModalOpen} transparent animationType="slide">
        <Pressable style={styles.overlay} onPress={() => setAssignModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>Assign gift to client</Text>
              <Text style={styles.label}>Search client</Text>
              <TextInput
                style={styles.input}
                value={clientSearch}
                onChangeText={(v) => {
                  setClientSearch(v);
                  setSelectedClient(null);
                }}
                placeholder="Name or email"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="none"
              />
              {clientResults.length > 0 && !selectedClient && (
                <View style={styles.results}>
                  {clientResults.map((c) => (
                    <TouchableOpacity
                      key={c.client_id}
                      style={styles.resultItem}
                      onPress={() => {
                        setSelectedClient(c);
                        setClientSearch(`${c.full_name} (${c.email})`);
                        setClientResults([]);
                      }}
                    >
                      <Text style={styles.resultText}>
                        {c.full_name} — {c.email}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {selectedClient && (
                <Text style={styles.selectedHint}>Selected: {selectedClient.full_name}</Text>
              )}
              <Text style={styles.label}>Amount (₦)</Text>
              <TextInput
                style={styles.input}
                value={assignAmount}
                onChangeText={setAssignAmount}
                keyboardType="decimal-pad"
                placeholder="5000"
                placeholderTextColor={colors.textTertiary}
              />
              <Text style={styles.label}>Note (optional)</Text>
              <TextInput
                style={styles.input}
                value={assignNote}
                onChangeText={setAssignNote}
                placeholder="Reason for this gift"
                placeholderTextColor={colors.textTertiary}
              />
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => setAssignModalOpen(false)}
                >
                  <Text style={styles.outlineBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, (submitting || !isSuperAdmin) && styles.disabled]}
                  onPress={assignGift}
                  disabled={submitting || !isSuperAdmin}
                >
                  <Text style={styles.primaryBtnText}>
                    {submitting ? 'Assigning…' : 'Assign gift'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  wrap: { gap: spacing.md },
  loading: { paddingVertical: spacing.xxl, alignItems: 'center' },
  infoBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: spacing.md,
  },
  infoTitle: { fontSize: fontSize.sm, fontWeight: '700', color: '#92400E', marginBottom: 4 },
  infoText: { fontSize: fontSize.sm, color: '#92400E', lineHeight: 20 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  outlineBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  outlineBtnText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  primaryBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.bookanizerOrange,
  },
  primaryBtnText: { fontSize: fontSize.sm, fontWeight: '600', color: '#fff' },
  disabled: { opacity: 0.5 },
  empty: { fontSize: fontSize.sm, color: colors.textSecondary, paddingVertical: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: fontSize.md, fontWeight: '600', color: colors.textPrimary },
  cardSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  cardAmount: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary, marginTop: 4 },
  statusPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    fontSize: 10,
    fontWeight: '600',
    overflow: 'hidden',
  },
  statusActive: { backgroundColor: '#DCFCE7', color: '#166534' },
  statusInactive: { backgroundColor: colors.divider, color: '#6B7280' },
  cardActions: { justifyContent: 'center', gap: spacing.sm },
  linkOrange: { fontSize: fontSize.sm, fontWeight: '600', color: colors.bookanizerOrange },
  linkMuted: { fontSize: fontSize.sm, color: colors.textSecondary },
  grantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  grantName: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  grantEmail: { fontSize: fontSize.xs, color: colors.textSecondary },
  grantAmounts: { alignItems: 'flex-end' },
  grantAmount: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
  grantRemain: { fontSize: fontSize.xs, color: colors.textSecondary },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    maxHeight: '88%',
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 4,
    marginTop: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    backgroundColor: colors.background,
  },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  results: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginTop: spacing.xs,
    maxHeight: 160,
  },
  resultItem: { padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  resultText: { fontSize: fontSize.sm, color: colors.textPrimary },
  selectedHint: { fontSize: fontSize.xs, color: '#166534', marginTop: 4 },
});
