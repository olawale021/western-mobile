import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { AdminScreen } from '../../components/admin/AdminScreen';
import { AdminUsersTable, AdminUserRow } from '../../components/admin/AdminUsersTable';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { adminApi } from '../../services/api';

type AdminRole = 'support_admin' | 'product_admin' | 'viewer' | 'super_admin';

const ROLE_OPTIONS: Array<{ value: AdminRole; label: string }> = [
  { value: 'support_admin', label: 'Support Agent' },
  { value: 'product_admin', label: 'Product Admin' },
  { value: 'viewer', label: 'Viewer' },
  { value: 'super_admin', label: 'Super Admin' },
];

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { isSuperAdmin } = useAuth();
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'support_admin' as AdminRole,
  });

  const [resetOpenFor, setResetOpenFor] = useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listAdminUsers();
      if (res.success) {
        const data = Array.isArray((res.data as any)?.admins)
          ? (res.data as any).admins
          : Array.isArray(res.data)
          ? (res.data as any)
          : [];
        setAdmins(data);
      } else {
        setError(res.message || 'Failed to load admins');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitCreate = async () => {
    setError(null);
    setSuccess(null);
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      setError('All fields are required.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setCreating(true);
    try {
      const res = await adminApi.createAdminUser({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      if (res.success) {
        setSuccess(`Admin "${form.name.trim()}" created successfully.`);
        setForm({ name: '', email: '', password: '', role: 'support_admin' });
        setCreateOpen(false);
        await load(true);
      } else {
        setError(res.message || 'Failed to create admin');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setCreating(false);
    }
  };

  const toggleStatus = async (admin: AdminUserRow) => {
    const next = !admin.is_active;
    Alert.alert(
      next ? 'Activate admin?' : 'Deactivate admin?',
      `Are you sure you want to ${next ? 'activate' : 'deactivate'} ${admin.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setError(null);
            setSuccess(null);
            const res = await adminApi.updateAdminUserStatus(admin.admin_id, next);
            if (res.success) {
              setSuccess(`${admin.name} ${next ? 'activated' : 'deactivated'}.`);
              await load(true);
            } else {
              setError(res.message || 'Failed to update status');
            }
          },
        },
      ]
    );
  };

  const submitResetPassword = async () => {
    if (!resetOpenFor) return;
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setResetting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await adminApi.resetAdminUserPassword(resetOpenFor.admin_id, newPassword);
      if (res.success) {
        setSuccess(`Password reset for ${resetOpenFor.name}.`);
        setResetOpenFor(null);
        setNewPassword('');
      } else {
        setError(res.message || 'Failed to reset password');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setResetting(false);
    }
  };

  const sortedAdmins = useMemo(
    () => [...admins].sort((a, b) => Number(b.is_active) - Number(a.is_active)),
    [admins]
  );

  if (!isSuperAdmin) {
    return (
      <AdminScreen>
        <View style={styles.center}>
          <Text style={styles.deniedTitle}>Access Denied</Text>
          <Text style={styles.deniedSub}>Only super admins can access settings.</Text>
        </View>
      </AdminScreen>
    );
  }

  return (
    <AdminScreen>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headingRow}>
          <View>
            <Text style={styles.title}>Settings</Text>
            <Text style={styles.subtitle}>Manage admin users and roles</Text>
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => setCreateOpen(true)}>
            <Text style={styles.primaryBtnText}>Add Admin</Text>
          </TouchableOpacity>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        {success ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{success}</Text>
          </View>
        ) : null}

        <AdminUsersTable
          data={sortedAdmins}
          loading={loading}
          onResetPassword={(admin) => {
            setResetOpenFor(admin);
            setNewPassword('');
          }}
          onToggleStatus={toggleStatus}
        />
      </ScrollView>

      <Modal visible={createOpen} transparent animationType="fade" onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create New Admin</Text>
            <TextInput
              placeholder="Full name"
              placeholderTextColor={colors.textTertiary}
              value={form.name}
              onChangeText={(v) => setForm((p) => ({ ...p, name: v }))}
              style={styles.input}
            />
            <TextInput
              placeholder="Email"
              placeholderTextColor={colors.textTertiary}
              value={form.email}
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={(v) => setForm((p) => ({ ...p, email: v }))}
              style={styles.input}
            />
            <TextInput
              placeholder="Password (min 8 chars)"
              placeholderTextColor={colors.textTertiary}
              value={form.password}
              secureTextEntry
              onChangeText={(v) => setForm((p) => ({ ...p, password: v }))}
              style={styles.input}
            />
            <View style={styles.roleRow}>
              {ROLE_OPTIONS.map((r) => (
                <TouchableOpacity
                  key={r.value}
                  style={[styles.roleChip, form.role === r.value && styles.roleChipActive]}
                  onPress={() => setForm((p) => ({ ...p, role: r.value }))}
                >
                  <Text style={[styles.roleChipText, form.role === r.value && styles.roleChipTextActive]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => setCreateOpen(false)}>
                <Text style={styles.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, creating && styles.disabledBtn]}
                onPress={submitCreate}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator color={colors.textInverse} />
                ) : (
                  <Text style={styles.primaryBtnText}>Create Admin</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!resetOpenFor}
        transparent
        animationType="fade"
        onRequestClose={() => setResetOpenFor(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Reset Password{resetOpenFor ? `: ${resetOpenFor.name}` : ''}
            </Text>
            <TextInput
              placeholder="New password (min 8 chars)"
              placeholderTextColor={colors.textTertiary}
              value={newPassword}
              secureTextEntry
              onChangeText={setNewPassword}
              style={styles.input}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => setResetOpenFor(null)}>
                <Text style={styles.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, resetting && styles.disabledBtn]}
                onPress={submitResetPassword}
                disabled={resetting}
              >
                {resetting ? (
                  <ActivityIndicator color={colors.textInverse} />
                ) : (
                  <Text style={styles.primaryBtnText}>Reset</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </AdminScreen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  deniedTitle: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary },
  deniedSub: { marginTop: 6, color: colors.textSecondary },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary },
  subtitle: { marginTop: 4, color: colors.textSecondary, fontSize: fontSize.sm },
  primaryBtn: {
    backgroundColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: colors.textInverse, fontWeight: '700', fontSize: fontSize.sm },
  outlineBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: colors.surface,
  },
  outlineBtnText: { color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  successBox: {
    backgroundColor: colors.successBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.success,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: fontSize.sm },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  modalTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    backgroundColor: colors.divider,
  },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  roleChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  roleChipActive: {
    borderColor: colors.bookanizerOrange,
    backgroundColor: colors.brandLight,
  },
  roleChipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  roleChipTextActive: { color: colors.bookanizerOrange },
  modalActions: { marginTop: 8, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  disabledBtn: { opacity: 0.7 },
});
