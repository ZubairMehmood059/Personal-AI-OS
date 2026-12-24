import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'paios.backend.apiBaseUrl';

let runtimeApiBaseUrl: string | null = null;
let loaded = false;
const memoryStore = new Map<string, string>();

function normalize(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim().replace(/\/+$/, '');
  return trimmed ? trimmed : null;
}

export function getRuntimeApiBaseUrl(): string | null {
  return runtimeApiBaseUrl;
}

export function hasRuntimeApiBaseUrl(): boolean {
  return !!runtimeApiBaseUrl;
}

export function isBackendConfigLoaded(): boolean {
  return loaded;
}

export async function loadRuntimeApiBaseUrl(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      runtimeApiBaseUrl = normalize(memoryStore.get(KEY) ?? null);
    } else {
      runtimeApiBaseUrl = normalize(await SecureStore.getItemAsync(KEY));
    }
  } catch {
    runtimeApiBaseUrl = null;
  } finally {
    loaded = true;
  }
  return runtimeApiBaseUrl;
}

export async function setRuntimeApiBaseUrl(url: string): Promise<string> {
  const normalized = normalize(url);
  if (!normalized) throw new Error('Backend URL is required.');
  if (Platform.OS === 'web') {
    memoryStore.set(KEY, normalized);
  } else {
    await SecureStore.setItemAsync(KEY, normalized);
  }
  runtimeApiBaseUrl = normalized;
  loaded = true;
  return normalized;
}

export async function clearRuntimeApiBaseUrl(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      memoryStore.delete(KEY);
    } else {
      await SecureStore.deleteItemAsync(KEY);
    }
  } finally {
    runtimeApiBaseUrl = null;
    loaded = true;
  }
}
