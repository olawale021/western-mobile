import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { adminApi } from '../../services/api';
import type { AppColors } from '../../constants/themes';
import { fontSize, radius, spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { useThemedStyles } from '../../hooks/useThemedStyles';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface SubItem {
  label: string;
  /** path segment under the parent, e.g. 'subscriptions' for /beauticians/subscriptions */
  path: string;
}

interface MenuItem {
  /** route name as registered in app/(bookanizer)/_layout.tsx */
  name: string;
  label: string;
  icon: IoniconName;
  /** url path used by usePathname matching, e.g. '/beauticians' */
  basePath: string;
  children?: SubItem[];
  /** When the index route only redirects, open this child directly from the drawer. */
  defaultChildPath?: string;
  /** Hide from non-super-admins (mirrors web sidebar gating). */
  superAdminOnly?: boolean;
}

const items: MenuItem[] = [
  { name: 'index', label: 'Dashboard', icon: 'document-text-outline', basePath: '/' },
  {
    name: 'beauticians',
    label: 'Beauticians',
    icon: 'cube-outline',
    basePath: '/beauticians',
    children: [{ label: 'Subscriptions', path: 'subscriptions' }, { label: 'Spotlight', path: 'spotlight' }],
  },
  { name: 'organizations', label: 'Organizations', icon: 'business-outline', basePath: '/organizations' },
  { name: 'users', label: 'Users', icon: 'people-outline', basePath: '/users' },
  { name: 'whatsapp', label: 'WhatsApp', icon: 'logo-whatsapp', basePath: '/whatsapp' },
  {
    name: 'kyc',
    label: 'KYC',
    icon: 'reader-outline',
    basePath: '/kyc',
    children: [{ label: 'Webhooks', path: 'webhooks' }],
  },
  { name: 'transactions', label: 'Transactions', icon: 'wallet-outline', basePath: '/transactions' },
  {
    name: 'payments',
    label: 'Payments',
    icon: 'card-outline',
    basePath: '/payments',
    defaultChildPath: 'webhooks',
    children: [{ label: 'Webhooks', path: 'webhooks' }],
  },
  { name: 'bookings', label: 'Bookings', icon: 'calendar-outline', basePath: '/bookings' },
  {
    name: 'booking-intents',
    label: 'Recover Booking',
    icon: 'refresh-circle-outline',
    basePath: '/booking-intents',
    superAdminOnly: true,
  },
  { name: 'reports', label: 'Reports/Insights', icon: 'pie-chart-outline', basePath: '/reports' },
  { name: 'website-analytics', label: 'Website Analytics', icon: 'bar-chart-outline', basePath: '/website-analytics' },
  { name: 'referrals', label: 'Referrals', icon: 'sync-outline', basePath: '/referrals' },
  { name: 'rewards', label: 'Rewards', icon: 'ribbon-outline', basePath: '/rewards' },
  { name: 'promotions', label: 'Promotions', icon: 'pricetag-outline', basePath: '/promotions' },
  {
    name: 'marketplace',
    label: 'Marketplace',
    icon: 'storefront-outline',
    basePath: '/marketplace',
    children: [
      { label: 'Disputes', path: 'disputes' },
      { label: 'Orders', path: 'orders' },
      { label: 'Products', path: 'products' },
      { label: 'Shops', path: 'shops' },
      { label: 'Sellers', path: 'sellers' },
      { label: 'Categories', path: 'categories' },
    ],
  },
  { name: 'notifications', label: 'Notifications', icon: 'notifications-outline', basePath: '/notifications' },
  { name: 'emails', label: 'Emails', icon: 'mail-outline', basePath: '/emails' },
  { name: 'support', label: 'Support Home', icon: 'help-buoy-outline', basePath: '/support' },
  { name: 'tickets', label: 'Email Tickets', icon: 'mail-open-outline', basePath: '/tickets' },
  { name: 'chats', label: 'Chat Sessions', icon: 'chatbubble-ellipses-outline', basePath: '/chats' },
  { name: 'logs', label: 'Logs', icon: 'list-outline', basePath: '/logs' },
  {
    name: 'security',
    label: 'System & Security',
    icon: 'shield-checkmark-outline',
    basePath: '/security',
    superAdminOnly: true,
  },
  {
    name: 'settings',
    label: 'Settings',
    icon: 'settings-outline',
    basePath: '/settings',
    superAdminOnly: true,
  },
];

export const BookanizerDrawerContent: React.FC<DrawerContentComponentProps> = (props) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { logout, isAuthenticated, isSuperAdmin, isSupportAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  // Support admins get their support tools plus read-only access to the
  // beautician, client, booking and transaction records they need for
  // handling tickets; everyone else sees the full menu (with System &
  // Security gated to super admins).
  const SUPPORT_ITEMS = [
    'support',
    'tickets',
    'chats',
    'marketplace',
    'beauticians',
    'users',
    'bookings',
    'transactions',
    'payments',
    'kyc',
    'logs',
    'security',
  ];
  const visibleItems = isSupportAdmin
    ? items.filter((it) => SUPPORT_ITEMS.includes(it.name))
    : items.filter((it) => !it.superAdminOnly || isSuperAdmin);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [counts, setCounts] = useState<{ chatSessions: number; emailTickets: number }>({
    chatSessions: 0,
    emailTickets: 0,
  });
  const isMountedRef = useRef(true);

  const fetchCounts = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.getSidebarCounts();
      if (res?.success && res.data && isMountedRef.current) {
        setCounts(res.data);
      }
    } catch {
      // Sidebar badges are non-critical — fail quietly.
    }
  }, [isAuthenticated]);

  useEffect(() => {
    isMountedRef.current = true;
    if (!isAuthenticated) {
      return () => {
        isMountedRef.current = false;
      };
    }

    fetchCounts();
    const interval = setInterval(fetchCounts, 30000);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') fetchCounts();
    });

    return () => {
      isMountedRef.current = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [isAuthenticated, fetchCounts]);

  const countByName: Record<string, number> = {
    tickets: counts.emailTickets,
    chats: counts.chatSessions,
  };

  // Auto-expand any parent whose child is currently active
  const childActive = useMemo(() => {
    const next: Record<string, boolean> = {};
    items.forEach((item) => {
      if (item.children?.length) {
        const onChild = item.children.some((c) =>
          pathname.startsWith(`${item.basePath}/${c.path}`)
        );
        if (onChild) next[item.name] = true;
      }
    });
    return next;
  }, [pathname]);

  useEffect(() => {
    setExpanded((prev) => ({ ...prev, ...childActive }));
  }, [childActive]);

  const isParentActive = (item: MenuItem) => {
    // Active when on parent base path itself (NOT a child route)
    if (item.basePath === '/') {
      return pathname === '/';
    }
    // Match parent only if not on a child route
    const onParent = pathname === item.basePath || pathname === `${item.basePath}/index`;
    if (!onParent) return false;
    if (!item.children?.length) return true;
    const onChild = item.children.some((c) =>
      pathname.startsWith(`${item.basePath}/${c.path}`)
    );
    return !onChild;
  };

  const isChildActive = (item: MenuItem, child: SubItem) => {
    return pathname.startsWith(`${item.basePath}/${child.path}`);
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

  const navigateTo = (path: string) => {
    props.navigation.closeDrawer();
    router.push(path as any);
  };

  return (
    <View style={styles.container}>
      {!isSupportAdmin && (
        <View style={[styles.topArea, { paddingTop: insets.top + spacing.sm }]}>
          <TouchableOpacity
            style={styles.backRow}
            onPress={() => {
              props.navigation.closeDrawer();
              router.replace('/(admin)');
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            <Text style={styles.backText}>Western Dashboard</Text>
          </TouchableOpacity>
        </View>
      )}

      <DrawerContentScrollView
        {...props}
        scrollEnabled={true}
        contentContainerStyle={[
          styles.scroll,
          isSupportAdmin && { paddingTop: insets.top + spacing.md },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {visibleItems.map((item) => {
          const parentActive = isParentActive(item);
          const isExpanded = expanded[item.name] ?? false;
          const hasChildren = !!item.children?.length;
          const badgeCount = countByName[item.name] || 0;

          return (
            <View key={item.name}>
              <TouchableOpacity
                style={[styles.item, parentActive && styles.itemActive]}
                onPress={() => {
                  if (hasChildren) {
                    setExpanded((prev) => ({ ...prev, [item.name]: !prev[item.name] }));
                  }
                  const path = item.defaultChildPath
                    ? `${item.basePath}/${item.defaultChildPath}`
                    : item.basePath === '/'
                    ? ''
                    : item.basePath;
                  navigateTo(`/(bookanizer)${path}`);
                }}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={parentActive ? colors.textInverse : colors.textPrimary}
                />
                <Text style={[styles.itemLabel, parentActive && styles.itemLabelActive]}>
                  {item.label}
                </Text>
                {badgeCount > 0 && (
                  <View
                    style={[
                      styles.badge,
                      parentActive ? styles.badgeOnActive : styles.badgeIdle,
                      { marginLeft: 'auto' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        parentActive ? styles.badgeTextOnActive : styles.badgeTextIdle,
                      ]}
                    >
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </Text>
                  </View>
                )}
                {hasChildren && (
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={parentActive ? colors.textInverse : colors.textTertiary}
                    style={badgeCount > 0 ? undefined : { marginLeft: 'auto' }}
                  />
                )}
              </TouchableOpacity>

              {hasChildren && isExpanded && (
                <View style={styles.submenu}>
                  {item.children!.map((child) => {
                    const active = isChildActive(item, child);
                    return (
                      <TouchableOpacity
                        key={child.path}
                        style={[styles.subItem, active && styles.subItemActive]}
                        onPress={() =>
                          navigateTo(`/(bookanizer)${item.basePath}/${child.path}`)
                        }
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[styles.subItemLabel, active && styles.subItemLabelActive]}
                        >
                          {child.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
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

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
  },
  topArea: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  backText: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
    fontWeight: '700',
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
    backgroundColor: colors.bookanizerOrange,
  },
  itemLabel: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  itemLabelActive: {
    color: colors.textInverse,
    fontWeight: '600',
  },
  submenu: {
    marginLeft: spacing.lg + spacing.sm,
    marginRight: spacing.sm,
    marginBottom: 4,
  },
  subItem: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  subItemActive: {
    backgroundColor: colors.bookanizerOrange,
  },
  subItemLabel: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  subItemLabelActive: {
    color: colors.textInverse,
    fontWeight: '600',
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
  badge: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIdle: {
    backgroundColor: colors.bookanizerOrange,
  },
  badgeOnActive: {
    backgroundColor: colors.textInverse,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextIdle: {
    color: colors.textInverse,
  },
  badgeTextOnActive: {
    color: colors.bookanizerOrange,
  },
  });
