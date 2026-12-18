/**
 * Personal AI OS — color tokens.
 *
 * Values are transcribed from `design.md` §2.2A. The prototype uses Android
 * ARGB hex (AARRGGBB); React Native uses RGBA hex (RRGGBBAA), so translucency
 * tokens are converted at definition time.
 */

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  onBackground: string;
  onSurface: string;
  mutedText: string;
  glassSurface: string;
  glassSurfaceElevated: string;
  specularHighlight: string;
  borderSubtle: string;
  outerRimLight: string;
  segmentedTrack: string;
  ambientGlowPrimary: string;
  ambientGlowSecondary: string;
  success: string;
  warning: string;
  error: string;
  chartSkyBlue: string;
  chartCerulean: string;
  chartWarmGold: string;
  chartIceSlate: string;
  chartCoral: string;
  scrim: string;
}

/** Shared chart accents (identical in both appearances). */
const chart = {
  chartSkyBlue: '#2B8FE6',
  chartCerulean: '#1EA3B8',
  chartWarmGold: '#C99442',
  chartIceSlate: '#5D89B0',
  chartCoral: '#C86D63',
} as const;

export const lightColors: ThemeColors = {
  background: '#EAF3FC',
  surface: '#F6FAFF',
  surfaceVariant: '#E0ECF9',
  primary: '#0A7AD8',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D9EEFF',
  onPrimaryContainer: '#065BA8',
  onBackground: '#0D1D2C',
  onSurface: '#0D1D2C',
  mutedText: '#3E566E',
  // #B8F8FCFF, #D6FFFFFF, #F2FFFFFF, #455B94C9, #614184C2, #A8D6E8FA
  glassSurface: '#F8FCFFB8',
  glassSurfaceElevated: '#FFFFFFD6',
  specularHighlight: '#FFFFFFF2',
  borderSubtle: '#5B94C945',
  outerRimLight: '#4184C261',
  segmentedTrack: '#D6E8FAA8',
  // #9970C1FF, #88A3DBFF
  ambientGlowPrimary: '#70C1FF99',
  ambientGlowSecondary: '#A3DBFF88',
  success: '#14765F',
  warning: '#9F630D',
  error: '#BA3840',
  scrim: 'rgba(9, 25, 40, 0.35)',
  ...chart,
};

export const darkColors: ThemeColors = {
  background: '#0A131E',
  surface: '#101D2C',
  surfaceVariant: '#17293D',
  primary: '#56B8FF',
  onPrimary: '#04223B',
  primaryContainer: '#10314D',
  onPrimaryContainer: '#8CD2FF',
  onBackground: '#EDF5FF',
  onSurface: '#EDF5FF',
  mutedText: '#A9C3DD',
  // #BA122133, #D4182B42, #52BCE2FF, #305D95C9, #4585C4FA, #C20E1B2B
  glassSurface: '#122133BA',
  glassSurfaceElevated: '#182B42D4',
  specularHighlight: '#BCE2FF52',
  borderSubtle: '#5D95C930',
  outerRimLight: '#85C4FA45',
  segmentedTrack: '#0E1B2BC2',
  // #661C7ED6, #4D21A2D9
  ambientGlowPrimary: '#1C7ED666',
  ambientGlowSecondary: '#21A2D94D',
  success: '#47C7A5',
  warning: '#E8B058',
  error: '#E67076',
  scrim: 'rgba(2, 8, 14, 0.55)',
  ...chart,
};

export const palettes = { light: lightColors, dark: darkColors } as const;
export type ColorSchemeName = keyof typeof palettes;
