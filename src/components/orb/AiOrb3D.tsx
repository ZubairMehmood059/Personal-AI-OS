import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Skia,
  multiply4,
  rotateX,
  rotateY,
  vec,
} from '@shopify/react-native-skia';
import {
  Easing,
  cancelAnimation,
  runOnJS,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';

import { useTheme } from '@/theme/ThemeProvider';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'responding';

export const ORB_STATES: OrbState[] = ['idle', 'listening', 'thinking', 'responding'];

/** One revolution in milliseconds, per `design.md` §2.3. */
const STATE_DURATION: Record<OrbState, number> = {
  idle: 14_000,
  listening: 5_000,
  thinking: 2_400,
  responding: 6_400,
};

const STATE_INTENSITY: Record<OrbState, number> = {
  idle: 0,
  listening: 0.45,
  thinking: 1,
  responding: 0.72,
};

const RING_TILTS = [-0.65, 0, 0.65];
const RING_TEMPO = [1, 0.72, 1.36];
const RING_DIRECTION = [1, -1, 1];
const INTERNAL_PARTICLES = [
  { speedX: 1, speedY: 2, phase: 0.2, radiusFactor: 0.44, size: 2.1 },
  { speedX: -2, speedY: 1, phase: 1.4, radiusFactor: 0.38, size: 1.7 },
  { speedX: 1, speedY: -2, phase: 2.7, radiusFactor: 0.5, size: 1.9 },
  { speedX: -1, speedY: -1, phase: 3.9, radiusFactor: 0.32, size: 1.5 },
  { speedX: 2, speedY: 1, phase: 5.1, radiusFactor: 0.46, size: 1.8 },
] as const;

export interface AiOrb3DProps {
  state?: OrbState;
  size?: number;
  compact?: boolean;
  onTap?: () => void;
  onLongPress?: () => void;
}

/**
 * Skia-rendered Living 3D AI Orb.
 *
 * Uses pre-allocated Skia paths transformed on the UI thread via Reanimated
 * shared values (Matrix4 precession, tilt, refraction caustic, internal sparks,
 * and state-synchronized breathing/glow) while respecting reduced-motion settings.
 */
export function AiOrb3D({
  state = 'idle',
  size = 180,
  compact = false,
  onTap,
  onLongPress,
}: AiOrb3DProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const center = size / 2;
  const sphereRadius = size * 0.265;
  const ringRadius = size * 0.355;

  const progress = useSharedValue(0);
  const breath = useSharedValue(0);
  const stateEnergy = useSharedValue(STATE_INTENSITY[state]);
  const isListening = useSharedValue(state === 'listening' ? 1 : 0);
  const isResponding = useSharedValue(state === 'responding' ? 1 : 0);
  const dragYaw = useSharedValue(0);
  const dragPitch = useSharedValue(0);
  const startYaw = useSharedValue(0);
  const startPitch = useSharedValue(0);

  useEffect(() => {
    stateEnergy.value = withSpring(STATE_INTENSITY[state], { damping: 16, stiffness: 160 });
    isListening.value = withTiming(state === 'listening' ? 1 : 0, { duration: 260 });
    isResponding.value = withTiming(state === 'responding' ? 1 : 0, { duration: 260 });

    cancelAnimation(progress);
    if (reducedMotion) {
      progress.value = 0.15;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: STATE_DURATION[state], easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [isListening, isResponding, progress, reducedMotion, state, stateEnergy]);

  useEffect(() => {
    cancelAnimation(breath);
    if (reducedMotion) {
      breath.value = 0.35;
      return;
    }
    breath.value = 0;
    breath.value = withRepeat(
      withTiming(1, { duration: 3_200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    return () => cancelAnimation(breath);
  }, [breath, reducedMotion]);

  const handleTap = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onTap?.();
  }, [onTap]);

  const handleLongPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onLongPress?.();
  }, [onLongPress]);

  const tap = Gesture.Tap()
    .maxDuration(280)
    .hitSlop({ left: 8, right: 8, top: 8, bottom: 8 })
    .onEnd((_event, success) => {
      'worklet';
      if (success) runOnJS(handleTap)();
    });

  const longPress = Gesture.LongPress()
    .minDuration(420)
    .hitSlop({ left: 8, right: 8, top: 8, bottom: 8 })
    .onStart(() => {
      'worklet';
      runOnJS(handleLongPress)();
    });

  const pan = Gesture.Pan()
    .minDistance(2)
    .onBegin(() => {
      'worklet';
      startYaw.value = dragYaw.value;
      startPitch.value = dragPitch.value;
    })
    .onUpdate((event) => {
      'worklet';
      dragYaw.value = Math.max(-45, Math.min(45, startYaw.value + event.translationX * 0.22));
      dragPitch.value = Math.max(-45, Math.min(45, startPitch.value + event.translationY * 0.18));
    })
    .onEnd(() => {
      'worklet';
      dragYaw.value = withSpring(0, { damping: 14, stiffness: 120 });
      dragPitch.value = withSpring(0, { damping: 14, stiffness: 120 });
    });

  const gesture = Gesture.Simultaneous(longPress, Gesture.Race(pan, tap));

  const ringPath = useMemo(() => Skia.Path.Circle(0, 0, ringRadius), [ringRadius]);
  const sphereClip = useMemo(() => Skia.Path.Circle(0, 0, sphereRadius * 0.96), [sphereRadius]);

  const highlightPath = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    builder.addArc(
      { x: -ringRadius, y: -ringRadius, width: ringRadius * 2, height: ringRadius * 2 },
      -70,
      150,
    );
    return builder.detach();
  }, [ringRadius]);

  const refractionArcPath = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    builder.addArc(
      { x: -sphereRadius * 0.72, y: -sphereRadius * 0.72, width: sphereRadius * 1.44, height: sphereRadius * 1.44 },
      25,
      115,
    );
    return builder.detach();
  }, [sphereRadius]);

  const meridianPath = useMemo(() => {
    return Skia.Path.Oval({
      x: -sphereRadius * 0.98,
      y: -sphereRadius * 0.34,
      width: sphereRadius * 1.96,
      height: sphereRadius * 0.68,
    });
  }, [sphereRadius]);

  const ringMatrix = (index: number) => {
    'worklet';
    const tilt = RING_TILTS[index] ?? 0;
    const tempo = RING_TEMPO[index] ?? 1;
    const direction = RING_DIRECTION[index] ?? 1;
    const spin = progress.value * Math.PI * 2 * tempo * direction;
    const autoYaw = Math.sin(progress.value * Math.PI * 2 * 0.22) * 0.28;
    const autoPitch = Math.cos(progress.value * Math.PI * 2 * 0.16) * 0.18;
    const yaw = (dragYaw.value * Math.PI) / 180 + autoYaw;
    const pitch = (dragPitch.value * Math.PI) / 180 + autoPitch;
    return multiply4(
      rotateY(yaw),
      multiply4(rotateX(pitch), multiply4(rotateY(spin), rotateX(tilt))),
    );
  };

  const ring0 = useDerivedValue(() => [{ matrix: ringMatrix(0) }]);
  const ring1 = useDerivedValue(() => [{ matrix: ringMatrix(1) }]);
  const ring2 = useDerivedValue(() => [{ matrix: ringMatrix(2) }]);

  const floatGroupTransform = useDerivedValue(() => {
    const floatY = reducedMotion ? 0 : (breath.value - 0.5) * size * 0.032;
    return [{ translateX: center }, { translateY: center + floatY }];
  });

  const sphereTransform = useDerivedValue(() => {
    const harmonic = isResponding.value * Math.sin(progress.value * Math.PI * 6) * 0.032;
    const scale = 1.01 + breath.value * (0.045 + stateEnergy.value * 0.025) + harmonic;
    return [{ scale }];
  });

  const refractionTransform = useDerivedValue(() => [
    { rotate: progress.value * Math.PI * 2 * (1 + stateEnergy.value * 0.4) },
  ]);

  const haloRadius = useDerivedValue(
    () => size * (0.39 + breath.value * 0.035 + stateEnergy.value * 0.04),
  );

  const pulseRingRadius = useDerivedValue(
    () => ringRadius * (1.06 + (breath.value * 0.16 * (0.4 + isListening.value * 0.8 + isResponding.value * 0.6))),
  );

  const pulseRingOpacity = useDerivedValue(
    () => (isListening.value * 0.42 + isResponding.value * 0.34) * (1 - breath.value * 0.55),
  );

  const rotate = useDerivedValue(() => {
    const autoYaw = Math.sin(progress.value * Math.PI * 2 * 0.22) * 0.28;
    const autoPitch = Math.cos(progress.value * Math.PI * 2 * 0.16) * 0.18;
    const yaw = (dragYaw.value * Math.PI) / 180 + autoYaw;
    const pitch = (dragPitch.value * Math.PI) / 180 + autoPitch;
    return [{ matrix: multiply4(rotateY(yaw), rotateX(pitch)) }];
  });

  const accent = state === 'listening' ? colors.chartSkyBlue : colors.primary;
  const accentSoft = isDark ? colors.onPrimaryContainer : colors.primary;
  const coreLight = isDark ? 'rgba(208, 238, 255, 0.94)' : 'rgba(255, 255, 255, 0.97)';
  const sphereTop =
    state === 'thinking'
      ? isDark
        ? 'rgba(110, 198, 255, 0.44)'
        : 'rgba(120, 200, 255, 0.58)'
      : isDark
        ? 'rgba(86, 184, 255, 0.36)'
        : 'rgba(140, 210, 255, 0.52)';
  const sphereBottom = isDark ? 'rgba(4, 20, 36, 0.6)' : 'rgba(6, 55, 96, 0.3)';
  const ringFront = isDark ? 'rgba(148, 218, 255, 0.94)' : 'rgba(10, 122, 216, 0.92)';
  const ringBack = isDark ? 'rgba(86, 184, 255, 0.34)' : 'rgba(10, 122, 216, 0.32)';
  const highlight = isDark ? 'rgba(210, 244, 255, 0.88)' : 'rgba(255, 255, 255, 0.95)';

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.wrap, { width: size, height: size }]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`AI assistant orb, ${state}`}
        accessibilityHint="Tap to open the assistant. Drag to rotate."
      >
        <Canvas style={{ width: size, height: size }}>
          <Circle cx={center} cy={center} r={size * 0.49}>
            <RadialGradient
              c={vec(center, center)}
              r={size * 0.49}
              colors={[withOpacity(accent, 0.24), withOpacity(accent, 0)]}
            />
          </Circle>
          <Circle cx={center} cy={center} r={haloRadius}>
            <RadialGradient
              c={vec(center, center)}
              r={size * 0.44}
              colors={[withOpacity(accent, 0.32), withOpacity(accent, 0)]}
            />
          </Circle>

          <Group transform={floatGroupTransform}>
            {/* Listening / Responding ambient pulse wave */}
            <Circle
              cx={0}
              cy={0}
              r={pulseRingRadius}
              style="stroke"
              strokeWidth={1.4}
              color={accent}
              opacity={pulseRingOpacity}
            />

            <Group transform={rotate}>
              <Group transform={ring2}>
                <Path path={ringPath} style="stroke" strokeWidth={1} color={ringBack} />
              </Group>
              <Group transform={ring0}>
                <Path path={ringPath} style="stroke" strokeWidth={1} color={ringBack} />
                <Path path={highlightPath} style="stroke" strokeWidth={1.7} strokeCap="round">
                  <LinearGradient
                    start={vec(-ringRadius, -ringRadius)}
                    end={vec(ringRadius, ringRadius)}
                    colors={[withOpacity(accentSoft, 0.1), ringFront, withOpacity(accent, 0.15)]}
                  />
                </Path>
              </Group>
              <Group transform={ring1}>
                <Path path={ringPath} style="stroke" strokeWidth={1.2} color={ringBack} />
                <Path path={highlightPath} style="stroke" strokeWidth={2} strokeCap="round">
                  <LinearGradient
                    start={vec(-ringRadius, ringRadius)}
                    end={vec(ringRadius, -ringRadius)}
                    colors={[withOpacity(accentSoft, 0.08), ringFront, withOpacity(accent, 0.1)]}
                  />
                </Path>
                {!compact && !reducedMotion
                  ? [0, 1, 2, 3, 4, 5].map((index) => (
                      <OrbMote
                        key={index}
                        index={index}
                        radius={ringRadius * 1.01}
                        progress={progress}
                        color={highlight}
                      />
                    ))
                  : null}
              </Group>
            </Group>

            <Group transform={sphereTransform}>
              <Circle cx={0} cy={0} r={sphereRadius}>
                <RadialGradient
                  c={vec(-sphereRadius * 0.32, -sphereRadius * 0.42)}
                  r={sphereRadius * 1.55}
                  colors={[coreLight, sphereTop, sphereBottom]}
                  positions={[0, 0.42, 1]}
                />
              </Circle>

              {/* Clipped internal glass refraction & particles */}
              <Group clip={sphereClip}>
                <Group transform={refractionTransform}>
                  <Path
                    path={refractionArcPath}
                    style="stroke"
                    strokeWidth={2.2}
                    strokeCap="round"
                    color={withOpacity(highlight, isDark ? 0.32 : 0.42)}
                  />
                </Group>
                {!compact && !reducedMotion
                  ? INTERNAL_PARTICLES.map((particle, idx) => (
                      <InternalSpark
                        key={idx}
                        particle={particle}
                        sphereRadius={sphereRadius}
                        progress={progress}
                        color={highlight}
                      />
                    ))
                  : null}
              </Group>

              <Circle
                cx={0}
                cy={0}
                r={sphereRadius}
                style="stroke"
                strokeWidth={1.1}
                color={withOpacity(accent, 0.6)}
              />
              <Group transform={rotate}>
                <Path
                  path={meridianPath}
                  style="stroke"
                  strokeWidth={0.9}
                  color={withOpacity(accent, 0.4)}
                />
              </Group>
              <Path path={specularArc(sphereRadius)} style="stroke" strokeWidth={1.5} strokeCap="round">
                <LinearGradient
                  start={vec(-sphereRadius, -sphereRadius)}
                  end={vec(sphereRadius, sphereRadius * 0.2)}
                  colors={[highlight, withOpacity(highlight, 0)]}
                />
              </Path>
            </Group>
          </Group>
        </Canvas>
      </View>
    </GestureDetector>
  );
}

