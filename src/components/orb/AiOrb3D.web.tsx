import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { radii, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'responding';
export const ORB_STATES: OrbState[] = ['idle', 'listening', 'thinking', 'responding'];

export interface AiOrb3DProps {
  state?: OrbState;
  onTap?: () => void;
  onLongPress?: () => void;
  onStateChange?: (state: OrbState) => void;
  size?: number;
  compact?: boolean;
}

const STATE_LABEL: Record<OrbState, string> = {
  idle: 'Idle',
  listening: 'Listening',
  thinking: 'Thinking',
  responding: 'Responding',
};

const DURATION: Record<OrbState, number> = {
  idle: 9000,
  listening: 2600,
  thinking: 1600,
  responding: 4200,
};

/**
 * Web fallback for the native Skia 3D orb. Keeps the same API and
 * state-synchronized floating, refraction sheen, and ambient glow while
 * respecting reduced-motion accessibility settings.
 */
export function AiOrb3D({ state = 'idle', onTap, onLongPress, size = 220, compact = false }: AiOrb3DProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const t = useSharedValue(0);
  const inner = size * 0.64;

  useEffect(() => {
    cancelAnimation(t);
    if (reducedMotion) {
      t.value = 0.25;
      return;
    }
    t.value = 0;
    t.value = withRepeat(
      withTiming(1, { duration: DURATION[state], easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(t);
  }, [reducedMotion, state, t]);

  const ringA = useAnimatedStyle(() => {
    const deg = t.value * 360;
    return {
      transform: [{ perspective: 900 }, { rotateX: '68deg' }, { rotateZ: `${deg}deg` }],
      opacity: state === 'listening' ? 1 : 0.92,
    };
  });
  const ringB = useAnimatedStyle(() => {
    const deg = -t.value * 360 * 0.8;
    return {
      transform: [{ perspective: 900 }, { rotateY: '68deg' }, { rotateZ: `${deg}deg` }],
      opacity: 0.85,
    };
  });
  const ringC = useAnimatedStyle(() => {
    const deg = t.value * 360 * 1.2;
    return {
      transform: [{ perspective: 900 }, { rotateX: '58deg' }, { rotateY: '24deg' }, { rotateZ: `${deg}deg` }],
      opacity: 0.72,
    };
  });
  const floatStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    const dy = Math.sin(t.value * Math.PI * 2) * (size * 0.018);
    return { transform: [{ translateY: dy }] };
  });
  const coreStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    const amp = state === 'responding' ? 0.045 : state === 'thinking' ? 0.04 : 0.028;
    const pulse = 1 + Math.sin(t.value * Math.PI * (state === 'responding' ? 4 : 2)) * amp;
    return { transform: [{ scale: pulse }] };
  });
  const glowStyle = useAnimatedStyle(() => {
    const base = state === 'listening' ? 0.36 : state === 'thinking' ? 0.34 : 0.24;
    const pulse = base + (Math.sin(t.value * Math.PI * 2) * 0.06 + 0.06);
    return { opacity: pulse };
  });

  const accentColor = state === 'listening' ? colors.chartSkyBlue : colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`AI orb, ${STATE_LABEL[state]}`}
      onPress={onTap}
      onLongPress={onLongPress}
      style={[styles.wrap, { width: size, height: size }]}
    >
      <Animated.View style={[styles.wrap, { width: size, height: size }, floatStyle]}>
        <Animated.View
          style={[
            styles.glow,
            {
              width: size * 0.9,
              height: size * 0.9,
              borderRadius: radii.pill,
              backgroundColor: accentColor,
            },
            glowStyle,
          ]}
        />

        <Animated.View
          style={[
            styles.ring,
            { width: size, height: size, borderRadius: radii.pill, borderColor: withAlpha(accentColor, 0.42) },
            ringA,
          ]}
        />
        <Animated.View
          style={[
            styles.ring,
            {
              width: size * 0.86,
              height: size * 0.86,
              borderRadius: radii.pill,
              borderColor: withAlpha(colors.chartSkyBlue, 0.55),
            },
            ringB,
          ]}
        />
        <Animated.View
          style={[
            styles.ring,
            {
              width: size * 0.72,
              height: size * 0.72,
              borderRadius: radii.pill,
              borderColor: colors.specularHighlight,
            },
            ringC,
          ]}
        />

        <Animated.View style={[styles.orbLayer, coreStyle]}>
          <LinearGradient
            colors={[colors.chartSkyBlue, accentColor, colors.onPrimaryContainer]}
            start={{ x: 0.15, y: 0.1 }}
            end={{ x: 0.9, y: 0.95 }}
            style={[
              styles.core,
              {
                width: inner,
                height: inner,
                borderRadius: radii.pill,
                shadowColor: accentColor,
              },
            ]}
          >
            <View
              style={[
                styles.specular,
                {
                  width: inner * 0.46,
                  height: inner * 0.24,
                  borderRadius: radii.pill,
                  backgroundColor: colors.specularHighlight,
                  top: inner * 0.14,
                  left: inner * 0.18,
                },
              ]}
            />
            {!compact ? (
              <View
                style={[
                  styles.caustic,
                  {
                    width: inner * 0.52,
                    height: inner * 0.52,
                    borderRadius: radii.pill,
                    borderColor: withAlpha('#FFFFFF', 0.28),
                  },
                ]}
              />
            ) : null}
          </LinearGradient>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  orbLayer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  specular: {
    position: 'absolute',
    transform: [{ rotate: '-24deg' }],
  },
  caustic: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    borderWidth: 1,
    borderTopColor: 'transparent',
    borderLeftColor: 'transparent',
  },
});
