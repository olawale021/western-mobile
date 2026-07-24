import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Admin, STORAGE_KEYS } from '../types/global';

export class StorageService {
  // AsyncStorage methods for non-sensitive data
  static async setItem(key: string, value: any): Promise<void> {
    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(key, jsonValue);
  }

  static async getItem<T>(key: string): Promise<T | null> {
    try {
      const jsonValue = await AsyncStorage.getItem(key);
      return jsonValue != null ? JSON.parse(jsonValue) : null;
    } catch {
      return null;
    }
  }

  static async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
  }

  // SecureStore methods for sensitive data
  static async setSecureItem(key: string, value: string): Promise<void> {
    await SecureStore.setItemAsync(key, value);
  }

  static async getSecureItem(key: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  }

  static async deleteSecureItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // ignore
    }
  }

  // Admin profile
  static async storeUser(admin: Admin): Promise<void> {
    await this.setItem(STORAGE_KEYS.ADMIN_DATA, admin);
  }

  static async getUser(): Promise<Admin | null> {
    return await this.getItem<Admin>(STORAGE_KEYS.ADMIN_DATA);
  }

  static async removeUser(): Promise<void> {
    await this.removeItem(STORAGE_KEYS.ADMIN_DATA);
  }

  // Token methods (kept identical to bookanizer-mobile so api.ts interceptors work unchanged)
  static async storeAuthToken(token: string): Promise<void> {
    await this.setSecureItem(STORAGE_KEYS.AUTH_TOKEN, token);
  }

  static async getAuthToken(): Promise<string | null> {
    return await this.getSecureItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  static async removeAuthToken(): Promise<void> {
    await this.deleteSecureItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  static async storeRefreshToken(token: string): Promise<void> {
    await this.setSecureItem(STORAGE_KEYS.REFRESH_TOKEN, token);
  }

  static async getRefreshToken(): Promise<string | null> {
    return await this.getSecureItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  static async removeRefreshToken(): Promise<void> {
    await this.deleteSecureItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  static async clearAllData(): Promise<void> {
    await Promise.all([
      this.removeUser(),
      this.removeAuthToken(),
      this.removeRefreshToken(),
    ]);
  }
}
