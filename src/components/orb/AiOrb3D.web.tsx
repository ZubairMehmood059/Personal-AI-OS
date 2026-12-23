import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { radii } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'responding';
export const ORB_STATES: OrbState[] = ['idle', 'listening', 'thinking', 'responding'];

export interface AiOrb3DProps {
  state?: OrbState;
  onTap?: () => void;
  onLongPress?: () => void;
  onStateChange?: (state: OrbState) => void;
  size?: number;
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
 * Web fallback for the native Skia 3D orb. Keeps the same API and a
 * visually coherent 3D-rotating presence; the full Skia orb renders on Android/iOS.
 */
export function AiOrb3D({ state = 'idle', onTap, onLongPress, size = 220 }: AiOrb3DProps) {
  const { colors } = useTheme();
  const t = useSharedValue(0);
  const inner = size * 0.64;

  useEffect(() => {
    t.value = 0;
    t.value = withRepeat(
      withTiming(1, { duration: DURATION[state], easing: Easing.linear }),
      -1,
      false,
    );
  }, [state, t]);

  const ringA = useAnimatedStyle(() => {
    const deg = t.value * 360;
    return {
      transform: [
        { perspective: 900 },
        { rotateX: '68deg' },
        { rotateZ: `${deg}deg` },
      ],
      opacity: 0.95,
    };
  });
  const ringB = useAnimatedStyle(() => {
    const deg = -t.value * 360 * 0.8;
    return {
      transform: [
        { perspective: 900 },
        { rotateY: '68deg' },
        { rotateZ: `${deg}deg` },
      ],
      opacity: 0.85,
    };
  });
  const ringC = useAnimatedStyle(() => {
    const deg = t.value * 360 * 1.2;
    return {
      transform: [
        { perspective: 900 },
        { rotateX: '58deg' },
        { rotateY: '24deg' },
        { rotateZ: `${deg}deg` },
      ],
      opacity: 0.7,
    };
  });
  const coreStyle = useAnimatedStyle(() => {
    const pulse = 1 + Math.sin(t.value * Math.PI * 2) * 0.03;
    return {
      transform: [{ scale: pulse }],
    };
  });
  const glowStyle = useAnimatedStyle(() => {
    const pulse = 0.28 + (Math.sin(t.value * Math.PI * 2) * 0.06 + 0.06);
    return { opacity: pulse };
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`AI orb, ${STATE_LABEL[state]}`}
      onPress={onTap}
      onLongPress={onLongPress}
      style={[styles.wrap, { width: size, height: size }]}
    >
      <Animated.View style={[styles.glow, { width: size * 0.9, height: size * 0.9, borderRadius: radii.pill, backgroundColor: colors.primary }, glowStyle]} />

      <Animated.View
        style={[
          styles.ring,
          { width: size, height: size, borderRadius: radii.pill, borderColor: colors.primary + '66' },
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
            borderColor: colors.chartSkyBlue + '88',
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
          colors={[colors.chartSkyBlue, colors.primary, colors.onPrimaryContainer]}
          start={{ x: 0.15, y: 0.1 }}
          end={{ x: 0.9, y: 0.95 }}
          style={[
            styles.core,
            {
              width: inner,
              height: inner,
              borderRadius: radii.pill,
              shadowColor: colors.primary,
            },
          ]}
        >
          <View
            style={[styles.specular, { width: inner * 0.55, height: inner * 0.3, borderRadius: radii.pill }]}
          />
          <View
            style={[
              styles.rimLight,
              {
                width: inner * 0.72,
                height: inner * 0.72,
                borderRadius: radii.pill,
                borderColor: colors.specularHighlight,
              },
            ]}
          />
          <View style={[styles.equator, { width: inner * 0.92, height: inner * 0.34, borderRadius: radii.pill, borderColor: 'rgba(255,255,255,0.22)' }]} />
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glow: {
    position: 'absolute',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
  },
  specular: {
    position: 'absolute',
    top: '14%',
    left: '16%',
    backgroundColor: 'rgba(255,255,255,0.32)',
    transform: [{ rotate: '-24deg' }],
  },
  rimLight: {
    position: 'absolute',
    borderWidth: 1,
    opacity: 0.35,
  },
  equator: {
    position: 'absolute',
    borderWidth: 1,
    transform: [{ rotateX: '72deg' }],
  },
});
