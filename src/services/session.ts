import { Platform } from 'react-native';

import { DEMO_CREDENTIALS } from '@/lib/validation';
import { secureStorage, secureStorageKeys } from '@/services/secure-storage';

/**
 * Auth contracts used by the app. "backend" mode calls real /api/v1/auth endpoints.
 * "mock" mode is a local dev-only fallback (no real backend).
 */

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthSession {
  accessToken: string;
  expiresAt: string; // ISO timestamp
}

export interface AuthSessionResult {
  user: AuthUser;
  session: AuthSession;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  acceptedTerms: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
  deviceId?: string;
}

export interface RefreshRequest {
  /** Mobile/native only. Web should use HttpOnly cookie via credentials: 'include'. */
  refreshToken?: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface SessionApi {
  register(input: RegisterRequest): Promise<AuthSessionResult>;
  login(input: LoginRequest): Promise<AuthSessionResult>;
  refresh(input?: RefreshRequest): Promise<AuthSessionResult>;
  logout(): Promise<void>;
  forgotPassword(input: ForgotPasswordRequest): Promise<{ message: string }>;
  resetPassword(input: ResetPasswordRequest): Promise<{ message: string }>;
  me(accessToken: string): Promise<{ user: AuthUser }>;
}

const DEFAULT_API_BASE = 'http://10.0.2.2:8080/api/v1';
function getApiBase() {
  return (process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE).replace(/\/$/, '');
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.message === 'string' && data.message) return data.message;
    if (typeof data?.detail === 'string' && data.detail) return data.detail;
  } catch {}
  return `Request failed (${res.status})`;
}

function mapAuthResponse(data: any): AuthSessionResult {
  const expiresIn = Number(data?.accessTokenExpiresInSeconds ?? 900);
  return {
    user: {
      id: String(data?.user?.id ?? ''),
      email: String(data?.user?.email ?? ''),
      displayName: String(data?.user?.displayName ?? data?.user?.fullName ?? ''),
    },
    session: {
      accessToken: String(data?.accessToken ?? ''),
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    },
  };
}