function InternalSpark({
  particle,
  sphereRadius,
  progress,
  color,
}: {
  particle: (typeof INTERNAL_PARTICLES)[number];
  sphereRadius: number;
  progress: { value: number };
  color: string;
}) {
  const cx = useDerivedValue(
    () => Math.cos(progress.value * Math.PI * 2 * particle.speedX + particle.phase) * sphereRadius * particle.radiusFactor,
  );
  const cy = useDerivedValue(
    () => Math.sin(progress.value * Math.PI * 2 * particle.speedY + particle.phase) * sphereRadius * particle.radiusFactor,
  );
  const opacity = useDerivedValue(
    () => 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(progress.value * Math.PI * 2 + particle.phase)),
  );
  return <Circle cx={cx} cy={cy} r={particle.size} color={color} opacity={opacity} />;
}

function OrbMote({
  index,
  radius,
  progress,
  color,
}: {
  index: number;
  radius: number;
  progress: { value: number };
  color: string;
}) {
  const angle = (index / 6) * Math.PI * 2;
  const cx = Math.cos(angle) * radius;
  const cy = Math.sin(angle) * radius;

  const pulse = useDerivedValue(() => {
    const wave = 0.5 + 0.5 * Math.sin(progress.value * Math.PI * 2 + index * 1.15);
    return 0.25 + wave * 0.75;
  });

  const moteRadius = useDerivedValue(() => 1.1 + pulse.value * 1.7);

  return <Circle cx={cx} cy={cy} r={moteRadius} color={color} opacity={pulse} />;
}

function specularArc(radius: number) {
  const builder = Skia.PathBuilder.Make();
  builder.addArc(
    { x: -radius * 0.92, y: -radius * 0.92, width: radius * 1.84, height: radius * 1.84 },
    -150,
    96,
  );
  return builder.detach();
}

function withOpacity(color: string, alpha: number) {
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 8) hex = hex.slice(0, 6);
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const match = /^rgba?\(([^)]+)\)$/.exec(color);
  if (match) {
    const parts = match[1]?.split(',') ?? [];
    if (parts.length >= 3) return `rgba(${parts[0]?.trim()}, ${parts[1]?.trim()}, ${parts[2]?.trim()}, ${alpha})`;
  }
  return color;
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
