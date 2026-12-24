import { Platform } from 'react-native';
import { getRuntimeApiBaseUrl } from '@/services/backend-config';

/**
 * Central runtime configuration for the backend API.
 *
 * Base URL precedence:
 * 1. Runtime URL configured in-app (secure storage) — supports deployment handover without rebuild.
 * 2. EXPO_PUBLIC_API_BASE_URL (optional build-time preconfiguration).
 * 3. Development-only platform defaults when no URL is configured:
 *    - web / iOS simulator: http://localhost:8080/api/v1
 *    - Android emulator:    http://10.0.2.2:8080/api/v1
 *
 * Release builds require an HTTPS, non-loopback backend URL. If no URL is
 * configured, the app shows a backend configuration state instead of using
 * localhost/fake responses.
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

function normalizeConfigured(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimTrailingSlashes(trimmed) : null;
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
      'Backend URL is required. Enter your deployed HTTPS API base URL (example: https://api.example.com/api/v1).'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error('Backend URL must be a valid absolute URL (example: https://api.example.com/api/v1).');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Backend URL must use https:// in release builds.');
  }

  if (!parsed.hostname || FORBIDDEN_RELEASE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('Backend URL must target a reachable non-loopback production host.');
  }

  return trimTrailingSlashes(configured);
}

export function getBuildTimeApiBaseUrl(): string | null {
  return normalizeConfigured(process.env.EXPO_PUBLIC_API_BASE_URL);
}

export function getConfiguredApiBaseUrl(): string | null {
  const runtime = normalizeConfigured(getRuntimeApiBaseUrl());
  if (runtime) return runtime;
  const buildTime = getBuildTimeApiBaseUrl();
  if (buildTime) return buildTime;
  return null;
}

export function isBackendApiConfigured(): boolean {
  if (isDevRuntime()) return true;
  const configured = getConfiguredApiBaseUrl();
  if (!configured) return false;
  try {
    validateReleaseApiBaseUrl(configured);
    return true;
  } catch {
    return false;
  }
}

export function getApiBaseUrl(): string {
  const configured = getConfiguredApiBaseUrl();
  if (isDevRuntime()) {
    return configured ?? getPlatformApiBaseUrl();
  }
  return validateReleaseApiBaseUrl(configured ?? '');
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
