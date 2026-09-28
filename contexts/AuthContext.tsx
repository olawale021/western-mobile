import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { adminApi, authEvents } from '../services/api';
import { pushNotificationSetup } from '../services/pushNotificationSetup';
import { Admin, AdminRole } from '../types/global';
import { StorageService } from '../utils/storage';

interface AuthContextType {
  admin: Admin | null;
  isAuthenticated: boolean;
  userType: 'admin' | null;
  role: AdminRole | null;
  isSuperAdmin: boolean;
  isSupportAdmin: boolean;
  isProductAdmin: boolean;
  isLoading: boolean;
  authError: string | null;
  isAuthenticating: boolean;

  login: (admin: Omit<Admin, 'userType'>, token: string) => Promise<void>;
  logout: () => Promise<void>;
  updateAdmin: (updated: Partial<Admin>) => Promise<void>;
  restoreSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);

  const isAuthenticated = admin !== null;
  const userType = admin?.userType ?? null;
  const role = admin?.role ?? null;
  const isSuperAdmin = role === 'super_admin';
  const isSupportAdmin = role === 'support_admin';
  const isProductAdmin = role === 'product_admin';

  useEffect(() => {
    if (!hasInitialized) {
      setHasInitialized(true);
      initializeAuth();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInitialized]);

  // Refresh auth when app comes to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active' && admin) {
        restoreSession();
      }
    });

    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin]);

  // Subscribe to global logout events from api interceptors
  useEffect(() => {
    authEvents.onLogout(() => {
      setAdmin(null);
    });
    return () => authEvents.offLogout();
  }, []);

  const initializeAuth = async () => {
    try {
      setIsLoading(true);

      // Set up notification listeners early so cold-start taps still navigate.
      // Server registration inside initialize() is skipped until there is an auth token.
      try {
        await pushNotificationSetup.initialize();
      } catch (error) {
        console.error('Push notification init error:', error);
      }

      await restoreSession();
    } catch (error) {
      console.error('Auth init error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const restoreSession = async () => {
    try {
      const token = await StorageService.getAuthToken();
      if (!token) {
        setAdmin(null);
        return;
      }

      const result = await adminApi.verifyToken(token);
      if (result.success && result.data?.admin) {
        const next: Admin = { ...result.data.admin, userType: 'admin' };
        await StorageService.storeUser(next);
        setAdmin(next);
      } else {
        await StorageService.clearAllData();
        setAdmin(null);
      }
    } catch (error) {
      // Network error: keep cached admin if we have one, else null
      const cached = await StorageService.getUser();
      setAdmin(cached);
    }
  };

  const login = async (adminUser: Omit<Admin, 'userType'>, token: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const next: Admin = { ...adminUser, userType: 'admin' };
      await Promise.all([
        StorageService.storeAuthToken(token),
        StorageService.storeUser(next),
      ]);
      setAdmin(next);

      // Register this device's push token now that we have an auth header.
      pushNotificationSetup.registerForUser(next.admin_id).catch(err => {
        console.error('Push notification registration after login failed:', err);
      });
    } catch (error: any) {
      setAuthError(error?.message || 'Failed to save session');
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  };

  const logout = async () => {
    try {
      // Deactivate this device's push token BEFORE clearing the auth header.
      try {
        await pushNotificationSetup.clearForUser();
      } catch {
        // best-effort
      }

      try {
        await adminApi.logout();
      } catch {
        // Server logout is best-effort; always clear local state
      }
    } finally {
      await StorageService.clearAllData();
      setAdmin(null);
    }
  };

  const updateAdmin = async (updated: Partial<Admin>) => {
    if (!admin) return;
    const next: Admin = { ...admin, ...updated, userType: 'admin' };
    await StorageService.storeUser(next);
    setAdmin(next);
  };

  const value: AuthContextType = {
    admin,
    isAuthenticated,
    userType,
    role,
    isSuperAdmin,
    isSupportAdmin,
    isProductAdmin,
    isLoading,
    authError,
    isAuthenticating,
    login,
    logout,
    updateAdmin,
    restoreSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