export function createBackendSessionApi(): SessionApi {
  const base = getApiBase();
  async function post<T>(path: string, body: unknown, token?: string): Promise<T> {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await readErrorMessage(res));
    return (await res.json()) as T;
  }
  async function get<T>(path: string, token: string): Promise<T> {
    const res = await fetch(`${base}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readErrorMessage(res));
    return (await res.json()) as T;
  }

  return {
    async register(input) {
      if (!input.acceptedTerms) throw new Error('Terms must be accepted.');
      const data = await post<any>('/auth/register', {
        email: input.email,
        password: input.password,
        fullName: input.displayName,
      });
      if (data?.refreshToken) await secureStorage.setItem(secureStorageKeys.refreshToken, data.refreshToken);
      return mapAuthResponse(data);
    },
    async login(input) {
      const data = await post<any>('/auth/login', { email: input.email, password: input.password });
      if (data?.refreshToken) await secureStorage.setItem(secureStorageKeys.refreshToken, data.refreshToken);
      return mapAuthResponse(data);
    },
    async refresh() {
      const refreshToken = await secureStorage.getItem(secureStorageKeys.refreshToken);
      if (!refreshToken) throw new Error('No refresh session.');
      const data = await post<any>('/auth/refresh', { refreshToken });
      if (data?.refreshToken) await secureStorage.setItem(secureStorageKeys.refreshToken, data.refreshToken);
      return mapAuthResponse(data);
    },
    async logout() {
      const refreshToken = await secureStorage.getItem(secureStorageKeys.refreshToken);
      try {
        if (refreshToken) await post<any>('/auth/logout', { refreshToken });
      } finally {
        await secureStorage.deleteItem(secureStorageKeys.refreshToken);
      }
    },
    async forgotPassword(input) {
      return post<{ message: string }>('/auth/forgot-password', { email: input.email });
    },
    async resetPassword(input) {
      return post<{ message: string }>('/auth/reset-password', { token: input.token, newPassword: input.newPassword });
    },
    async me(accessToken) {
      const user = await get<any>('/users/me', accessToken);
      return { user: { id: String(user.id), email: String(user.email), displayName: String(user.displayName ?? user.fullName ?? '') } };
    },
  };
}

/**
 * DEV-ONLY local mock. Keeps access token in memory and refresh token via the
 * secure-storage abstraction (SecureStore on native, memory-only on web).
 * Never persists sensitive tokens to localStorage/sessionStorage.
 */
export function createMockSessionApi(): SessionApi {
  let currentUser: AuthUser | null = null;
  let accessToken: string | null = null;
  let accessExpiresAt: string | null = null;

  const nowPlusMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  const makeToken = (prefix: string) => `${prefix}.${Math.random().toString(36).slice(2)}.${Date.now()}`;

  const accounts = new Map<string, { displayName: string; password: string }>([
    [DEMO_CREDENTIALS.email.toLowerCase(), { displayName: 'Zain Alam', password: DEMO_CREDENTIALS.password }],
  ]);

  const formatDisplayName = (email: string) => {
    const local = (email.split('@')[0] ?? 'User').replace(/[._-]+/g, ' ').trim();
    if (!local) return 'Personal AI OS User';
    return local.split(/\s+/).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
  };

  const ensureSession = (email: string, displayName: string): AuthSessionResult => {
    currentUser = { id: 'local-user', email: email.trim().toLowerCase(), displayName: displayName.trim() || 'Personal AI OS User' };
    accessToken = makeToken('access');
    accessExpiresAt = nowPlusMinutes(30);
    return { user: currentUser, session: { accessToken, expiresAt: accessExpiresAt } };
  };

  return {
    async register(input) {
      if (!input.acceptedTerms) throw new Error('Terms must be accepted.');
      const email = input.email.trim().toLowerCase();
      if (!email || !input.password.trim()) throw new Error('Email and password are required.');
      if (accounts.has(email)) throw new Error('An account with this email already exists. Please sign in.');
      accounts.set(email, { displayName: input.displayName.trim() || formatDisplayName(email), password: input.password });
      const result = ensureSession(email, input.displayName);
      await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
      return result;
    },
    async login(input) {
      const email = input.email.trim().toLowerCase();
      if (!email || !input.password.trim()) throw new Error('Email and password are required.');
      const account = accounts.get(email);
      if (account) {
        if (account.password !== input.password) throw new Error('Incorrect email or password.');
        const result = ensureSession(email, account.displayName);
        await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
        return result;
      }
      if (input.password.length < 8) throw new Error('Incorrect email or password.');
      const displayName = formatDisplayName(email);
      accounts.set(email, { displayName, password: input.password });
      const result = ensureSession(email, displayName);
      await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
      return result;
    },
    async refresh() {
      const refreshToken = await secureStorage.getItem(secureStorageKeys.refreshToken);
      if (!refreshToken) throw new Error('No refresh session.');
      if (!currentUser) currentUser = { id: 'local-user', email: 'local@personal-ai-os.dev', displayName: 'Personal AI OS User' };
      accessToken = makeToken('access');
      accessExpiresAt = nowPlusMinutes(30);
      await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
      return { user: currentUser, session: { accessToken, expiresAt: accessExpiresAt } };
    },
    async logout() {
      currentUser = null; accessToken = null; accessExpiresAt = null;
      await secureStorage.deleteItem(secureStorageKeys.refreshToken);
    },
    async forgotPassword() { return { message: 'If an account exists, a reset link will be sent.' }; },
    async resetPassword(input) {
      if (!input.token.trim() || input.newPassword.length < 8) throw new Error('Reset token and a valid new password are required.');
      await secureStorage.deleteItem(secureStorageKeys.refreshToken);
      return { message: 'Password updated. Please sign in.' };
    },
    async me(token) {
      if (!token || token !== accessToken || !currentUser) throw new Error('Session is not valid.');
      return { user: currentUser };
    },
  };
}

export type SessionMode = 'mock' | 'backend';

export function getSessionMode(): SessionMode {
  return process.env.EXPO_PUBLIC_AUTH_MODE === 'backend' ? 'backend' : 'mock';
}

export const sessionApi: SessionApi =
  getSessionMode() === 'backend' ? createBackendSessionApi() : createMockSessionApi();

export const sessionPlatform = {
  os: Platform.OS,
  supportsPersistentSecrets: secureStorage.supportsPersistentSecrets(),
};
