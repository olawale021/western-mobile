import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { authEvents } from '../../services/api';

// Listens for global logout events emitted by the api interceptor (e.g. 401 → refresh failed)
// and bounces the user back to signin.
export const SessionMonitor = () => {
  const router = useRouter();

  useEffect(() => {
    authEvents.onLogout(() => {
      router.replace('/auth/signin');
    });
    return () => authEvents.offLogout();
  }, [router]);

  return null;
};
