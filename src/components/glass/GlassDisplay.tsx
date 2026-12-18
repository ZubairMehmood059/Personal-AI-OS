import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { fontFamily, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface GlassSegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact = false,
  style,
}: GlassSegmentedControlProps<T>) {
  const { colors, glass } = useTheme();

  return (
    <View
      style={[
        styles.segmentTrack,
        { backgroundColor: colors.segmentedTrack, borderColor: glass.border },
        style,
      ]}
      accessibilityRole="tablist"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              compact && styles.segmentCompact,
              selected && {
                backgroundColor: glass.fillElevated,
                borderColor: glass.border,
                shadowColor: glass.shadow,
              },
              pressed && !selected && { opacity: 0.7 },
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
          >
            {option.icon}
            <Text
              style={[
                styles.segmentLabel,
                compact && styles.segmentLabelCompact,
                { color: selected ? colors.onSurface : colors.mutedText },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              maxFontSizeMultiplier={1.2}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function GlassDivider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ height: 1, opacity: 0.7 }, style]}>
      <LinearGradient
        colors={['transparent', colors.borderSubtle, 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export interface GlassSectionHeaderProps {
  title: string;
  eyebrow?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function GlassSectionHeader({
  title,
  eyebrow,
  actionLabel,
  onAction,
  style,
}: GlassSectionHeaderProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={styles.sectionTitleWrap}>
        {eyebrow ? (
          <Text style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</Text>
        ) : null}
        <Text style={[type.titleLarge, { color: colors.onSurface }]}>{title}</Text>
      </View>
      {actionLabel ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={6}
          style={({ pressed }) => [styles.sectionAction, pressed && { opacity: 0.65 }]}
        >
          <Text style={[type.labelMedium, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface SkeletonGlassBlockProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonGlassBlock({
  width = '100%',
  height = 16,
  radius = radii.small,
  style,
}: SkeletonGlassBlockProps) {
  const { glass } = useTheme();
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.75, { duration: 900 }), -1, true);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: glass.border },
        animatedStyle,
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

export function GlassStat({
  label,
  value,
  caption,
  accent,
}: {
  label: string;
  value: string;
  caption?: string;
  accent?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, { color: colors.mutedText }]}>{label}</Text>
      <Text style={[type.monoLarge, { color: accent ?? colors.onSurface }]}>{value}</Text>
      {caption ? (
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>{caption}</Text>
      ) : null}
    </View>
  );
}

export interface GlassProgressBarProps {
  value: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Rounded determinate progress bar used for pulse/skill/budget summaries. */
export function GlassProgressBar({
  value,
  color,
  trackColor,
  height = 6,
  style,
  accessibilityLabel,
}: GlassProgressBarProps) {
  const { colors } = useTheme();
  const clamped = Math.min(1, Math.max(0, value));
  const fillColor = color ?? colors.primary;

  return (
    <View
      style={[
        styles.progressTrack,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor ?? withAlpha(fillColor, 0.16),
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View
        style={{
          width: `${clamped * 100}%`,
          height: '100%',
          borderRadius: height / 2,
          backgroundColor: fillColor,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: radii.pill,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  segmentCompact: { minHeight: 44, paddingHorizontal: 2 },
  segmentLabel: {
    fontFamily: type.labelMedium.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    flexShrink: 1,
    textAlign: 'center',
  },
  segmentLabelCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitleWrap: { gap: 4, flex: 1 },
  sectionAction: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: spacing.sm,
    marginRight: -spacing.xxs,
    flexShrink: 0,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  progressTrack: {
    width: '100%',
    overflow: 'hidden',
  },
  stat: { gap: 2 },
  statLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
