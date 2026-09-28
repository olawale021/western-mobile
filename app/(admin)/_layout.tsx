import React, { useEffect } from 'react';
import { Drawer } from 'expo-router/drawer';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DrawerContent } from '../../components/admin/DrawerContent';
import { SplashScreen } from '../../components/shared/SplashScreen';

export default function AdminLayout() {
  const { colors } = useTheme();

  const { isAuthenticated, isLoading, isSupportAdmin } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/auth/welcome');
    } else if (isSupportAdmin) {
      router.replace('/(bookanizer)/support');
    }
  }, [isAuthenticated, isLoading, isSupportAdmin]);

  if (isLoading || !isAuthenticated || isSupportAdmin) {
    return <SplashScreen />;
  }

  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: 260, backgroundColor: colors.sidebar },
        overlayColor: colors.overlay,
        swipeEdgeWidth: 40,
      }}
    >
      <Drawer.Screen name="index" options={{ title: 'Dashboard' }} />
      <Drawer.Screen name="products" options={{ title: 'Products' }} />
      <Drawer.Screen name="users" options={{ title: 'Users' }} />
      <Drawer.Screen name="reports" options={{ title: 'Report/Insights' }} />
      <Drawer.Screen name="tools" options={{ title: 'Tools' }} />
      <Drawer.Screen name="settings" options={{ title: 'Settings' }} />
    </Drawer>
  );
}
