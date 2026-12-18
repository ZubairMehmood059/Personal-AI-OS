/**
 * Theme resolution — combines the token sets from `design.md` with the
 * user-controlled `glassIntensity` setting.
 */

import { palettes, type ThemeColors } from './palette';

export * from './palette';
export * from './typography';
export * from './layout';
export * from './responsive';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedScheme = 'light' | 'dark';

export interface GlassTokens {
  /** Base translucent fill. */
  fill: string;
  /** Elevated fill for nested / focused surfaces. */
  fillElevated: string;
  /** Hairline rim. */
  border: string;
  /** Top sheen gradient stop. */
  sheen: string;
  /** Bottom depth gradient stop. */
  depth: string;
  /** Drop shadow colour. */
  shadow: string;
  /** Ambient glow colours for the screen background. */
  glowPrimary: string;
  glowSecondary: string;
  glowTertiary: string;
  intensity: number;
}

export interface AppTheme {
  scheme: ResolvedScheme;
  isDark: boolean;
  colors: ThemeColors;
  glass: GlassTokens;
  /** 0–1 setting that drives glass opacity across every surface. */
  glassIntensity: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Replaces the alpha channel of a hex colour. Supports `#RGB`, `#RRGGBB` and
 * `#RRGGBBAA`; existing alpha is multiplied by `alpha`.
 */
export function withAlpha(color: string, alpha: number): string {
  const a = clamp01(alpha);
  if (!color.startsWith('#')) return color;
  let hex = color.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const baseAlpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
  return `rgba(${r}, ${g}, ${b}, ${(baseAlpha * a).toFixed(3)})`;
}

export function resolveTheme(scheme: ResolvedScheme, glassIntensity: number): AppTheme {
  const colors = palettes[scheme];
  const intensity = clamp01(glassIntensity);
  // Even at 0 the surface keeps a minimum presence so text never floats.
  const fillAlpha = 0.45 + intensity * 0.55;
  const elevatedAlpha = 0.55 + intensity * 0.45;

  return {
    scheme,
    isDark: scheme === 'dark',
    colors,
    glassIntensity: intensity,
    glass: {
      fill: withAlpha(colors.glassSurface, fillAlpha),
      fillElevated: withAlpha(colors.glassSurfaceElevated, elevatedAlpha),
      border: withAlpha(colors.borderSubtle, 0.85 + intensity * 0.15),
      sheen: withAlpha(colors.specularHighlight, scheme === 'dark' ? 0.4 + intensity * 0.6 : 0.55 + intensity * 0.45),
      depth: scheme === 'dark' ? 'rgba(3, 9, 16, 0.28)' : 'rgba(18, 44, 68, 0.08)',
      shadow: scheme === 'dark' ? 'rgba(2, 7, 12, 0.55)' : 'rgba(24, 58, 92, 0.18)',
      glowPrimary: colors.ambientGlowPrimary,
      glowSecondary: colors.ambientGlowSecondary,
      glowTertiary: withAlpha(colors.primary, 0.14),
      intensity,
    },
  };
}
