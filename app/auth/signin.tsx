import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { adminApi } from '../../services/api';
import { Logo } from '../../components/shared/Logo';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type Mode = 'admin' | 'customer_service';

const RESEND_COOLDOWN_SEC = 60;

/**
 * Passwordless sign-in: enter email → we email a sign-in link + 6-digit
 * code → enter the code here. (Web admins click the link instead.)
 */
export default function SignInScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const { login } = useAuth();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: Mode = params.mode === 'customer_service' ? 'customer_service' : 'admin';

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const requestCode = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    setSubmitting(true);
    try {
      const result = await adminApi.requestMagicLink(email.trim());
      if (!result.success) {
        setError(result.message || 'Could not send the code. Please try again.');
        return;
      }
      setStep('code');
      setCode('');
      setCooldown(RESEND_COOLDOWN_SEC);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Could not send the code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const verifyCode = async () => {
    setError(null);
    if (code.trim().length < 6) {
      setError('Enter the 6-digit code from your email');
      return;
    }
    setSubmitting(true);
    try {
      const result = await adminApi.verifyMagicLink(email.trim(), code.trim());

      if (!result.success || !result.data) {
        setError(result.message || 'That code is invalid or has expired.');
        return;
      }

      const { admin, token } = result.data;

      // Mode gate: customer-service entry only allows support_admin role
      if (mode === 'customer_service' && admin.role !== 'support_admin') {
        setError('This account is not a customer service account. Use admin sign-in.');
        return;
      }
      if (mode === 'admin' && admin.role === 'support_admin') {
        setError('Customer service accounts must use the customer service sign-in.');
        return;
      }

      await login(admin, token);
      // Customer service agents get the focused support area, not the company dashboard.
      router.replace(
        admin.role === 'support_admin' ? '/(bookanizer)/support' : '/(admin)'
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not sign in. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = step === 'email' ? requestCode : verifyCode;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() => (step === 'code' ? setStep('email') : router.back())}
              style={styles.back}
            >
              <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <View style={styles.logoWrap}>
              <Logo size="lg" />
            </View>

            <View style={styles.form}>
              {step === 'email' ? (
                <>
                  <Text style={styles.hint}>
                    Enter your admin email and we&apos;ll send you a 6-digit sign-in code.
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    placeholder="Email Address"
                    placeholderTextColor={colors.textTertiary}
                    editable={!submitting}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.hint}>
                    We sent a 6-digit code to {email.trim()}. It expires in 15 minutes.
                  </Text>
                  <TextInput
                    style={[styles.input, styles.codeInput]}
                    value={code}
                    onChangeText={(v) => setCode(v.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="••••••"
                    placeholderTextColor={colors.textTertiary}
                    editable={!submitting}
                    autoFocus
                  />
                </>
              )}

              {error && <Text style={styles.error}>{error}</Text>}

              <TouchableOpacity
                style={[styles.button, submitting && styles.buttonDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.brandText} />
                ) : (
                  <Text style={styles.buttonText}>
                    {step === 'email' ? 'Email me a code' : 'Sign In'}
                  </Text>
                )}
              </TouchableOpacity>

              {step === 'code' && (
                <TouchableOpacity
                  onPress={requestCode}
                  disabled={submitting || cooldown > 0}
                  style={styles.resend}
                >
                  <Text style={[styles.resendText, (submitting || cooldown > 0) && styles.resendDisabled]}>
                    {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.footer}>© 2025  Western Innovation Technology Ltd.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    paddingTop: spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: { marginBottom: spacing.xxl },
  form: {
    width: '100%',
    gap: spacing.md,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontSize: fontSize.md,
    color: colors.textPrimary,
    backgroundColor: colors.background,
  },
  codeInput: {
    textAlign: 'center',
    fontSize: fontSize.xl,
    letterSpacing: 12,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.sm,
  },
  button: {
    marginTop: spacing.sm,
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: {
    color: colors.brandText,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  resend: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  resendText: {
    color: colors.brand,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  resendDisabled: { opacity: 0.5 },
  footer: {
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    marginTop: spacing.xl,
  },
});
