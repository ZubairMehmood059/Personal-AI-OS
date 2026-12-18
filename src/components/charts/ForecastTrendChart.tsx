import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  LinearGradient,
  Path,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { type } from '@/theme';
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

/**
 * Dual-series trend chart: solid history and a dashed projection, drawn on
 * Skia with a wipe-in reveal clip that runs on the UI thread.
 */
export function ForecastTrendChart({
  data,
  width,
  height = 180,
  formatValue,
}: ForecastTrendChartProps) {
  const { colors } = useTheme();
  const reveal = useSharedValue(0);

  useEffect(() => {
    reveal.value = 0;
    reveal.value = withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) });
  }, [data, reveal]);

  const chart = useMemo(() => {
    const innerWidth = width - PADDING.left - PADDING.right;
    const innerHeight = height - PADDING.top - PADDING.bottom;
    const values = data.flatMap((point) => [point.actual, point.projected].filter(isNumber));
    const max = Math.max(1, ...values);
    const min = Math.min(...values, 0);

    const pointFor = (value: number, index: number) => {
      const x =
        PADDING.left + (data.length <= 1 ? 0 : (index / (data.length - 1)) * innerWidth);
      const y =
        PADDING.top + innerHeight - ((value - min) / Math.max(1, max - min)) * innerHeight;
      return vec(x, y);
    };

    const actualPoints = data
      .map((point, index) => (isNumber(point.actual) ? pointFor(point.actual, index) : null))
      .filter((point): point is ReturnType<typeof vec> => point !== null);

    const projectedPoints = data
      .map((point, index) => {
        const value = point.projected ?? point.actual;
        return isNumber(value) ? pointFor(value, index) : null;
      })
      .filter((point): point is ReturnType<typeof vec> => point !== null);

    const actualPath = smoothPath(actualPoints);
    const projectedPath = smoothPath(projectedPoints);

    const areaBuilder = Skia.PathBuilder.Make();
    const first = actualPoints[0];
    const last = actualPoints[actualPoints.length - 1];
    if (first && last) {
      areaBuilder.moveTo(first.x, height - PADDING.bottom);
      areaBuilder.lineTo(first.x, first.y);
      for (let i = 1; i < actualPoints.length; i += 1) {
        const point = actualPoints[i];
        if (point) areaBuilder.lineTo(point.x, point.y);
      }
      areaBuilder.lineTo(last.x, height - PADDING.bottom);
      areaBuilder.close();
    }
    const areaPath = areaBuilder.detach();

    const projectionStart = data.findIndex((point) => isNumber(point.projected));
    return {
      actualPath,
      projectedPath,
      areaPath,
      lastActual: last,
      projectionStart,
      gridLines: [0, 1, 2].map((line) => {
        const y = PADDING.top + (innerHeight / 2) * line;
        return { y, key: `grid-${line}` };
      }),
    };
  }, [data, height, width]);

  const clip = useDerivedValue(() => ({
    x: 0,
    y: 0,
    width: width * reveal.value,
    height,
  }));

  const lastValue = data[data.length - 1];
  const endLabel =
    lastValue && isNumber(lastValue.actual)
      ? formatValue
        ? formatValue(lastValue.actual)
        : String(lastValue.actual)
      : '';

  return (
    <View style={{ width, height }}>
      <Canvas style={{ width, height }}>
        {chart.gridLines.map((line) => (
          <Path
            key={line.key}
            path={gridLine(width, line.y)}
            style="stroke"
            strokeWidth={1}
            color={colors.borderSubtle}
            opacity={0.55}
          >
            <DashPathEffect intervals={[3, 6]} />
          </Path>
        ))}
        <Group clip={clip}>
          <Path path={chart.areaPath} style="fill">
            <LinearGradient
              start={vec(0, PADDING.top)}
              end={vec(0, height)}
              colors={[withOpacity(colors.primary, 0.3), withOpacity(colors.primary, 0)]}
            />
          </Path>
          {chart.projectedPath ? (
            <Path
              path={chart.projectedPath}
              style="stroke"
              strokeWidth={2}
              strokeCap="round"
              color={colors.chartCerulean}
              opacity={0.85}
            >
              <DashPathEffect intervals={[6, 6]} />
            </Path>
          ) : null}
          <Path
            path={chart.actualPath}
            style="stroke"
            strokeWidth={2.6}
            strokeCap="round"
            color={colors.primary}
          />
          {chart.lastActual ? (
            <>
              <Circle
                cx={chart.lastActual.x}
                cy={chart.lastActual.y}
                r={9}
                color={withOpacity(colors.primary, 0.18)}
              />
              <Circle
                cx={chart.lastActual.x}
                cy={chart.lastActual.y}
                r={4.2}
                color={colors.primary}
              />
              <Circle
                cx={chart.lastActual.x}
                cy={chart.lastActual.y}
                r={1.9}
                color={colors.surface}
              />
            </>
          ) : null}
        </Group>
      </Canvas>
      <View style={styles.axis} pointerEvents="none">
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>{data[0]?.label ?? ''}</Text>
        <Text style={[type.monoSmall, { color: colors.primary }]}>{endLabel}</Text>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          {data[data.length - 1]?.label ?? ''}
        </Text>
      </View>
    </View>
  );
}

function smoothPath(points: ReturnType<typeof vec>[]) {
  const builder = Skia.PathBuilder.Make();
  const first = points[0];
  if (!first) return builder.detach();
  builder.moveTo(first.x, first.y);
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    if (!current || !next) continue;
    const midX = (current.x + next.x) / 2;
    builder.cubicTo(midX, current.y, midX, next.y, next.x, next.y);
  }
  return builder.detach();
}

function gridLine(width: number, y: number) {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(0, y);
  builder.lineTo(width, y);
  return builder.detach();
}

function isNumber(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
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
  axis: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: PADDING.bottom,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
});
