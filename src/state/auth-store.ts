import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { CANONICAL_PROFILE } from '@/data/mock-data';
import { secureStorage, secureStorageKeys } from '@/services/secure-storage';
import {
  getSessionMode,
  sessionApi,
  type AuthSession,
  type AuthUser,
} from '@/services/session';

export type AuthStatus = 'hydrating' | 'anonymous' | 'authenticated';

interface AuthPersistedState {
  hasCompletedOnboarding: boolean;
  biometricEnabled: boolean;
  /** DEV-ONLY interactive workspace bypass (restricted to `__DEV__`). */
  devBypass: boolean;
  user: AuthUser | null;
}

interface AuthState extends AuthPersistedState {
  status: AuthStatus;
  accessToken: string | null;
  accessTokenExpiresAt: string | null;
  error: string | null;
  hydrate: () => Promise<void>;
  setSession: (result: { user: AuthUser; session: AuthSession }) => void;
  clearSession: () => Promise<void>;
  beginOnboarding: () => void;
  completeOnboarding: () => void;
  setBiometricEnabled: (enabled: boolean) => void;
  updateProfile: (updates: { displayName: string; email: string }) => void;
  enterDevWorkspace: () => void;
  clearError: () => void;
}

const initialPersisted: AuthPersistedState = {
  hasCompletedOnboarding: false,
  biometricEnabled: false,
  devBypass: false,
  user: null,
};

const DEV_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

let hydrateInFlight: Promise<void> | null = null;

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      ...initialPersisted,
      status: 'hydrating',
      accessToken: null,
      accessTokenExpiresAt: null,
      error: null,

      hydrate: () => {
        if (get().status === 'authenticated') return Promise.resolve();
        if (hydrateInFlight) return hydrateInFlight;

        hydrateInFlight = (async () => {
          set({ status: 'hydrating', error: null });
          try {
            const refreshToken = await secureStorage.getItem(secureStorageKeys.refreshToken);
            if (!refreshToken) {
              const persisted = get();
              if (__DEV__ && persisted.devBypass && persisted.user) {
                set({
                  status: 'authenticated',
                  accessToken: 'dev.local.preview',
                  accessTokenExpiresAt: new Date(Date.now() + DEV_TOKEN_TTL_MS).toISOString(),
                  error: null,
                });
                return;
              }
              set({
                status: 'anonymous',
                user: null,
                accessToken: null,
                accessTokenExpiresAt: null,
                devBypass: false,
              });
              return;
            }

            // Attempt refresh when a refresh token exists. In S3 this uses the
            // local mock adapter unless EXPO_PUBLIC_AUTH_MODE=backend.
            const result = await sessionApi.refresh();
            const persistedUser = get().user;
            const user =
              getSessionMode() === 'mock' && persistedUser ? persistedUser : result.user;
            set({
              status: 'authenticated',
              devBypass: false,
              user,
              accessToken: result.session.accessToken,
              accessTokenExpiresAt: result.session.expiresAt,
              error: null,
            });
          } catch (error) {
            await secureStorage.deleteItem(secureStorageKeys.refreshToken);
            set({
              status: 'anonymous',
              devBypass: false,
              user: null,
              accessToken: null,
              accessTokenExpiresAt: null,
              error: error instanceof Error ? error.message : 'Session restore failed.',
            });
          } finally {
            hydrateInFlight = null;
          }
        })();

        return hydrateInFlight;
      },

      setSession: ({ user, session }) => {
        set({
          status: 'authenticated',
          user,
          accessToken: session.accessToken,
          accessTokenExpiresAt: session.expiresAt,
          error: null,
        });
      },

      clearSession: async () => {
        const wasDevBypass = get().devBypass;
        try {
          await sessionApi.logout();
        } catch {
          // Local clear still proceeds; server-side revoke is handled when backend exists.
        } finally {
          await secureStorage.deleteItem(secureStorageKeys.refreshToken);
          set((state) => ({
            status: 'anonymous',
            user: null,
            accessToken: null,
            accessTokenExpiresAt: null,
            devBypass: false,
            error: null,
            hasCompletedOnboarding: wasDevBypass ? false : state.hasCompletedOnboarding,
          }));
        }
      },

      beginOnboarding: () => set({ hasCompletedOnboarding: false }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      setBiometricEnabled: (enabled) => set({ biometricEnabled: enabled }),
      updateProfile: ({ displayName, email }) =>
        set((state) =>
          state.user
            ? {
                user: {
                  ...state.user,
                  displayName: displayName.trim() || state.user.displayName,
                  email: email.trim().toLowerCase() || state.user.email,
                },
              }
            : {},
        ),
      enterDevWorkspace: () => {
        if (!__DEV__) return;
        const existing = get().user;
        set({
          status: 'authenticated',
          devBypass: true,
          hasCompletedOnboarding: true,
          user: existing ?? {
            id: 'dev-workspace',
            email: CANONICAL_PROFILE.email,
            displayName: CANONICAL_PROFILE.fullName,
          },
          accessToken: 'dev.local.preview',
          accessTokenExpiresAt: new Date(Date.now() + DEV_TOKEN_TTL_MS).toISOString(),
          error: null,
        });
      },
      clearError: () => set({ error: null }),
    }),
    {
      name: 'paios.auth.v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hasCompletedOnboarding, biometricEnabled, devBypass, user }) => ({
        hasCompletedOnboarding,
        biometricEnabled,
        devBypass,
        user,
      }),
    },
  ),
);

export const useAuthStatus = () => useAuthStore((s) => s.status);
export const useAuthUser = () => useAuthStore((s) => s.user);
export const useHasCompletedOnboarding = () => useAuthStore((s) => s.hasCompletedOnboarding);
