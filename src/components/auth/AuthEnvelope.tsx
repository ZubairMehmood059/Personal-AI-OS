import React, { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import LockKeyhole from 'lucide-react-native/dist/esm/icons/lock-keyhole.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';

import { radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const PERSPECTIVE = 1000;
const ENVELOPE_SPRING = { damping: 18, stiffness: 185, mass: 0.9 } as const;
const SEAL_SPRING = { damping: 16, stiffness: 220, mass: 0.85 } as const;

export interface AuthEnvelopeBadgeProps {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Compact layered-paper envelope emblem for the Welcome screen.
 * Gently breathes and opens its flap on tap while respecting reduced motion.
 */
export function AuthEnvelopeBadge({ onPress, style }: AuthEnvelopeBadgeProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const flapOpen = useSharedValue(0);
  const floatPhase = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || Platform.OS === 'web') {
      flapOpen.value = 0.25;
      floatPhase.value = 0;
      return;
    }
    flapOpen.value = withDelay(180, withSpring(0.32, ENVELOPE_SPRING));
    floatPhase.value = withSequence(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
    );
  }, [flapOpen, floatPhase, reducedMotion]);

  const containerStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      transform: [
        { perspective: PERSPECTIVE },
        { translateY: interpolate(floatPhase.value, [0, 1], [0, -3]) },
        { rotateX: `${interpolate(floatPhase.value, [0, 1], [0, 2.5])}deg` },
      ],
    };
  });

  const flapStyle = useAnimatedStyle(() => {
    const angle = interpolate(flapOpen.value, [0, 1], [0, -155], Extrapolation.CLAMP);
    return {
      transform: [
        { perspective: PERSPECTIVE },
        { translateY: -18 },
        { rotateX: `${angle}deg` },
        { translateY: 18 },
      ],
    };
  });

  const handlePress = () => {
    if (!reducedMotion) {
      flapOpen.value = withSequence(
        withSpring(0.92, SEAL_SPRING),
        withDelay(240, withSpring(0.32, ENVELOPE_SPRING)),
      );
    }
    onPress?.();
  };

  const paperTop = isDark ? withAlpha(colors.surface, 0.92) : withAlpha('#FFFFFF', 0.94);
  const paperBottom = isDark ? withAlpha(colors.primary, 0.22) : withAlpha('#DCEBFB', 0.95);
  const creaseColor = withAlpha(colors.primary, isDark ? 0.36 : 0.24);

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="Encrypted session envelope"
      style={({ pressed }) => [styles.badgePressable, pressed && { opacity: 0.9 }, style]}
    >
      <Animated.View
        style={[
          styles.badgeShell,
          {
            borderColor: withAlpha(colors.primary, isDark ? 0.4 : 0.28),
            backgroundColor: paperTop,
            shadowColor: colors.primary,
          },
          containerStyle,
        ]}
      >
        {/* Layered paper pocket */}
        <Svg width={64} height={42} viewBox="0 0 64 42" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="envBody" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={paperTop} stopOpacity="1" />
              <Stop offset="1" stopColor={paperBottom} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Path d="M0 10 L32 28 L64 10 L64 42 L0 42 Z" fill="url(#envBody)" />
          <Path d="M0 10 L32 28 L64 10" stroke={creaseColor} strokeWidth={1.2} fill="none" />
          <Path d="M0 42 L24 23 M64 42 L40 23" stroke={creaseColor} strokeWidth={1} fill="none" />
        </Svg>

        {/* Animated top flap */}
        <Animated.View style={[styles.badgeFlapWrap, flapStyle]} pointerEvents="none">
          <Svg width={64} height={26} viewBox="0 0 64 26">
            <Path
              d="M0 0 L64 0 L32 24 Z"
              fill={isDark ? withAlpha(colors.primary, 0.3) : withAlpha('#E7F2FD', 0.98)}
              stroke={creaseColor}
              strokeWidth={1.2}
            />
          </Svg>
        </Animated.View>

        {/* Center glass seal */}
        <View
          style={[
            styles.sealDot,
            {
              backgroundColor: colors.primary,
              borderColor: withAlpha('#FFFFFF', 0.7),
            },
          ]}
        >
          <LockKeyhole size={10} color={colors.onPrimary} strokeWidth={2.4} />
        </View>
      </Animated.View>

      <View style={styles.badgeCopy}>
        <View style={styles.badgeTitleRow}>
          <Sparkles size={13} color={colors.primary} strokeWidth={2.2} />
          <Text style={[type.labelMedium, { color: colors.onSurface }]}>
            Sealed Glass Workspace
          </Text>
        </View>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          Tap envelope Â· unfolds into your account
        </Text>
      </View>
    </Pressable>
  );
}

export interface AuthEnvelopeContainerProps {
  children: React.ReactNode;
  /** Set to true once backend/mock authentication succeeds to fold and seal the envelope. */
  sealed: boolean;
  /** Called after the fold-and-seal animation completes. */
  onSealedComplete?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Wraps the Login / Register card in a 3D perspective envelope:
 * - Unfolds open on mount with spring physics.
 * - Folds the form into the envelope pocket and seals the top flap on auth success.
 */
export function AuthEnvelopeContainer({
  children,
  sealed,
  onSealedComplete,
  style,
}: AuthEnvelopeContainerProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const completedRef = useRef(false);

  const unfoldProgress = useSharedValue(reducedMotion ? 1 : 0);
  const flapProgress = useSharedValue(reducedMotion ? 1 : 0);
  const exitProgress = useSharedValue(0);

  const notifyComplete = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onSealedComplete?.();
  };

