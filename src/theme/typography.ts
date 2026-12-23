/**
 * Typography tokens — `design.md` §2.2C.
 *
 * Four font faces only: Plus Jakarta Sans (Regular / Medium / SemiBold) carries
 * the product voice; JetBrains Mono Regular is reserved for tabular numerals
 * (balances, KPIs, timers, GPA) and technical labels.
 *
 * Every size and line height must come from the nine-step scale below so dense
 * UI stays consistent across screens and breakpoints.
 */

export const fontFamily = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semibold: 'PlusJakartaSans-SemiBold',
  mono: 'JetBrainsMono-Regular',
} as const;

export const fontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  display: 28,
  hero: 34,
  timer: 48,
} as const;

export const lineHeights = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 24,
  xl: 26,
  xxl: 30,
  display: 34,
  hero: 40,
  timer: 56,
} as const;

export type FontSizeToken = keyof typeof fontSizes;
export type LineHeightToken = keyof typeof lineHeights;

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

const style = (
  family: string,
  size: FontSizeToken,
  height: LineHeightToken,
  letterSpacing: number,
): TextStyleToken => ({
  fontFamily: family,
  fontSize: fontSizes[size],
  lineHeight: lineHeights[height],
  letterSpacing,
});

export const type = {
  displayLarge: style(fontFamily.semibold, 'hero', 'hero', -0.6),
  displayMedium: style(fontFamily.semibold, 'display', 'display', -0.4),
  displaySmall: style(fontFamily.semibold, 'xxl', 'xxl', -0.35),
  headlineLarge: style(fontFamily.semibold, 'xxl', 'xxl', -0.3),
  headlineMedium: style(fontFamily.semibold, 'xl', 'xl', -0.2),
  headlineSmall: style(fontFamily.semibold, 'lg', 'lg', -0.2),
  titleLarge: style(fontFamily.semibold, 'lg', 'lg', -0.15),
  titleMedium: style(fontFamily.semibold, 'md', 'md', 0),
  titleSmall: style(fontFamily.semibold, 'sm', 'sm', 0.05),
  bodyLarge: style(fontFamily.regular, 'md', 'md', 0.1),
  bodyMedium: style(fontFamily.regular, 'sm', 'sm', 0.12),
  bodySmall: style(fontFamily.regular, 'xs', 'xs', 0.15),
  labelLarge: style(fontFamily.semibold, 'sm', 'sm', 0.1),
  labelMedium: style(fontFamily.medium, 'xs', 'xs', 0.2),
  labelSmall: style(fontFamily.medium, 'xs', 'xs', 0.25),
  monoLarge: style(fontFamily.mono, 'xxl', 'xxl', -0.3),
  monoMedium: style(fontFamily.mono, 'md', 'md', -0.3),
  monoSmall: style(fontFamily.mono, 'xs', 'xs', -0.2),
} as const;

export type TypeToken = keyof typeof type;

/** Font map consumed by `expo-font`'s `useFonts`. */
export const fontAssets = {
  'PlusJakartaSans-Regular': require('../../assets/fonts/PlusJakartaSans-Regular.ttf'),
  'PlusJakartaSans-Medium': require('../../assets/fonts/PlusJakartaSans-Medium.ttf'),
  'PlusJakartaSans-SemiBold': require('../../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
  'JetBrainsMono-Regular': require('../../assets/fonts/JetBrainsMono-Regular.ttf'),
} as const;
