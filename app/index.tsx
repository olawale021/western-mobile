import React, { useEffect } from 'react';
import { router } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { SplashScreen } from '../components/shared/SplashScreen';

export default function IndexScreen() {
  const { admin, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    const timer = setTimeout(() => {
      if (admin && admin.userType === 'admin') {
        router.replace(
          admin.role === 'support_admin' ? '/(bookanizer)/support' : '/(admin)'
        );
      } else {
        router.replace('/auth/welcome');
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [admin, isLoading]);

  return <SplashScreen />;
}
