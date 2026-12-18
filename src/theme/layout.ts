/** Spacing, radius and shared layout tokens — `design.md` §2.2B. */

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const radii = {
  extraSmall: 10,
  small: 14,
  medium: 20,
  card: 22,
  large: 24,
  extraLarge: 32,
  pill: 999,
  orb: 26,
  nav: 32,
} as const;

export const layout = {
  /** Minimum accessible touch target (Android / HIG floor). */
  minTouchTarget: 48,
  /** Floating bar height without safe-area inset. */
  navBarHeight: 74,
  /** Bottom clearance for scrollable content. */
  contentBottomInset: 118,
  /** Max readable content width. */
  contentMaxWidth: 820,
  /** Nav bar max width on compact screens. */
  navMaxWidth: 520,
  /** Breakpoint for the adaptive navigation rail. */
  railBreakpoint: 600,
} as const;

export const motion = {
  pressScale: 0.985,
  quick: 160,
  standard: 220,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
} as const;
