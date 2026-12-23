import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radii, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface ForecastPoint {
  label: string;
  actual?: number;
  projected?: number;
}

export interface ForecastTrendChartProps {
  data: ForecastPoint[];
  width: number;
  height?: number;
  formatValue?: (value: number) => string;
}

const PADDING = { top: 18, bottom: 24, left: 4, right: 4 };

export function ForecastTrendChart({ data, width, height = 180, formatValue }: ForecastTrendChartProps) {
  const { colors } = useTheme();
  const fmt = formatValue ?? ((v: number) => String(v));
  const { max, min } = useMemo(() => {
    const values = data.flatMap((p) => [p.actual, p.projected].filter((v): v is number => typeof v === 'number'));
    return { max: Math.max(1, ...values), min: Math.min(0, ...values) };
  }, [data]);
  const range = Math.max(1, max - min);
  const innerHeight = height - PADDING.top - PADDING.bottom;
  const slot = (width - PADDING.left - PADDING.right) / Math.max(1, data.length);

  return (
    <View style={{ width }}>
      <View style={[styles.plot, { height }]}>
        {data.map((point, i) => {
          const actual = typeof point.actual === 'number' ? point.actual : null;
          const projected = typeof point.projected === 'number' ? point.projected : null;
          const aH = actual == null ? 0 : ((actual - min) / range) * innerHeight;
          const pH = projected == null ? 0 : ((projected - min) / range) * innerHeight;
          return (
            <View key={`${point.label}-${i}`} style={[styles.col, { width: slot }]}>
              <View style={styles.barArea}>
                {actual != null ? <View style={[styles.actual, { height: Math.max(3, aH), backgroundColor: colors.primary }]} /> : null}
                {projected != null ? <View style={[styles.projected, { height: Math.max(3, pH), borderColor: colors.chartIceSlate ?? colors.mutedText }]} /> : null}
              </View>
              <Text style={[type.labelSmall, { color: colors.mutedText, marginTop: 4 }]} numberOfLines={1}>{point.label}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.meta}>
        <Text style={[type.labelSmall, { color: colors.primary }]}>Actual</Text>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>Projected  ·  {fmt(min)}–{fmt(max)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: PADDING.top, paddingBottom: PADDING.bottom },
  col: { alignItems: 'center', justifyContent: 'flex-end' },
  barArea: { flex: 1, width: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3 },
  actual: { width: 8, borderRadius: radii.pill },
  projected: { width: 8, borderRadius: radii.pill, borderWidth: 1.5, backgroundColor: 'transparent' },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
