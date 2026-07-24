import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo } from '../../components/shared/Logo';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

export default function WelcomeScreen() {
  const styles = useThemedStyles(createStyles);

  const goSignIn = (mode: 'admin' | 'customer_service') => {
    router.push({ pathname: '/auth/signin', params: { mode } });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logoWrap}>
          <Logo size="lg" />
        </View>

        <View style={styles.buttonGroup}>
          <TouchableOpacity
            style={styles.button}
            onPress={() => goSignIn('admin')}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>Sign in as admin</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.button}
            onPress={() => goSignIn('customer_service')}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>Sign in as customer service</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.footer}>© 2025  Western Innovation Technology Ltd.</Text>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    marginBottom: spacing.xxl,
  },
  buttonGroup: {
    width: '100%',
    gap: spacing.md,
  },
  button: {
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.brandText,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    marginBottom: spacing.lg,
  },
});
