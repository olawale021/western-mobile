import React, { useEffect } from 'react';
import { Drawer } from 'expo-router/drawer';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { BookanizerDrawerContent } from '../../components/admin/BookanizerDrawerContent';
import { SplashScreen } from '../../components/shared/SplashScreen';

function BookanizerDrawerNavigator() {
  const { colors } = useTheme();

  return (
    <Drawer
      drawerContent={(props) => <BookanizerDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: 280, backgroundColor: colors.surfaceMuted },
        overlayColor: colors.overlay,
        drawerActiveTintColor: colors.bookanizerOrange,
        drawerInactiveTintColor: colors.textPrimary,
      }}
    >
      <Drawer.Screen name="index" options={{ title: 'Dashboard' }} />
      <Drawer.Screen
        name="platform-fees"
        options={{ title: 'Platform Fees', drawerItemStyle: { display: 'none' } }}
      />
      <Drawer.Screen name="beauticians" options={{ title: 'Beauticians' }} />
      <Drawer.Screen name="organizations" options={{ title: 'Organizations' }} />
      <Drawer.Screen name="users" options={{ title: 'Users' }} />
      <Drawer.Screen name="whatsapp" options={{ title: 'WhatsApp' }} />
      <Drawer.Screen name="kyc" options={{ title: 'KYC' }} />
      <Drawer.Screen name="transactions" options={{ title: 'Transactions' }} />
      <Drawer.Screen name="payments" options={{ title: 'Payments' }} />
      <Drawer.Screen name="bookings" options={{ title: 'Bookings' }} />
      <Drawer.Screen name="booking-intents" options={{ title: 'Recover Booking' }} />
      <Drawer.Screen name="reports" options={{ title: 'Reports/Insights' }} />
      <Drawer.Screen name="website-analytics" options={{ title: 'Website Analytics' }} />
      <Drawer.Screen name="referrals" options={{ title: 'Referrals' }} />
      <Drawer.Screen name="rewards" options={{ title: 'Rewards' }} />
      <Drawer.Screen name="promotions" options={{ title: 'Promotions' }} />
      <Drawer.Screen name="marketplace" options={{ title: 'Marketplace' }} />
      <Drawer.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Drawer.Screen
        name="notifications-inbox"
        options={{ title: 'Notifications', drawerItemStyle: { display: 'none' } }}
      />
      <Drawer.Screen name="emails" options={{ title: 'Emails' }} />
      <Drawer.Screen name="support" options={{ title: 'Support Home' }} />
      <Drawer.Screen name="tickets" options={{ title: 'Email Tickets' }} />
      <Drawer.Screen name="chats" options={{ title: 'Chat Sessions' }} />
      <Drawer.Screen name="logs" options={{ title: 'Logs' }} />
      <Drawer.Screen name="audit-logs" options={{ title: 'Audit Logs' }} />
      <Drawer.Screen name="security" options={{ title: 'System & Security' }} />
      <Drawer.Screen name="settings" options={{ title: 'Settings' }} />
    </Drawer>
  );
}

export default function BookanizerLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/auth/welcome');
    }
  }, [isAuthenticated, isLoading]);

  if (isLoading || !isAuthenticated) {
    return <SplashScreen />;
  }

  return <BookanizerDrawerNavigator />;
}
