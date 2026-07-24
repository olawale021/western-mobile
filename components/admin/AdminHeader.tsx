import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import type { DrawerNavigationProp } from '@react-navigation/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { adminApi } from '../../services/api';
import type { AppColors } from '../../constants/themes';
import { fontSize, radius, spacing } from '../../constants/theme';
import { useThemedStyles } from '../../hooks/useThemedStyles';

interface AdminHeaderProps {
  showSearch?: boolean;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({ showSearch = false }) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { admin, isAuthenticated } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [unread, setUnread] = useState(0);
  const isMountedRef = useRef(true);

  const fetchUnread = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.getSidebarCounts();
      if (res?.success && res.data && isMountedRef.current) {
        setUnread(res.data.unreadAdminNotifications || 0);
      }
    } catch {
      // Non-critical — bell badge silently shows nothing on error.
    }
  }, [isAuthenticated]);

  useEffect(() => {
    isMountedRef.current = true;
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') fetchUnread();
    });
    return () => {
      isMountedRef.current = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [fetchUnread]);

  const initials = admin?.name
    ? admin.name
        .split(' ')
        .map((s) => s[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'A';

  const openDrawer = () => {
    (navigation as unknown as DrawerNavigationProp<any>).openDrawer?.();
  };

  const openInbox = () => {
    router.push('/(bookanizer)/notifications-inbox');
  };

  const themeIcon = isDark ? 'sunny-outline' : 'moon-outline';
  const themeA11y = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  const themeToggle = (
    <TouchableOpacity
      onPress={toggleTheme}
      style={styles.iconButton}
      hitSlop={8}
      accessibilityLabel={themeA11y}
      accessibilityRole="button"
    >
      <Ionicons name={themeIcon} size={22} color={colors.textPrimary} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.xs }]}>
      <TouchableOpacity onPress={openDrawer} style={styles.iconButton} hitSlop={8}>
        <Ionicons name="menu" size={24} color={colors.textPrimary} />
      </TouchableOpacity>

      {showSearch ? (
        <View style={styles.searchWrap}>
          <Ionicons
            name="search"
            size={18}
            color={colors.textSecondary}
            style={styles.searchIcon}
          />
          <TextInput
            placeholder="Search..."
            placeholderTextColor={colors.textTertiary}
            style={styles.searchInput}
          />
        </View>
      ) : (
        <View style={styles.centerSpacer}>{themeToggle}</View>
      )}

      {showSearch ? themeToggle : null}

      <TouchableOpacity
        style={styles.iconButton}
        hitSlop={8}
        onPress={openInbox}
        accessibilityLabel={
          unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
        }
      >
        <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : null}
      </TouchableOpacity>

      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.xs,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: spacing.sm,
    },
    centerSpacer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconButton: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    badge: {
      position: 'absolute',
      top: 4,
      right: 4,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 4,
      backgroundColor: colors.bookanizerOrange,
      borderWidth: 2,
      borderColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      color: colors.textInverse,
      fontSize: 10,
      fontWeight: '700',
    },
    searchWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.divider,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
    },
    searchIcon: { marginRight: spacing.xs },
    searchInput: {
      flex: 1,
      paddingVertical: spacing.sm,
      fontSize: fontSize.sm,
      color: colors.textPrimary,
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.iconBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: colors.textInverse,
      fontWeight: '600',
      fontSize: fontSize.sm,
    },
  });
