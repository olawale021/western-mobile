import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { adminApi } from '../../services/api';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { admin, logout, updateAdmin, role } = useAuth();

  const [name, setName] = useState(admin?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveProfile = async () => {
    if (!name.trim()) return;
    setSavingProfile(true);
    setMessage(null);
    try {
      const result = await adminApi.updateProfile({ name: name.trim() });
      if (result.success && result.data?.admin) {
        await updateAdmin(result.data.admin);
        setMessage({ type: 'success', text: 'Profile updated' });
      } else {
        setMessage({ type: 'error', text: result.message || 'Failed to update profile' });
      }
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Network error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      setMessage({ type: 'error', text: 'Both passwords are required' });
      return;
    }
    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: 'New password must be at least 6 characters' });
      return;
    }

    setSavingPassword(true);
    setMessage(null);
    try {
      const result = await adminApi.changePassword({ currentPassword, newPassword });
      if (result.success) {
        setMessage({ type: 'success', text: 'Password changed' });
        setCurrentPassword('');
        setNewPassword('');
      } else {
        setMessage({ type: 'error', text: result.message || 'Failed to change password' });
      }
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Network error',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {

    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/auth/welcome');
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <AdminHeader />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Settings</Text>

          <View style={styles.identityCard}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={28} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.identityName}>{admin?.name}</Text>
              <Text style={styles.identityEmail}>{admin?.email}</Text>
              {role && (
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{role.replace('_', ' ')}</Text>
                </View>
              )}
            </View>
          </View>

          {message && (
            <View
              style={[
                styles.banner,
                message.type === 'success' ? styles.bannerSuccess : styles.bannerError,
              ]}
            >
              <Text
                style={[
                  styles.bannerText,
                  message.type === 'success' ? styles.bannerTextSuccess : styles.bannerTextError,
                ]}
              >
                {message.text}
              </Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>Edit profile</Text>
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            editable={!savingProfile}
            placeholder="Your name"
            placeholderTextColor={colors.textTertiary}
          />
          <TouchableOpacity
            style={[styles.button, savingProfile && styles.buttonDisabled]}
            onPress={handleSaveProfile}
            disabled={savingProfile}
          >
            {savingProfile ? (
              <ActivityIndicator color={colors.brandText} />
            ) : (
              <Text style={styles.buttonText}>Save profile</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Change password</Text>
          <Text style={styles.label}>Current password</Text>
          <TextInput
            style={styles.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            editable={!savingPassword}
            placeholder="Current password"
            placeholderTextColor={colors.textTertiary}
          />
          <Text style={styles.label}>New password</Text>
          <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            editable={!savingPassword}
            placeholder="New password"
            placeholderTextColor={colors.textTertiary}
          />
          <TouchableOpacity
            style={[styles.button, savingPassword && styles.buttonDisabled]}
            onPress={handleChangePassword}
            disabled={savingPassword}
          >
            {savingPassword ? (
              <ActivityIndicator color={colors.brandText} />
            ) : (
              <Text style={styles.buttonText}>Change password</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={colors.danger} />
            <Text style={styles.logoutText}>Sign out</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityName: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  identityEmail: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brandLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    marginTop: spacing.sm,
  },
  rolePillText: {
    color: colors.textPrimary,
    fontSize: fontSize.xs,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  bannerSuccess: { backgroundColor: colors.successBg },
  bannerError: { backgroundColor: colors.dangerBg },
  bannerText: { fontSize: fontSize.sm },
  bannerTextSuccess: { color: colors.success },
  bannerTextError: { color: colors.danger },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    marginTop: spacing.xs,
  },
  button: {
    marginTop: spacing.lg,
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: colors.brandText, fontSize: fontSize.md, fontWeight: '700' },
  logoutButton: {
    marginTop: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  logoutText: { color: colors.danger, fontSize: fontSize.md, fontWeight: '600' },
});
