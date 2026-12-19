import { Platform } from 'react-native';

/**
 * Central runtime configuration for the backend API.
 *
 * Base URL precedence:
 * 1. EXPO_PUBLIC_API_BASE_URL (required for physical devices / custom hosts)
 * 2. Platform default:
 *    - web / iOS simulator: http://localhost:8080/api/v1
 *    - Android emulator:    http://10.0.2.2:8080/api/v1
 */

const DEFAULT_TIMEOUT_MS = 15_000;
const MIN_TIMEOUT_MS = 1_000;

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

function isDevRuntime(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

export function getPlatformApiBaseUrl(): string {
  if (Platform.OS === 'android') return 'http://10.0.2.2:8080/api/v1';
  // Web and iOS simulator both reach the host machine through localhost.
  return 'http://localhost:8080/api/v1';
}

export function getApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim();
  if (configured) return trimTrailingSlashes(configured);
  return getPlatformApiBaseUrl();
}

export function getApiTimeoutMs(): number {
  const configured = Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS);
  if (Number.isFinite(configured) && configured >= MIN_TIMEOUT_MS) {
    return configured;
  }
  return DEFAULT_TIMEOUT_MS;
}

export type AuthMode = 'backend' | 'mock';

/**
 * Backend mode is the default in every build. The local mock adapter is a
 * developer-only preview and is never selectable in production builds.
 */
export function getAuthMode(): AuthMode {
  return isDevRuntime() && process.env.EXPO_PUBLIC_AUTH_MODE === 'mock' ? 'mock' : 'backend';
}

export function isMockAuthEnabled(): boolean {
  return getAuthMode() === 'mock';
}

export function isDevRuntimeEnabled(): boolean {
  return isDevRuntime();
}
