import React, { useCallback, useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { setCardTransitionOrigin } from '@/state/transition-store';
import { radii, spacing } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface LiquidGlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  padding?: number;
  radius?: number;
  elevated?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  haptic?: boolean;
  /** Optional key (e.g. module id) to capture window rect for card-expansion transitions. */
  transitionKey?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

/**
 * The core Liquid Glass surface: translucent fill, top specular sheen, bottom
 * depth gradient, hairline rim, and a 0.985 spring press response.
 */
export function LiquidGlassCard({
  children,
  style,
  contentStyle,
  padding = spacing.md,
  radius = radii.large,
  elevated = false,
  onPress,
  onLongPress,
  haptic = true,
  transitionKey,
  accessibilityLabel,
  accessibilityHint,
}: LiquidGlassCardProps) {
  const { colors, glass } = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    if (reducedMotion) return;
    scale.value = withTiming(0.985, { duration: 120 });
  }, [reducedMotion, scale]);

  const handlePressOut = useCallback(() => {
    if (reducedMotion) return;
    scale.value = withSpring(1, { damping: 16, stiffness: 240, mass: 0.7 });
  }, [reducedMotion, scale]);

  const handlePress = useCallback(() => {
    if (haptic) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (transitionKey && !reducedMotion && cardRef.current?.measureInWindow) {
      cardRef.current.measureInWindow((x: number, y: number, width: number, height: number) => {
        if (width > 0 && height > 0) {
          setCardTransitionOrigin({ key: transitionKey, x, y, width, height, radius });
        }
        onPress?.();
      });
      return;
    }
    onPress?.();
  }, [haptic, onPress, radius, reducedMotion, transitionKey]);

  const shellStyle = [
    styles.shell,
    {
      borderRadius: radius,
      borderColor: glass.border,
      shadowColor: glass.shadow,
      backgroundColor: glass.fill,
    },
    elevated ? styles.elevated : styles.resting,
    style,
  ];

  const content = (
    <Animated.View style={[shellStyle, animatedStyle]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <LinearGradient
          colors={[glass.fillElevated, glass.fill]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <LinearGradient
          colors={[glass.sheen, 'transparent']}
          style={styles.sheen}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['transparent', glass.depth]}
          style={styles.depth}
          pointerEvents="none"
        />
        <View style={[styles.rim, { backgroundColor: glass.sheen }]} />
      </View>
      <View ref={cardRef} style={[{ padding }, contentStyle]}>{children}</View>
    </Animated.View>
  );

  if (!onPress && !onLongPress) return content;

  return (
    <Pressable
      onPress={onPress ? handlePress : undefined}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [pressed && onPress ? { opacity: 0.98 } : null]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  resting: {
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    backgroundColor: 'transparent',
  },
  elevated: {
    shadowOpacity: 0.55,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '38%',
  },
  depth: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '34%',
  },
  rim: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: StyleSheet.hairlineWidth * 2,
    opacity: 0.5,
    borderRadius: radii.pill,
  },
});
