import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Redirect } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Check from 'lucide-react-native/dist/esm/icons/check.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';

import {
  AnimatedDonutChart,
  CircularProgressRing,
  ForecastTrendChart,
  InteractiveMonthlyBarChart,
} from '@/components/charts';
import {
  GlassChip,
  GlassDivider,
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  GlassSearchField,
  GlassSectionHeader,
  GlassSegmentedControl,
  GlassSlider,
  GlassTextField,
  LiquidGlassBackground,
  LiquidGlassCard,
  SkeletonGlassBlock,
  StatusDotBadge,
} from '@/components/glass';
import { AiOrb3D, ORB_STATES, type OrbState } from '@/components/orb/AiOrb3D';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamily, fontSizes, lineHeights, layout, radii, spacing, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const BAR_DATA = [
  { key: 'jul', label: 'Jul', value: 4200 },
  { key: 'aug', label: 'Aug', value: 5100 },
  { key: 'sep', label: 'Sep', value: 4650 },
  { key: 'oct', label: 'Oct', value: 6200 },
  { key: 'nov', label: 'Nov', value: 5480 },
  { key: 'dec', label: 'Dec', value: 7050 },
];

const FORECAST_DATA = [
  { label: 'Jul', actual: 4200 },
  { label: 'Aug', actual: 5100 },
  { label: 'Sep', actual: 4650 },
  { label: 'Oct', actual: 6200 },
  { label: 'Nov', actual: 5480, projected: 5480 },
  { label: 'Dec', projected: 6400 },
  { label: 'Jan', projected: 7250 },
];

const DONUT_DATA = [
  { key: 'study', label: 'Study', value: 38 },
  { key: 'living', label: 'Living', value: 27 },
  { key: 'tools', label: 'Tools', value: 19 },
  { key: 'other', label: 'Other', value: 16 },
];

export default function GalleryRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <GalleryScreen />;
}

function GalleryScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const chartWidth = Math.min(Math.max(280, width - spacing.lg * 2 - spacing.lg * 2), 560);

  const [segment, setSegment] = useState<'overview' | 'trailing' | 'goals'>('overview');
  const [chip, setChip] = useState('All');
  const [slider, setSlider] = useState(0.62);
  const [search, setSearch] = useState('');
  const [field, setField] = useState('Weekly review');
  const [orbState, setOrbState] = useState<OrbState>('idle');

  return (
    <LiquidGlassBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + 8,
            paddingBottom: insets.bottom + spacing.xxl,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <GlassIconButton
              accessibilityLabel="Back"
              onPress={() => safeBack('/(tabs)')}
              icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
            />
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>DEVELOPMENT</Text>
              <Text style={[type.headlineMedium, { color: colors.onSurface }]}>
                Component gallery
              </Text>
            </View>
            <GlassPillBadge label={isDark ? 'DARK' : 'LIGHT'} tone="accent" />
          </View>

          <TypographySection />
          <PaletteSection />

          <GlassSectionHeader eyebrow="MATERIAL" title="Surfaces & controls" />
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.stack}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>Liquid Glass card</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                Fill, top sheen, bottom depth, hairline rim, 0.985 press spring.
              </Text>
              <GlassDivider />
              <View style={styles.row}>
                <GlassPrimaryButton label="Primary" onPress={() => {}} />
                <GlassOutlinedButton label="Outlined" onPress={() => {}} />
              </View>
              <View style={styles.row}>
                <GlassIconButton
                  accessibilityLabel="Add"
                  onPress={() => {}}
                  icon={<Plus size={18} color={colors.onSurface} strokeWidth={2} />}
                />
                <GlassIconButton
                  accessibilityLabel="Active add"
                  active
                  onPress={() => {}}
                  icon={<Check size={18} color={colors.primary} strokeWidth={2.2} />}
                />
                <GlassPillBadge label="Badge" tone="accent" />
                <StatusDotBadge label="Synced" tone="success" />
              </View>
              <View style={styles.row}>
                {['All', 'Study', 'Finance'].map((label) => (
                  <GlassChip
                    key={label}
                    label={label}
                    selected={chip === label}
                    onPress={() => setChip(label)}
                  />
                ))}
              </View>
              <GlassSegmentedControl
                options={[
                  { value: 'overview', label: 'Overview' },
                  { value: 'trailing', label: 'Trailing' },
                  { value: 'goals', label: 'Goals' },
                ]}
                value={segment}
                onChange={setSegment}
              />
              <GlassSearchField value={search} onChangeText={setSearch} placeholder="Search tokens" />
              <GlassTextField
                label="Field label"
                value={field}
                onChangeText={setField}
                placeholder="Type here"
              />
              <GlassSlider label="Intensity" value={slider} onChange={setSlider} />
              <View style={styles.stack}>
                <SkeletonGlassBlock width="82%" height={14} />
                <SkeletonGlassBlock width="64%" height={14} />
              </View>
            </View>
          </LiquidGlassCard>

          <GlassSectionHeader eyebrow="SKIA" title="Charts" />
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.chartRow}>
              <CircularProgressRing value={0.87} size={104} strokeWidth={9}>
                <Text style={[type.monoMedium, { color: colors.onSurface }]}>3.87</Text>
                <Text style={[type.labelSmall, { color: colors.mutedText }]}>GPA</Text>
              </CircularProgressRing>
              <View style={styles.chartCopy}>
                <Text style={[type.titleSmall, { color: colors.onSurface }]}>Progress ring</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  Animated sweep with a gradient stroke and a centered slot.
                </Text>
              </View>
            </View>
            <AnimatedDonutChart
              data={DONUT_DATA}
              size={chartWidth - spacing.xl}
              strokeWidth={26}
              centerLabel="Spending"
              centerValue="₨ 24.8k"
            />
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <InteractiveMonthlyBarChart
              data={BAR_DATA}
              width={chartWidth}
              formatValue={(value) => `₨ ${Math.round(value).toLocaleString()}`}
            />
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <ForecastTrendChart
              data={FORECAST_DATA}
              width={chartWidth}
              formatValue={(value) => `₨ ${Math.round(value).toLocaleString()}`}
            />
          </LiquidGlassCard>

          <GlassSectionHeader eyebrow="MOTION" title="AI orb states" />
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.orbGrid}>
              {ORB_STATES.map((state) => (
                <View key={state} style={styles.orbItem}>
                  <AiOrb3D
                    size={92}
                    compact
                    state={state}
                    onTap={() => setOrbState(state)}
                  />
                  <Text style={[styles.monoLabel, { color: colors.mutedText }]}>
                    {state.toUpperCase()}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              Active state: {orbState}. Drag any orb to rotate it; it springs back on release.
            </Text>
          </LiquidGlassCard>
        </View>
      </ScrollView>
    </LiquidGlassBackground>
  );
}

function TypographySection() {
  const { colors } = useTheme();
  const samples: Array<[keyof typeof type, string]> = [
    ['displayLarge', 'Clarity over noise'],
    ['headlineMedium', 'A quieter kind of intelligence'],
    ['titleLarge', 'Section title'],
    ['bodyLarge', 'Body text carries the explanation with generous line height.'],
    ['labelMedium', 'LABEL / CONTEXT'],
  ];
  return (
    <>
      <GlassSectionHeader eyebrow="TYPE" title="Plus Jakarta Sans + JetBrains Mono" />
      <LiquidGlassCard padding={spacing.lg}>
        <View style={styles.stack}>
          {samples.map(([token, sample]) => (
            <Text key={token} style={[type[token], { color: colors.onSurface }]}>
              {sample}
            </Text>
          ))}
          <Text style={[type.monoLarge, { color: colors.primary }]}>₨ 118,420.00</Text>
          <Text style={[type.monoSmall, { color: colors.mutedText }]}>25:00 · 3.87 · +12.4%</Text>
        </View>
      </LiquidGlassCard>
    </>
  );
}

function PaletteSection() {
  const { colors } = useTheme();
  const swatches: Array<[string, string]> = [
    ['primary', colors.primary],
    ['onPrimary', colors.onPrimary],
    ['primaryContainer', colors.primaryContainer],
    ['surface', colors.surface],
    ['surfaceVariant', colors.surfaceVariant],
    ['success', colors.success],
    ['warning', colors.warning],
    ['error', colors.error],
    ['chartSkyBlue', colors.chartSkyBlue],
    ['chartCerulean', colors.chartCerulean],
    ['chartWarmGold', colors.chartWarmGold],
    ['chartCoral', colors.chartCoral],
  ];
  return (
    <>
      <GlassSectionHeader eyebrow="COLOR" title="Semantic tokens" />
      <LiquidGlassCard padding={spacing.md}>
        <View style={styles.swatchGrid}>
          {swatches.map(([name, value]) => (
            <View key={name} style={styles.swatchItem}>
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: value, borderColor: colors.borderSubtle },
                ]}
              />
              <Text style={[styles.swatchLabel, { color: colors.onSurface }]} numberOfLines={1}>
                {name}
              </Text>
              <Text style={[styles.swatchHex, { color: colors.mutedText }]} numberOfLines={1}>
                {value}
              </Text>
            </View>
          ))}
        </View>
      </LiquidGlassCard>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg },
  content: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    gap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { flex: 1, gap: 2 },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.4,
  },
  stack: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.sm },
  chartCopy: { flex: 1, gap: 3 },
  orbGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  orbItem: { alignItems: 'center', gap: 4, width: 92 },
  monoLabel: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.8,
  },
  swatchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatchItem: { width: 78, gap: 3 },
  swatch: { height: 44, borderRadius: radii.small, borderWidth: 1 },
  swatchLabel: { fontFamily: fontFamily.medium, fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
  swatchHex: { fontFamily: fontFamily.mono, fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
});
