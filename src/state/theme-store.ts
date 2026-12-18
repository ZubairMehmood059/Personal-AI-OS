import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ThemeMode } from '@/theme';

interface ThemeState {
  mode: ThemeMode;
  glassIntensity: number;
  setMode: (mode: ThemeMode) => void;
  setGlassIntensity: (value: number) => void;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const DEFAULT_GLASS_INTENSITY = 0.85;

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: 'system',
      glassIntensity: DEFAULT_GLASS_INTENSITY,
      setMode: (mode) => set({ mode }),
      setGlassIntensity: (value) => set({ glassIntensity: clamp(value) }),
    }),
    {
      name: 'paios.theme.v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ mode, glassIntensity }) => ({ mode, glassIntensity }),
    },
  ),
);

export const useThemeMode = () => useThemeStore((s) => s.mode);
export const useGlassIntensity = () => useThemeStore((s) => s.glassIntensity);
