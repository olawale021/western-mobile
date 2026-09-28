import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DrawerContentScrollView, DrawerContentComponentProps } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { Logo } from '../shared/Logo';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface MenuItem {
  name: string;
  label: string;
  icon: IoniconName;
}

const menuItems: MenuItem[] = [
  { name: 'index', label: 'Dashboard', icon: 'document-text-outline' },
  { name: 'products', label: 'Products', icon: 'cube-outline' },
  { name: 'users', label: 'Users', icon: 'people-outline' },
  { name: 'reports', label: 'Report/Insights', icon: 'pie-chart-outline' },
  { name: 'tools', label: 'Tools', icon: 'construct-outline' },
  { name: 'settings', label: 'Settings', icon: 'settings-outline' },
];

export const DrawerContent: React.FC<DrawerContentComponentProps> = (props) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const { logout } = useAuth();
  const insets = useSafeAreaInsets();

  const activeRouteName = props.state.routes[props.state.index]?.name;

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

  const navigateTo = (routeName: string) => {

    props.navigation.closeDrawer();
    if (routeName === 'index') {
      router.push('/(admin)');
    } else {
      router.push(`/(admin)/${routeName}` as any);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.topArea, { paddingTop: insets.top + spacing.sm }]}>
        <Logo size="drawer" align="left" />
      </View>

      <DrawerContentScrollView
        {...props}
        scrollEnabled={true}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {menuItems.map((item) => {
          const active = item.name === activeRouteName;
          return (
            <TouchableOpacity
              key={item.name}
              style={[styles.item, active && styles.itemActive]}
              onPress={() => navigateTo(item.name)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={item.icon}
                size={22}
                color={active ? colors.brandText : colors.textPrimary}
              />
              <Text style={[styles.itemLabel, active && styles.itemLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </DrawerContentScrollView>

      <TouchableOpacity
        style={[styles.logout, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}
        onPress={handleLogout}
        activeOpacity={0.7}
      >
        <Ionicons name="log-out-outline" size={22} color={colors.textPrimary} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.sidebar,
  },
  topArea: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  scroll: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    marginHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  itemActive: {
    backgroundColor: colors.brand,
  },
  itemLabel: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  itemLabelActive: {
    color: colors.brandText,
    fontWeight: '700',
  },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  logoutText: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
    fontWeight: '500',
  },
});
