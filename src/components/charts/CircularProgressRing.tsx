import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface CircularProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
  trackColor?: string;
  fromColor?: string;
  toColor?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Animated sweep-gradient progress ring (SVG + Reanimated). */
export function CircularProgressRing({
  value,
  size = 128,
  strokeWidth = 10,
  children,
  trackColor,
  fromColor,
  toColor,
  style,
  accessibilityLabel,
}: CircularProgressRingProps) {
  const { colors } = useTheme();
  const clamped = Math.min(1, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(clamped, {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View
      style={[styles.wrap, { width: size, height: size }, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="paios-ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={fromColor ?? colors.primary} />
            <Stop offset="1" stopColor={toColor ?? colors.onPrimaryContainer} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor ?? colors.surfaceVariant}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          opacity={0.7}
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#paios-ring-gradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
