import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

/**
 * Full-screen Liquid Glass backdrop: a vertical base gradient plus three large
 * ambient radial glows. Static, GPU-friendly (no blur passes, no animation).
 */
export function LiquidGlassBackground({ children }: { children?: React.ReactNode }) {
  const { colors, glass, isDark } = useTheme();
  const { width, height } = useWindowDimensions();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.background, colors.surface, colors.background]}
        locations={[0, 0.52, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        width={width}
        height={height}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="paios-glow-primary" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={glass.glowPrimary} stopOpacity={isDark ? 0.9 : 0.75} />
            <Stop offset="0.55" stopColor={glass.glowPrimary} stopOpacity={isDark ? 0.32 : 0.22} />
            <Stop offset="1" stopColor={glass.glowPrimary} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="paios-glow-secondary" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={glass.glowSecondary} stopOpacity={isDark ? 0.8 : 0.6} />
            <Stop offset="0.6" stopColor={glass.glowSecondary} stopOpacity={isDark ? 0.26 : 0.16} />
            <Stop offset="1" stopColor={glass.glowSecondary} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="paios-glow-tertiary" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={glass.glowTertiary} stopOpacity={isDark ? 0.85 : 0.5} />
            <Stop offset="1" stopColor={glass.glowTertiary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={width * 0.12} cy={height * 0.08} r={width * 0.78} fill="url(#paios-glow-primary)" />
        <Circle cx={width * 1.02} cy={height * 0.42} r={width * 0.7} fill="url(#paios-glow-secondary)" />
        <Circle cx={width * 0.16} cy={height * 0.92} r={width * 0.62} fill="url(#paios-glow-tertiary)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