  // Unfold on mount
  useEffect(() => {
    if (reducedMotion) {
      unfoldProgress.value = 1;
      flapProgress.value = 1;
      return;
    }
    flapProgress.value = withDelay(60, withSpring(1, ENVELOPE_SPRING));
    unfoldProgress.value = withDelay(110, withSpring(1, ENVELOPE_SPRING));
  }, [flapProgress, reducedMotion, unfoldProgress]);

  // Fold & seal on successful auth
  useEffect(() => {
    if (!sealed) {
      completedRef.current = false;
      return;
    }

    if (reducedMotion) {
      exitProgress.value = withTiming(1, { duration: 120 }, (finished) => {
        if (finished) runOnJS(notifyComplete)();
      });
      const fallback = setTimeout(notifyComplete, 180);
      return () => clearTimeout(fallback);
    }

    // 1. Tuck letter into pocket
    unfoldProgress.value = withTiming(0.08, {
      duration: 210,
      easing: Easing.inOut(Easing.cubic),
    });
    // 2. Fold top flap shut over pocket
    flapProgress.value = withDelay(130, withSpring(0, SEAL_SPRING));
    // 3. Lift & fade envelope out into Home
    exitProgress.value = withDelay(
      320,
      withTiming(1, { duration: 190, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(notifyComplete)();
      }),
    );

    const fallback = setTimeout(notifyComplete, 620);
    return () => clearTimeout(fallback);
  }, [exitProgress, flapProgress, reducedMotion, sealed, unfoldProgress]);

  const shellAnimatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return { opacity: interpolate(exitProgress.value, [0, 1], [1, 0]) };
    }
    const tilt = interpolate(unfoldProgress.value, [0, 1], [-8, 0], Extrapolation.CLAMP);
    const enterScale = interpolate(unfoldProgress.value, [0, 1], [0.95, 1], Extrapolation.CLAMP);
    const exitScale = interpolate(exitProgress.value, [0, 1], [1, 0.92], Extrapolation.CLAMP);
    const exitLift = interpolate(exitProgress.value, [0, 1], [0, -18], Extrapolation.CLAMP);
    const exitOpacity = interpolate(exitProgress.value, [0, 1], [1, 0], Extrapolation.CLAMP);

    return {
      opacity: exitOpacity,
      transform: [
        { perspective: PERSPECTIVE },
        { translateY: exitLift },
        { scale: enterScale * exitScale },
        { rotateX: `${tilt}deg` },
      ],
    };
  });

  const letterAnimatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      opacity: interpolate(unfoldProgress.value, [0, 0.35, 1], [0.15, 0.85, 1], Extrapolation.CLAMP),
      transform: [
        { perspective: PERSPECTIVE },
        { translateY: interpolate(unfoldProgress.value, [0, 1], [22, 0], Extrapolation.CLAMP) },
        { scale: interpolate(unfoldProgress.value, [0, 1], [0.96, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  const flapAnimatedStyle = useAnimatedStyle(() => {
    const angle = interpolate(flapProgress.value, [0, 1], [0, -168], Extrapolation.CLAMP);
    const flapOpacity = interpolate(flapProgress.value, [0, 0.55, 1], [0.98, 0.55, 0.14], Extrapolation.CLAMP);
    return {
      opacity: flapOpacity,
      transform: [
        { perspective: PERSPECTIVE },
        { translateY: -32 },
        { rotateX: `${angle}deg` },
        { translateY: 32 },
      ],
    };
  });

  const gussetColor = withAlpha(colors.primary, isDark ? 0.18 : 0.1);
  const flapFill = isDark ? withAlpha(colors.surface, 0.96) : withAlpha('#E7F2FD', 0.96);
  const flapBorder = withAlpha(colors.primary, isDark ? 0.38 : 0.25);

  return (
    <Animated.View style={[styles.envelopeRoot, shellAnimatedStyle, style]}>
      {/* Back paper pocket lip */}
      <View
        pointerEvents="none"
        style={[
          styles.envelopeBackLip,
          {
            backgroundColor: gussetColor,
            borderColor: flapBorder,
          },
        ]}
      />

      {/* Unfolding form letter */}
      <Animated.View style={[styles.letterWrap, letterAnimatedStyle]}>
        {children}
      </Animated.View>

      {/* Top 3D folding flap overlay (visible while unfolding / sealing) */}
      <Animated.View pointerEvents="none" style={[styles.topFlapOverlay, flapAnimatedStyle]}>
        <Svg width="100%" height={64} viewBox="0 0 360 64" preserveAspectRatio="none">
          <Path
            d="M0 0 L360 0 L180 60 Z"
            fill={flapFill}
            stroke={flapBorder}
            strokeWidth={1.5}
          />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badgePressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.large,
  },
  badgeShell: {
    width: 64,
    height: 42,
    borderRadius: radii.small,
    borderWidth: 1,
    overflow: 'visible',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowOpacity: 0.16,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  badgeFlapWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 64,
    height: 26,
  },
  sealDot: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  badgeCopy: {
    flex: 1,
    gap: 2,
  },
  badgeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  envelopeRoot: {
    position: 'relative',
    width: '100%',
  },
  envelopeBackLip: {
    position: 'absolute',
    top: -6,
    left: spacing.sm,
    right: spacing.sm,
    height: 18,
    borderTopLeftRadius: radii.medium,
    borderTopRightRadius: radii.medium,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  letterWrap: {
    width: '100%',
  },
  topFlapOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 64,
    zIndex: 4,
  },
});
