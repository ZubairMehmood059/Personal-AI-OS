import { Platform } from 'react-native';

/**
 * Central runtime configuration for the backend API.
 *
 * Base URL precedence:
 * 1. EXPO_PUBLIC_API_BASE_URL (required for release builds)
 * 2. Development-only platform defaults when no URL is configured:
 *    - web / iOS simulator: http://localhost:8080/api/v1
 *    - Android emulator:    http://10.0.2.2:8080/api/v1
 *
 * Release builds must provide an HTTPS EXPO_PUBLIC_API_BASE_URL. The build
 * fails during Android release configuration when it is missing or invalid,
 * and this module also refuses to fall back to localhost/emulator in release.
 */

const DEFAULT_TIMEOUT_MS = 15_000;
const MIN_TIMEOUT_MS = 1_000;

const FORBIDDEN_RELEASE_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '10.0.2.2',
  '::1',
  '[::1]',
]);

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

export function validateReleaseApiBaseUrl(value: string): string {
  const configured = value.trim();
  if (!configured) {
    throw new Error(
      'Release configuration error: EXPO_PUBLIC_API_BASE_URL is required and must be an HTTPS URL.'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error(
      'Release configuration error: EXPO_PUBLIC_API_BASE_URL must be a valid absolute URL.'
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(
      'Release configuration error: EXPO_PUBLIC_API_BASE_URL must use https:// in release builds.'
    );
  }

  if (!parsed.hostname || FORBIDDEN_RELEASE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(
      'Release configuration error: EXPO_PUBLIC_API_BASE_URL must target a reachable non-loopback production host.'
    );
  }

  return trimTrailingSlashes(configured);
}

export function getApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim();
  if (isDevRuntime()) {
    if (configured) return trimTrailingSlashes(configured);
    return getPlatformApiBaseUrl();
  }
  return validateReleaseApiBaseUrl(configured);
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
