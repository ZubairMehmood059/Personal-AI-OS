import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Canvas,
  Group,
  LinearGradient,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import {
  Easing,
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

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

/** Interactive 6-month column chart (Skia) with a floating readout. */
export function InteractiveMonthlyBarChart({
  data,
  width,
  height = 190,
  formatValue,
  onSelect,
}: InteractiveMonthlyBarChartProps) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(data[data.length - 1]?.key ?? null);
  const reveal = useSharedValue(0);

  useEffect(() => {
    reveal.value = 0;
    reveal.value = withTiming(1, { duration: 850, easing: Easing.out(Easing.cubic) });
  }, [data, reveal]);

  const max = Math.max(1, ...data.map((datum) => datum.value)) * 1.12;
  const baseline = height - LABEL_HEIGHT;
  const usableHeight = baseline - TOP_PADDING;
  const slot = width / Math.max(1, data.length);
  const barWidth = Math.min(34, slot * 0.52);

  const bars = useMemo(
    () =>
      data.map((datum, index) => {
        const barHeight = Math.max(4, (datum.value / max) * usableHeight);
        const centerX = slot * index + slot / 2;
        return {
          ...datum,
          index,
          barHeight,
          centerX,
          x: centerX - barWidth / 2,
          isSelected: datum.key === selected,
        };
      }),
    [barWidth, data, max, selected, slot, usableHeight],
  );

  const selectedDatum = bars.find((bar) => bar.isSelected) ?? null;
  const readout = selectedDatum
    ? formatValue
      ? formatValue(selectedDatum.value)
      : selectedDatum.value.toLocaleString()
    : '';

  const select = (key: string) => {
    setSelected(key);
    onSelect?.(key);
  };

  const gesture = Gesture.Tap().onEnd((event) => {
    'worklet';
    const index = Math.max(0, Math.min(data.length - 1, Math.floor(event.x / slot)));
    const datum = data[index];
    if (!datum) return;
    runOnJS(select)(datum.key);
  });

  return (
    <View style={{ width, height }}>
      <Canvas style={{ width, height }}>
        <Group>
          {[0, 1, 2, 3].map((line) => {
            const y = TOP_PADDING + (usableHeight / 3) * line;
            return (
              <RoundedRect
                key={`grid-${line}`}
                x={0}
                y={y}
                width={width}
                height={1}
                r={0.5}
                color={colors.borderSubtle}
                opacity={0.5}
              />
            );
          })}
          {bars.map((bar) => (
            <BarColumn
              key={bar.key}
              bar={bar}
              baseline={baseline}
              barWidth={barWidth}
              reveal={reveal}
              primary={colors.primary}
              secondary={colors.chartCerulean}
              rim={colors.specularHighlight}
            />
          ))}
        </Group>
      </Canvas>
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} />
      </GestureDetector>
      {selectedDatum ? (
        <View
          pointerEvents="none"
          style={[
            styles.tooltip,
            {
              left: Math.min(Math.max(0, selectedDatum.centerX - 46), Math.max(0, width - 92)),
              borderColor: colors.borderSubtle,
              backgroundColor: colors.glassSurfaceElevated,
            },
          ]}
        >
          <Text style={[type.labelSmall, { color: colors.mutedText }]}>{selectedDatum.label}</Text>
          <Text style={[type.monoSmall, { color: colors.onSurface }]}>{readout}</Text>
        </View>
      ) : null}
      <View style={styles.labels} pointerEvents="none">
        {data.map((datum) => (
          <Text
            key={datum.key}
            style={[
              type.labelSmall,
              styles.label,
              { color: datum.key === selected ? colors.primary : colors.mutedText },
            ]}
          >
            {datum.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

interface BarColumnProps {
  bar: {
    key: string;
    index: number;
    barHeight: number;
    centerX: number;
    x: number;
    isSelected: boolean;
  };
  baseline: number;
  barWidth: number;
  reveal: { value: number };
  primary: string;
  secondary: string;
  rim: string;
}

function BarColumn({
  bar,
  baseline,
  barWidth,
  reveal,
  primary,
  secondary,
  rim,
}: BarColumnProps) {
  const transform = useDerivedValue(() => {
    // Each column starts ~70 ms after the previous one and grows over roughly
    // 66% of the reveal window, so the group settles as one gesture.
    const stagger = bar.index * 0.07;
    const value = Math.max(0, Math.min(1, (reveal.value - stagger) / 0.66));
    return [{ scaleY: value }];
  });

  return (
    <Group origin={vec(bar.centerX, baseline)} transform={transform}>
      <RoundedRect
        x={bar.x}
        y={baseline - bar.barHeight}
        width={barWidth}
        height={bar.barHeight}
        r={8}
      >
        <LinearGradient
          start={vec(bar.centerX, baseline - bar.barHeight)}
          end={vec(bar.centerX, baseline)}
          colors={
            bar.isSelected
              ? [primary, secondary]
              : [withOpacity(primary, 0.62), withOpacity(primary, 0.24)]
          }
        />
      </RoundedRect>
      {bar.isSelected ? (
        <RoundedRect
          x={bar.x}
          y={baseline - bar.barHeight}
          width={barWidth}
          height={bar.barHeight}
          r={8}
          style="stroke"
          strokeWidth={1.2}
          color={rim}
        />
      ) : null}
    </Group>
  );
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
  return color;
}

const styles = StyleSheet.create({
  tooltip: {
    position: 'absolute',
    top: 0,
    width: 92,
    borderRadius: radii.small,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 1,
  },
  labels: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: LABEL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  label: { flex: 1, textAlign: 'center' },
});
