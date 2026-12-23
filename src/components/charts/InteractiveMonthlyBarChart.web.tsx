import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radii, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface BarDatum {
  key: string;
  label: string;
  value: number;
}

export interface InteractiveMonthlyBarChartProps {
  data: BarDatum[];
  width: number;
  height?: number;
  formatValue?: (value: number) => string;
  onSelect?: (key: string) => void;
}

const LABEL_HEIGHT = 26;
const TOP_PADDING = 18;

export function InteractiveMonthlyBarChart({
  data,
  width,
  height = 190,
  formatValue,
  onSelect,
}: InteractiveMonthlyBarChartProps) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(data[data.length - 1]?.key ?? null);
  const max = Math.max(1, ...data.map((datum) => datum.value)) * 1.12;
  const baseline = height - LABEL_HEIGHT;
  const usableHeight = baseline - TOP_PADDING;
  const slot = width / Math.max(1, data.length);
  const barWidth = Math.min(34, slot * 0.52);
  const fmt = formatValue ?? ((v: number) => String(v));
  const active = data.find((d) => d.key === selected) ?? data[data.length - 1];

  return (
    <View style={{ width }}>
      {active ? (
        <Text style={[type.labelMedium, { color: colors.onSurface, marginBottom: 6 }]}>
          {active.label}: {fmt(active.value)}
        </Text>
      ) : null}
      <View style={[styles.bars, { height: baseline }]}>
        {data.map((d) => {
          const h = Math.max(6, (d.value / max) * usableHeight);
          const isActive = d.key === selected;
          return (
            <Pressable
              key={d.key}
              onPress={() => { setSelected(d.key); onSelect?.(d.key); }}
              style={[styles.col, { width: slot }]}
            >
              <View style={[styles.bar, { height: h, width: barWidth, backgroundColor: isActive ? colors.primary : colors.primary + '88' }]} />
              <Text style={[type.labelSmall, { color: isActive ? colors.onSurface : colors.mutedText, marginTop: 6 }]} numberOfLines={1}>
                {d.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  col: { alignItems: 'center', justifyContent: 'flex-end' },
  bar: { borderRadius: radii.extraSmall, minWidth: 6 },
});
