import { Platform } from 'react-native';

import { apiRequest, publicRequest, refreshSession } from '@/api/client';
import { getAuthMode, getApiBaseUrl, getConfiguredApiBaseUrl } from '@/api/config';
import type {
  AuthResponseDto,
  AuthUserDto,
  MessageResponseDto,
} from '@/api/contracts';
import { ApiError, isUnauthorizedLike } from '@/api/errors';
import { DEMO_CREDENTIALS } from '@/lib/validation';
import { secureStorage, secureStorageKeys } from '@/services/secure-storage';

/**
 * Auth contracts used by the app. Backend mode calls the real `/api/v1/auth`
 * endpoints through the shared API client. Mock mode is an explicit,
 * developer-only preview and is ignored in production builds.
 */

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified?: boolean;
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
  refreshToken?: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface GoogleSignInRequest {
  idToken: string;
}

export interface SessionApi {
  register(input: RegisterRequest): Promise<AuthSessionResult>;
  login(input: LoginRequest): Promise<AuthSessionResult>;
  refresh(): Promise<AuthSessionResult>;
  logout(): Promise<void>;
  forgotPassword(input: ForgotPasswordRequest): Promise<{ message: string }>;
  resetPassword(input: ResetPasswordRequest): Promise<{ message: string }>;
  googleSignIn(input: GoogleSignInRequest): Promise<AuthSessionResult>;
  me(accessToken: string): Promise<{ user: AuthUser }>;
}

function mapUser(user: AuthUserDto | null | undefined): AuthUser {
  return {
    id: String(user?.id ?? ''),
    email: String(user?.email ?? ''),
    displayName: String(user?.displayName ?? ''),
    emailVerified: Boolean(user?.emailVerified),
  };
}

function mapAuthResponse(data: AuthResponseDto): AuthSessionResult {
  const expiresIn = Number(data.accessTokenExpiresInSeconds ?? 900);
  return {
    user: mapUser(data.user),
    session: {
      accessToken: String(data.accessToken ?? ''),
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    },
  };
}

async function persistRefreshToken(refreshToken: string): Promise<void> {
  if (refreshToken) {
    await secureStorage.setItem(secureStorageKeys.refreshToken, refreshToken);
  }
}

export function createBackendSessionApi(): SessionApi {
  return {
    async register(input) {
      if (!input.acceptedTerms) throw new Error('Terms must be accepted.');
      const data = await publicRequest<AuthResponseDto>('/auth/register', {
        method: 'POST',
        body: {
          email: input.email.trim(),
          password: input.password,
          fullName: input.displayName.trim(),
        },
      });
      if (!data?.accessToken || !data?.refreshToken) {
        throw new ApiError({
          status: 500,
          code: 'INVALID_AUTH_RESPONSE',
          message: 'The server returned an incomplete auth response.',
        });
      }
      await persistRefreshToken(data.refreshToken);
      return mapAuthResponse(data);
    },

    async login(input) {
      const data = await publicRequest<AuthResponseDto>('/auth/login', {
        method: 'POST',
        body: { email: input.email.trim(), password: input.password },
      });
      if (!data?.accessToken || !data?.refreshToken) {
        throw new ApiError({
          status: 500,
          code: 'INVALID_AUTH_RESPONSE',
          message: 'The server returned an incomplete auth response.',
        });
      }
      await persistRefreshToken(data.refreshToken);
      return mapAuthResponse(data);
    },

    async refresh() {
      const session = await refreshSession();
      return {
        user: mapUser(session.user),
        session: {
          accessToken: session.accessToken,
          expiresAt: new Date(
            Date.now() + Number(session.accessTokenExpiresInSeconds || 900) * 1000,
          ).toISOString(),
        },
      };
    },

    async logout() {
      const refreshToken = await secureStorage.getItem(secureStorageKeys.refreshToken);
      try {
        if (!refreshToken) return;
        try {
          await apiRequest<MessageResponseDto>('/auth/logout', {
            method: 'POST',
            body: { refreshToken },
            retryOnUnauthorized: false,
          });
        } catch (error) {
          if (!isUnauthorizedLike(error)) throw error;
          // The access token expired. Rotate once so the logout call can carry
          // a valid Bearer token, then revoke the newly rotated refresh token.
          const refreshed = await refreshSession();
          const latest =
            (await secureStorage.getItem(secureStorageKeys.refreshToken)) ??
            refreshed.refreshToken;
          if (latest) {
            await apiRequest<MessageResponseDto>('/auth/logout', {
              method: 'POST',
              body: { refreshToken: latest },
              retryOnUnauthorized: false,
            });
          }
        }
      } finally {
        await secureStorage.deleteItem(secureStorageKeys.refreshToken);
      }
    },

    async forgotPassword(input) {
      return publicRequest<MessageResponseDto>('/auth/forgot-password', {
        method: 'POST',
        body: { email: input.email.trim() },
      });
    },

    async resetPassword(input) {
      return publicRequest<MessageResponseDto>('/auth/reset-password', {
        method: 'POST',
        body: { token: input.token, newPassword: input.newPassword },
      });
    },

    async googleSignIn(input) {
      const data = await publicRequest<AuthResponseDto>('/auth/google', {
        method: 'POST',
        body: { idToken: input.idToken },
      });
      await persistRefreshToken(data.refreshToken);
      return mapAuthResponse(data);
    },

    async me(accessToken) {
      const user = await apiRequest<AuthUserDto>('/users/me', {
        method: 'GET',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
        retryOnUnauthorized: false,
      });
      return { user: mapUser(user) };
    },
  };
}

