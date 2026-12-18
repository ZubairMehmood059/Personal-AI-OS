import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Secure storage abstraction.
 *
 * Native (Android/iOS): expo-secure-store (Keychain/Keystore-backed).
 * Web: in-memory only. Sensitive tokens MUST NOT be persisted to localStorage
 * or sessionStorage.
 */

export type SecureStorageKey = 'paios.auth.refreshToken';

const memoryStore = new Map<SecureStorageKey, string>();

const webStorage = {
  async getItem(key: SecureStorageKey): Promise<string | null> {
    return memoryStore.get(key) ?? null;
  },
  async setItem(key: SecureStorageKey, value: string): Promise<void> {
    memoryStore.set(key, value);
  },
  async deleteItem(key: SecureStorageKey): Promise<void> {
    memoryStore.delete(key);
  },
};

const nativeStorage = {
  async getItem(key: SecureStorageKey): Promise<string | null> {
    return SecureStore.getItemAsync(key);
  },
  async setItem(key: SecureStorageKey, value: string): Promise<void> {
    await SecureStore.setItemAsync(key, value);
  },
  async deleteItem(key: SecureStorageKey): Promise<void> {
    await SecureStore.deleteItemAsync(key);
  },
};

const storage = Platform.OS === 'web' ? webStorage : nativeStorage;

export const secureStorage = {
  getItem: (key: SecureStorageKey) => storage.getItem(key),
  setItem: (key: SecureStorageKey, value: string) => storage.setItem(key, value),
  deleteItem: (key: SecureStorageKey) => storage.deleteItem(key),

  /**
   * Whether secrets can survive app restart on this platform.
   * Web intentionally returns false because we do not persist secrets to web storage.
   */
  supportsPersistentSecrets: (): boolean => Platform.OS !== 'web',
};

export const secureStorageKeys = {
  refreshToken: 'paios.auth.refreshToken' as const,
};
