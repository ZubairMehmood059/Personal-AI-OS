import 'react-native-gesture-handler';

import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter, useSegments, type Href } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/state/auth-store';
import { useThemeStore } from '@/state/theme-store';
import { useWorkspaceStore } from '@/state/workspace-store';
import { getSessionMode } from '@/services/session';
import { startBackendWorkspace, stopBackendWorkspace } from '@/repositories/sync-engine';
import { loadRuntimeApiBaseUrl } from '@/services/backend-config';
import { getAuthMode, isBackendApiConfigured } from '@/api/config';
import { fontAssets, getResponsiveLayout } from '@/theme';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => {
  /* Splash may already be hidden during fast refresh. */
});

const HYDRATION_TIMEOUT_MS = 3500;
const BRAND_NAVY = '#091D35';

function safeHasHydrated(store: { persist: { hasHydrated: () => boolean } }): boolean {
  try {
    return store.persist.hasHydrated();
  } catch {
    return false;
  }
}

function BrandVeil() {
  // Mirrors the native expo-splash-screen canvas (navy background with the
  // 240dp mark canvas) with no extra animation so the handoff stays seamless.
  return (
    <View style={styles.veilRoot}>
      <Image
        source={require('../assets/splash-icon.png')}
        style={styles.veilMark}
        resizeMode="contain"
        accessibilityLabel="Personal AI OS"
      />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const [themeHydrated, setThemeHydrated] = useState(() => safeHasHydrated(useThemeStore));
  const [workspaceHydrated, setWorkspaceHydrated] = useState(() =>
    safeHasHydrated(useWorkspaceStore),
  );
  const [authReady, setAuthReady] = useState(false);
  const [backendConfigReady, setBackendConfigReady] = useState(false);
  const [hydrationTimedOut, setHydrationTimedOut] = useState(false);
  const [veilVisible, setVeilVisible] = useState(true);
  const veilOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const unsubscribeTheme = useThemeStore.persist.onFinishHydration(() => {
      setThemeHydrated(true);
    });
    const unsubscribeWorkspace = useWorkspaceStore.persist.onFinishHydration(() => {
      setWorkspaceHydrated(true);
    });

    if (safeHasHydrated(useThemeStore)) setThemeHydrated(true);
    if (safeHasHydrated(useWorkspaceStore)) setWorkspaceHydrated(true);

    // Bounded fallback: a failed or stalled storage hydration must never trap
    // the native splash screen indefinitely.
    const timeout = setTimeout(() => setHydrationTimedOut(true), HYDRATION_TIMEOUT_MS);

    return () => {
      unsubscribeTheme();
      unsubscribeWorkspace();
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadRuntimeApiBaseUrl().finally(() => {
      if (!cancelled) setBackendConfigReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!backendConfigReady) return;
    let cancelled = false;
    const startAuthHydration = () => {
      if (cancelled) return;
      const current = useAuthStore.getState();
      if (current.status !== 'hydrating') {
        setAuthReady(true);
        return;
      }
      void current.hydrate().finally(() => {
        if (!cancelled) setAuthReady(true);
      });
    };

    const unsubscribeAuthPersist = useAuthStore.persist.onFinishHydration(
      startAuthHydration,
    );
    if (safeHasHydrated(useAuthStore)) startAuthHydration();

    const authFallback = setTimeout(() => {
      if (!cancelled) setAuthReady(true);
    }, HYDRATION_TIMEOUT_MS);

    return () => {
      cancelled = true;
      unsubscribeAuthPersist();
      clearTimeout(authFallback);
    };
  }, [backendConfigReady]);

  const fontsReady = fontsLoaded || fontError != null;
  const hydrationReady = (themeHydrated && workspaceHydrated && authReady && backendConfigReady) || hydrationTimedOut;
  // On web, do not block first paint/LCP on font download; fall back to system fonts.
  const ready = (Platform.OS === 'web' ? true : fontsReady) && hydrationReady;

  useEffect(() => {
    if (!ready) return;

    SplashScreen.hideAsync().catch(() => {
      /* No-op: the splash is already gone. */
    });

    let cancelled = false;
    const fade = Animated.timing(veilOpacity, {
      toValue: 0,
      duration: 260,
      delay: 30,
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start(({ finished }) => {
      if (!cancelled && finished) setVeilVisible(false);
    });
    const fallback = setTimeout(() => {
      if (!cancelled) setVeilVisible(false);
    }, 800);

    return () => {
      cancelled = true;
      clearTimeout(fallback);
      fade.stop();
    };
  }, [ready, veilOpacity]);

  if (!ready) {
    // Native keeps its configured splash visible. Web has no native splash,
    // so render the matching brand veil to avoid a blank startup frame.
    return Platform.OS === 'web' ? <BrandVeil /> : null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <RootNavigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
      {veilVisible ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: veilOpacity }]}
        >
          <BrandVeil />
        </Animated.View>
      ) : null}
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { colors } = useTheme();
  const authStatus = useAuthStore((state) => state.status);
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);
  const devBypass = useAuthStore((state) => state.devBypass);
  const authUserId = useAuthStore((state) => state.user?.id ?? null);
  const segments = useSegments() as string[];
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const responsive = getResponsiveLayout(width, height);
  const previousBackendUserIdRef = useRef<string | null>(null);
  const backendNeedsConfig = getAuthMode() === 'backend' && !isBackendApiConfigured();
  const isBackendSetupRoute = segments[0] === 'backend-setup';

  useEffect(() => {
    if (getSessionMode() !== 'backend') return;
    if (authStatus === 'authenticated' && authUserId) {
      if (previousBackendUserIdRef.current && previousBackendUserIdRef.current !== authUserId) {
        queryClient.clear();
      }
      previousBackendUserIdRef.current = authUserId;
      void startBackendWorkspace(authUserId);
      return;
    }
    if (authStatus === 'anonymous') {
      previousBackendUserIdRef.current = null;
      stopBackendWorkspace();
      queryClient.clear();
    }
  }, [authStatus, authUserId]);

  const inAuthGroup = segments[0] === '(auth)';
  const isOnboardingRoute = inAuthGroup && segments[1] === 'onboarding';

  let redirectTo: Href | null = null;
  if (backendNeedsConfig) {
    if (!isBackendSetupRoute) redirectTo = '/backend-setup' as Href;
  } else if (isBackendSetupRoute) {
    redirectTo = '/welcome' as Href;
  } else if (authStatus !== 'hydrating') {
    const authenticated = authStatus === 'authenticated';
    if (!authenticated) {
      if (!inAuthGroup) redirectTo = '/welcome';
      else if (isOnboardingRoute) redirectTo = '/login';
    } else if (!hasCompletedOnboarding) {
      if (!isOnboardingRoute) redirectTo = '/onboarding';
    } else if (inAuthGroup) {
      // Dev bypass "Enter Interactive Workspace" should land on the workspace module.
      redirectTo = devBypass ? '/module/workspace' : '/';
    }
  }

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  const readyToRender = authStatus !== 'hydrating' && !redirectTo;
  const content = readyToRender ? (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'fade',
      }}
    />
  ) : (
    <View style={[styles.guardBlank, { backgroundColor: colors.background }]} />
  );

  if (Platform.OS !== 'web') return content;

  return (
    <View style={[styles.webOuter, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.webFrame,
          {
            backgroundColor: colors.background,
            borderColor: colors.borderSubtle,
            maxWidth: responsive.frameMaxWidth,
          },
        ]}
      >
        {content}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  guardBlank: { flex: 1 },
  veilRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_NAVY,
    overflow: 'hidden',
  },
  veilMark: {
    width: 240,
    height: 240,
  },
  webOuter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  webFrame: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    // Subtle frame on desktop; on narrow mobile browsers this is full width.
    ...(Platform.OS === 'web'
      ? ({
          position: 'relative' as const,
          minHeight: '100dvh' as unknown as number,
          boxShadow: '0 0 0 1px rgba(90,140,190,0.12), 0 18px 60px rgba(10,20,30,0.18)',
        } as any)
      : null),
  },
});
