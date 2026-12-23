import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radii, type } from '@/theme';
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

export function AnimatedDonutChart({
  data,
  size = 220,
  centerLabel,
  centerValue,
  onSelect,
}: AnimatedDonutChartProps) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const total = data.reduce((sum, slice) => sum + Math.max(0, slice.value), 0) || 1;

  const legend = useMemo(
    () =>
      data.map((slice, index) => ({
        ...slice,
        color: slice.color ?? ['#2B8FE6', '#1EA3B8', '#C99442', '#5D89B0', '#C86D63'][index % 5],
        pct: Math.round((Math.max(0, slice.value) / total) * 100),
      })),
    [data, total],
  );

  const active = legend.find((s) => s.key === selected) ?? null;

  return (
    <View style={styles.wrap}>
      <View style={[styles.ring, { width: size, height: size, borderRadius: radii.pill, borderColor: colors.borderSubtle }]}>
        <View style={[styles.inner, { width: size * 0.62, height: size * 0.62, borderRadius: radii.pill, backgroundColor: colors.surface }]}>
          <Text style={[type.headlineMedium, { color: colors.onSurface }]}>{active ? `${active.pct}%` : (centerValue ?? '')}</Text>
          <Text style={[type.labelSmall, { color: colors.mutedText }]}>{active ? active.label : (centerLabel ?? '')}</Text>
        </View>
      </View>
      <View style={styles.legend}>
        {legend.map((slice) => (
          <Pressable
            key={slice.key}
            onPress={() => { setSelected(slice.key); onSelect?.(slice.key); }}
            style={styles.row}
          >
            <View style={[styles.dot, { backgroundColor: slice.color }]} />
            <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>{slice.label}</Text>
            <Text style={[type.labelSmall, { color: colors.mutedText }]}>{slice.pct}%</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 12 },
  ring: { borderWidth: 14, alignItems: 'center', justifyContent: 'center' },
  inner: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  legend: { alignSelf: 'stretch', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: radii.pill },
});
