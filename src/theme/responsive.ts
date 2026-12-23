/**
 * Responsive layout tokens and helpers shared by every screen.
 *
 * Breakpoints mirror the navigation shell: compact phones (<360dp),
 * standard phones, the 600dp rail breakpoint, and tablet/expanded widths.
 * Screens read these values through `useResponsive()` instead of hardcoding
 * paddings, max widths or fixed pixel dimensions.
 */

import { useWindowDimensions } from 'react-native';

import { layout, spacing } from './layout';
import { fontSizes } from './typography';

export const breakpoints = {
  /** Below this width phones are considered compact (e.g. 320dp). */
  compact: 360,
  /** From this width the navigation becomes a left rail. */
  rail: layout.railBreakpoint,
  /** Tablet / foldable unfolded. */
  tablet: 768,
  /** Desktop-class wide frame on web. */
  expanded: 1024,
} as const;

export interface ResponsiveLayout {
  width: number;
  height: number;
  /** True when the adaptive left rail replaces the bottom bar. */
  wide: boolean;
  /** True on narrow phone widths (<360dp). */
  compact: boolean;
  /** True on tablet-sized viewports. */
  tablet: boolean;
  /** True when the viewport is short and wide (phone landscape). */
  landscape: boolean;
  /** Horizontal gutter for page content. */
  horizontalPadding: number;
  /** Bottom clearance for scrollable content. */
  bottomInset: number;
  /** Max width of the centered app frame on web/desktop. */
  frameMaxWidth: number;
  /** Readable max width for page content. */
  contentMaxWidth: number;
  /** Offset reserved for the navigation rail in wide layouts. */
  railOffset: number;
}

export function getResponsiveLayout(width: number, height: number): ResponsiveLayout {
  const wide = width >= breakpoints.rail;
  const compact = width < breakpoints.compact;
  const tablet = width >= breakpoints.tablet;
  const landscape = width > height && height < 520;
  const horizontalPadding = compact ? 14 : wide ? spacing.xl : spacing.lg;
  const railOffset = wide ? 100 : 0;

  return {
    width,
    height,
    wide,
    compact,
    tablet,
    landscape,
    horizontalPadding,
    // In rail mode the nav sits at the side instead of covering the bottom.
    bottomInset: wide ? spacing.xxl : layout.contentBottomInset,
    frameMaxWidth: wide ? (tablet ? 960 : 760) : 430,
    contentMaxWidth: wide ? 820 : layout.contentMaxWidth,
    railOffset,
  };
}

export function useResponsive(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  return getResponsiveLayout(width, height);
}

/**
 * Minimum legible caption size (dp) for dense meta labels. Keeps micro copy
 * readable on small phones and with Android font scaling.
 */
export const minCaptionFontSize = fontSizes.xs;