/**
 * DEV-ONLY local mock. Keeps the access token in memory and the refresh token
 * via the secure-storage abstraction (SecureStore on native, memory-only on
 * web). Selected only when EXPO_PUBLIC_AUTH_MODE=mock in a dev build.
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

  const ensureSession = (email: string, displayName: string): AuthSessionResult => {
    currentUser = {
      id: 'local-user',
      email: email.trim().toLowerCase(),
      displayName: displayName.trim() || 'Personal AI OS User',
      emailVerified: false,
    };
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
      accounts.set(email, {
        displayName: input.displayName.trim() || 'Personal AI OS User',
        password: input.password,
      });
      const result = ensureSession(email, input.displayName);
      await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
      return result;
    },
    async login(input) {
      const email = input.email.trim().toLowerCase();
      if (!email || !input.password.trim()) throw new Error('Email and password are required.');
      const account = accounts.get(email);
      if (!account || account.password !== input.password) {
        throw new Error('Incorrect email or password.');
      }
      const result = ensureSession(email, account.displayName);
      await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
      return result;
    },
    async refresh() {
      const refreshToken = await secureStorage.getItem(secureStorageKeys.refreshToken);
      if (!refreshToken) throw new Error('No refresh session.');
      if (!currentUser) {
        currentUser = {
          id: 'local-user',
          email: 'local@personal-ai-os.dev',
          displayName: 'Personal AI OS User',
          emailVerified: false,
        };
      }
      accessToken = makeToken('access');
      accessExpiresAt = nowPlusMinutes(30);
      await secureStorage.setItem(secureStorageKeys.refreshToken, makeToken('refresh'));
      return { user: currentUser, session: { accessToken, expiresAt: accessExpiresAt } };
    },
    async logout() {
      currentUser = null;
      accessToken = null;
      accessExpiresAt = null;
      await secureStorage.deleteItem(secureStorageKeys.refreshToken);
    },
    async forgotPassword() {
      return { message: 'If an account exists, a reset link will be sent.' };
    },
    async resetPassword(input) {
      if (!input.token.trim() || input.newPassword.length < 8) {
        throw new Error('Reset token and a valid new password are required.');
      }
      await secureStorage.deleteItem(secureStorageKeys.refreshToken);
      return { message: 'Password updated. Please sign in.' };
    },
    async googleSignIn() {
      throw new ApiError({
        status: 503,
        code: 'GOOGLE_AUTH_NOT_CONFIGURED',
        message: 'Google Sign-In is not configured in preview mode. Use email and password.',
      });
    },
    async me(token) {
      if (!token || token !== accessToken || !currentUser) throw new Error('Session is not valid.');
      return { user: currentUser };
    },
  };
}

export type SessionMode = 'backend' | 'mock';

export function getSessionMode(): SessionMode {
  return getAuthMode();
}

export const sessionApi: SessionApi =
  getAuthMode() === 'mock' ? createMockSessionApi() : createBackendSessionApi();

export const sessionPlatform = {
  os: Platform.OS,
  get apiBaseUrl(): string {
    try {
      return getApiBaseUrl();
    } catch {
      return getConfiguredApiBaseUrl() ?? 'Not configured';
    }
  },
  supportsPersistentSecrets: secureStorage.supportsPersistentSecrets(),
};
