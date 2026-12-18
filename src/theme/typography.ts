/**
 * Typography tokens — `design.md` §2.2C.
 *
 * Plus Jakarta Sans carries the product voice; JetBrains Mono is reserved for
 * tabular numerals (balances, KPIs, timers, GPA).
 */

export const fontFamily = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semibold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  mono: 'JetBrainsMono-Regular',
  monoMedium: 'JetBrainsMono-Medium',
  monoSemibold: 'JetBrainsMono-SemiBold',
} as const;

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

const style = (
  family: string,
  fontSize: number,
  lineHeight: number,
  letterSpacing: number,
): TextStyleToken => ({ fontFamily: family, fontSize, lineHeight, letterSpacing });

export const type = {
  displayLarge: style(fontFamily.bold, 34, 40, -0.6),
  displayMedium: style(fontFamily.semibold, 28, 34, -0.4),
  displaySmall: style(fontFamily.semibold, 26, 32, -0.35),
  headlineLarge: style(fontFamily.bold, 24, 30, -0.3),
  headlineMedium: style(fontFamily.semibold, 20, 26, -0.2),
  headlineSmall: style(fontFamily.semibold, 19, 25, -0.2),
  titleLarge: style(fontFamily.semibold, 18, 24, -0.15),
  titleMedium: style(fontFamily.semibold, 16, 22, 0),
  titleSmall: style(fontFamily.semibold, 14, 20, 0.05),
  bodyLarge: style(fontFamily.regular, 15.5, 23, 0.1),
  bodyMedium: style(fontFamily.regular, 14, 21, 0.12),
  bodySmall: style(fontFamily.regular, 12.5, 18, 0.15),
  labelLarge: style(fontFamily.semibold, 14, 20, 0.1),
  labelMedium: style(fontFamily.medium, 12, 16, 0.2),
  labelSmall: style(fontFamily.medium, 11, 15, 0.25),
  monoLarge: style(fontFamily.monoMedium, 22, 28, -0.3),
  monoMedium: style(fontFamily.monoMedium, 16, 22, -0.3),
  monoSmall: style(fontFamily.mono, 13, 18, -0.2),
} as const;

export type TypeToken = keyof typeof type;

/** Font map consumed by `expo-font`'s `useFonts`. */
export const fontAssets = {
  'PlusJakartaSans-Regular': require('../../assets/fonts/PlusJakartaSans-Regular.ttf'),
  'PlusJakartaSans-Medium': require('../../assets/fonts/PlusJakartaSans-Medium.ttf'),
  'PlusJakartaSans-SemiBold': require('../../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
  'PlusJakartaSans-Bold': require('../../assets/fonts/PlusJakartaSans-Bold.ttf'),
  'JetBrainsMono-Regular': require('../../assets/fonts/JetBrainsMono-Regular.ttf'),
  'JetBrainsMono-Medium': require('../../assets/fonts/JetBrainsMono-Medium.ttf'),
  'JetBrainsMono-SemiBold': require('../../assets/fonts/JetBrainsMono-SemiBold.ttf'),
} as const;
