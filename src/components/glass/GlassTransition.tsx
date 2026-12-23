import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { consumeCardTransitionOrigin } from '@/state/transition-store';
import { radii } from '@/theme';

const EXPAND_SPRING = { damping: 22, stiffness: 220, mass: 0.88 } as const;
const STAGGER_SPRING = { damping: 20, stiffness: 210, mass: 0.85 } as const;

export interface GlassTransitionContainerProps {
  /** Key matching the source card's `transitionKey` (e.g. module ID). */
  transitionKey: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Expands a destination module screen from the tapped source card's window
 * rect (position, scale, border radius, depth, and opacity), or falls back to
 * a subtle glass elevation entrance when opened via deep link / reload.
 */
export function GlassTransitionContainer({
  transitionKey,
  children,
  style,
}: GlassTransitionContainerProps) {
  const reducedMotion = useReducedMotion();
  const { width: screenW, height: screenH } = useWindowDimensions();

  const origin = useMemo(
    () => (reducedMotion ? null : consumeCardTransitionOrigin(transitionKey)),
    [reducedMotion, transitionKey],
  );

  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withSpring(1, EXPAND_SPRING);
  }, [progress, reducedMotion, transitionKey]);

  const initialDx = origin ? origin.x + origin.width / 2 - screenW / 2 : 0;
  const initialDy = origin ? origin.y + origin.height / 2 - screenH / 2 : 16;
  const initialScale = origin
    ? Math.max(0.42, Math.min(0.95, origin.width / Math.max(1, screenW)))
    : 0.965;
  const initialRadius = origin ? origin.radius : radii.large;

  const animatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    const t = progress.value;
    return {
      opacity: interpolate(t, [0, 0.35, 1], [origin ? 0.65 : 0.35, 0.95, 1], Extrapolation.CLAMP),
      borderRadius: interpolate(t, [0, 1], [initialRadius, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: interpolate(t, [0, 1], [initialDx, 0], Extrapolation.CLAMP) },
        { translateY: interpolate(t, [0, 1], [initialDy, 0], Extrapolation.CLAMP) },
        { scale: interpolate(t, [0, 1], [initialScale, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <Animated.View style={[styles.container, animatedStyle, style]}>
      {children}
    </Animated.View>
  );
}

export interface StaggeredEntranceProps {
  index?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Lightweight staggered entrance for cards and sections. Caps delay at 200ms
 * so content never feels sluggish and respects reduced-motion settings.
 */
export function StaggeredEntrance({ index = 0, children, style }: StaggeredEntranceProps) {
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      enter.value = 1;
      return;
    }
    const delayMs = Math.min(index, 5) * 40;
    enter.value = withDelay(delayMs, withSpring(1, STAGGER_SPRING));
  }, [enter, index, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      opacity: withTiming(enter.value, { duration: 160, easing: Easing.out(Easing.quad) }),
      transform: [
        { translateY: interpolate(enter.value, [0, 1], [10, 0], Extrapolation.CLAMP) },
      ],
    };
  });

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
});
