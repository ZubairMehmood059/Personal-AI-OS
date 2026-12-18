import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { fontFamily, layout, radii, spacing, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const tap = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export interface GlassPrimaryButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassPrimaryButton({
  label,
  onPress,
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
}: GlassPrimaryButtonProps) {
  const { colors, glass } = useTheme();
  const isDisabled = disabled || loading;

  const handlePress = useCallback(() => {
    if (isDisabled) return;
    tap();
    onPress();
  }, [isDisabled, onPress]);

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.buttonShell,
        fullWidth && styles.fullWidth,
        { shadowColor: colors.primary, opacity: isDisabled ? 0.5 : pressed ? 0.92 : 1 },
        style,
      ]}
    >
      <LinearGradient
        colors={[colors.primary, colors.onPrimaryContainer]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: radii.medium }]}
      />
      <View style={styles.buttonContent}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <>
            {icon}
            <Text
              style={[type.labelLarge, styles.buttonLabel, { color: colors.onPrimary }]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.86}
              maxFontSizeMultiplier={1.3}
            >
              {label}
            </Text>
          </>
        )}
      </View>
      <View
        pointerEvents="none"
        style={[styles.buttonRim, { borderColor: withSheen(glass.sheen) }]}
      />
    </Pressable>
  );
}

export interface GlassOutlinedButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassOutlinedButton({
  label,
  onPress,
  icon,
  disabled = false,
  fullWidth = false,
  style,
}: GlassOutlinedButtonProps) {
  const { colors, glass } = useTheme();

  const handlePress = useCallback(() => {
    if (disabled) return;
    tap();
    onPress();
  }, [disabled, onPress]);

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.outlined,
        {
          backgroundColor: glass.fill,
          borderColor: glass.border,
          opacity: disabled ? 0.5 : pressed ? 0.88 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {icon}
      <Text
        style={[type.labelLarge, styles.buttonLabel, { color: colors.onSurface }]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.86}
        maxFontSizeMultiplier={1.3}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export interface GlassIconButtonProps {
  icon: React.ReactNode;
  accessibilityLabel: string;
  onPress?: () => void;
  onLongPress?: () => void;
  size?: number;
  active?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassIconButton({
  icon,
  accessibilityLabel,
  onPress,
  onLongPress,
  size = 44,
  active = false,
  disabled = false,
  style,
}: GlassIconButtonProps) {
  const { colors, glass } = useTheme();

  const handlePress = useCallback(() => {
    if (disabled) return;
    tap();
    onPress?.();
  }, [disabled, onPress]);

  // Always keep a full 44dp accessible target even if a caller asks for a
  // visually smaller icon button.
  const diameter = Math.max(size, layout.minTouchTarget - 4);

  return (
    <Pressable
      onPress={onPress ? handlePress : undefined}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          backgroundColor: active ? colors.primaryContainer : glass.fill,
          borderColor: active ? withSheen(glass.sheen) : glass.border,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {icon}
    </Pressable>
  );
}

export type GlassChipTone = 'default' | 'accent' | 'success' | 'warning' | 'error';

export interface GlassChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  tone?: GlassChipTone;
  compact?: boolean;
}

export function GlassChip({
  label,
  selected = false,
  onPress,
  icon,
  tone = 'default',
  compact = false,
}: GlassChipProps) {
  const { colors, glass } = useTheme();
  const toneColor =
    tone === 'accent'
      ? colors.primary
      : tone === 'success'
        ? colors.success
        : tone === 'warning'
          ? colors.warning
          : tone === 'error'
            ? colors.error
            : colors.onSurface;

  const handlePress = useCallback(() => {
    if (!onPress) return;
    tap();
    onPress();
  }, [onPress]);

  const content = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: selected ? withAlpha(toneColor, 0.16) : glass.fill,
          borderColor: selected ? withAlpha(toneColor, 0.5) : glass.border,
          paddingHorizontal: compact ? spacing.sm : spacing.md,
          paddingVertical: compact ? spacing.xxs + 2 : spacing.xs - 2,
        },
      ]}
    >
      {icon}
      <Text
        style={[
          compact ? styles.chipLabelCompact : styles.chipLabel,
          { color: selected ? toneColor : colors.mutedText },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={4}
      style={({ pressed }) => [pressed && { opacity: 0.82 }]}
    >
      {content}
    </Pressable>
  );
}

export interface GlassPillBadgeProps {
  label: string;
  tone?: GlassChipTone;
  icon?: React.ReactNode;
  role?: AccessibilityRole;
}

export function GlassPillBadge({ label, tone = 'default', icon }: GlassPillBadgeProps) {
  const { colors, glass } = useTheme();
  const toneColor =
    tone === 'accent'
      ? colors.primary
      : tone === 'success'
        ? colors.success
        : tone === 'warning'
          ? colors.warning
          : tone === 'error'
            ? colors.error
            : colors.mutedText;

  return (
    <View
      style={[
        styles.pill,
        { borderColor: withAlpha(toneColor, 0.36), backgroundColor: withAlpha(toneColor, 0.1) },
      ]}
    >
      {icon}
      <Text style={[type.labelSmall, { color: toneColor }]}>{label}</Text>
    </View>
  );
}

export function StatusDotBadge({ label, tone = 'success' }: GlassPillBadgeProps) {
  const { colors, glass } = useTheme();
  const toneColor =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
        ? colors.warning
        : tone === 'error'
          ? colors.error
          : tone === 'accent'
            ? colors.primary
            : colors.mutedText;

  return (
    <View style={styles.statusRow}>
      <View
        style={[
          styles.dot,
          { backgroundColor: toneColor, shadowColor: toneColor, borderColor: glass.border },
        ]}
      />
      <Text style={[type.labelSmall, { color: colors.mutedText }]}>{label}</Text>
    </View>
  );
}

const withAlpha = (color: string, alpha: number) => {
  const match = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(color);
  if (match) {
    const [, r, g, b] = match;
    return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Number(match[4]) * alpha + 0.08)})`;
  }
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 8) hex = hex.slice(0, 6);
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
};

const withSheen = (color: string) => withAlpha(color, 0.35);

const styles = StyleSheet.create({
  buttonShell: {
    minHeight: layout.minTouchTarget,
    borderRadius: radii.medium,
    overflow: 'hidden',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    justifyContent: 'center',
  },
  buttonContent: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  buttonLabel: {
    flexShrink: 1,
    textAlign: 'center',
  },
  buttonRim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radii.medium,
    borderWidth: 1,
  },
  outlined: {
    minHeight: layout.minTouchTarget,
    borderRadius: radii.medium,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  fullWidth: { alignSelf: 'stretch' },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    minHeight: 44,
    minWidth: 44,
  },
  chipLabel: {
    fontFamily: type.labelMedium.fontFamily,
    fontSize: 12.5,
    lineHeight: 17,
    letterSpacing: 0.2,
  },
  chipLabelCompact: {
    fontFamily: type.labelMedium.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 2,
  },
});
