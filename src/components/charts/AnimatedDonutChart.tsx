import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { runOnJS } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color?: string;
}

export interface AnimatedDonutChartProps {
  data: DonutSlice[];
  size?: number;
  strokeWidth?: number;
  centerLabel?: string;
  centerValue?: string;
  onSelect?: (key: string) => void;
}

interface SliceGeometry {
  key: string;
  label: string;
  value: number;
  color: string;
  start: number;
  sweep: number;
  path: ReturnType<typeof Skia.Path.Make>;
}

/** Interactive donut chart with polar tap detection (Skia). */
export function AnimatedDonutChart({
  data,
  size = 220,
  strokeWidth = 24,
  centerLabel,
  centerValue,
  onSelect,
}: AnimatedDonutChartProps) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);

  const total = data.reduce((sum, slice) => sum + Math.max(0, slice.value), 0);

  const slices = useMemo<SliceGeometry[]>(() => {
    const radius = (size - strokeWidth) / 2;
    let angle = -90;
    return data.map((slice, index) => {
      const share = total > 0 ? Math.max(0, slice.value) / total : 0;
      const sweep = share * 360;
      const builder = Skia.PathBuilder.Make();
      builder.addArc(
        { x: size / 2 - radius, y: size / 2 - radius, width: radius * 2, height: radius * 2 },
        angle,
        Math.max(sweep - 0.8, 0.4),
      );
      const path = builder.detach();
      angle += sweep;
      return {
        key: slice.key,
        label: slice.label,
        value: slice.value,
        color: slice.color ?? paletteColor(index, colors),
        start: angle - sweep,
        sweep,
        path,
      };
    });
  }, [colors, data, size, strokeWidth, total]);

  const active = slices.find((slice) => slice.key === selected) ?? null;

  const handleTap = (x: number, y: number) => {
    const dx = x - size / 2;
    const dy = y - size / 2;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const outer = (size - strokeWidth) / 2 + strokeWidth / 2;
    const inner = (size - strokeWidth) / 2 - strokeWidth / 2;
    if (distance < inner || distance > outer + 8) {
      setSelected(null);
      return;
    }
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const hit = slices.find((slice) => {
      const start = ((slice.start % 360) + 360) % 360;
      const end = start + slice.sweep;
      return end > 360 ? angle >= start || angle <= end - 360 : angle >= start && angle <= end;
    });
    if (!hit) return;
    const next = hit.key === selected ? null : hit.key;
    setSelected(next);
    if (next) onSelect?.(next);
  };

  const gesture = Gesture.Tap().onEnd((event) => {
    'worklet';
    runOnJS(handleTap)(event.x, event.y);
  });

  const activeShare = active && total > 0 ? Math.round((active.value / total) * 100) : null;

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.wrap, { width: size, height: size }]}>
        <Canvas style={{ width: size, height: size }}>
          {slices.map((slice) => {
            const isActive = slice.key === selected;
            const dimmed = selected != null && !isActive;
            return (
              <Path
                key={slice.key}
                path={slice.path}
                style="stroke"
                strokeWidth={isActive ? strokeWidth + 6 : strokeWidth}
                strokeCap="butt"
                color={slice.color}
                opacity={dimmed ? 0.38 : 1}
              />
            );
          })}
        </Canvas>
        <View style={styles.center} pointerEvents="none">
          <Text style={[type.labelSmall, { color: colors.mutedText }]}>
            {active ? active.label : centerLabel ?? 'Total'}
          </Text>
          <Text style={[type.monoMedium, { color: colors.onSurface }]}>
            {active ? `${activeShare ?? 0}%` : centerValue ?? ''}
          </Text>
        </View>
      </View>
    </GestureDetector>
  );
}

function paletteColor(index: number, colors: ReturnType<typeof useTheme>['colors']) {
  const palette = [
    colors.chartSkyBlue,
    colors.chartCerulean,
    colors.chartWarmGold,
    colors.chartIceSlate,
    colors.chartCoral,
  ];
  return palette[index % palette.length] ?? colors.primary;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center', gap: 2 },
});
