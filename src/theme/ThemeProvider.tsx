import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';

import { resolveTheme, type AppTheme, type ResolvedScheme, type ThemeMode } from '@/theme';
import { useThemeStore } from '@/state/theme-store';

interface ThemeContextValue extends AppTheme {
  mode: ThemeMode;
  systemScheme: ResolvedScheme;
  setMode: (mode: ThemeMode) => void;
  setGlassIntensity: (value: number) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const mode = useThemeStore((s) => s.mode);
  const glassIntensity = useThemeStore((s) => s.glassIntensity);
  const setMode = useThemeStore((s) => s.setMode);
  const setGlassIntensity = useThemeStore((s) => s.setGlassIntensity);

  const systemScheme: ResolvedScheme = system === 'light' ? 'light' : 'dark';
  const scheme: ResolvedScheme = mode === 'system' ? systemScheme : mode;
  const theme = useMemo(() => resolveTheme(scheme, glassIntensity), [scheme, glassIntensity]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => {
      /* Android API < 35 fallback: root view background already matches. */
    });
  }, [theme.colors.background]);

  const value = useMemo<ThemeContextValue>(
    () => ({ ...theme, mode, systemScheme, setMode, setGlassIntensity }),
    [theme, mode, systemScheme, setMode, setGlassIntensity],
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>');
  return value;
}
