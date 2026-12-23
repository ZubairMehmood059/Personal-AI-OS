import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Search from 'lucide-react-native/dist/esm/icons/search.mjs';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { fontFamily, radii, spacing, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * The glass field already draws its own focus rim. On web, strip the browser's
 * native text-input focus ring so it doesn't render a second box inside it.
 */
const webInputFocusReset =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

export interface GlassSearchFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function GlassSearchField({
  value,
  onChangeText,
  placeholder = 'Search',
  onSubmit,
  style,
}: GlassSearchFieldProps) {
  const { colors, glass } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.search,
        {
          backgroundColor: glass.fill,
          borderColor: focused ? withRim(colors.primary, glass.border) : glass.border,
        },
        style,
      ]}
    >
      <Search size={17} color={colors.mutedText} strokeWidth={2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedText}
        selectionColor={colors.primary}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        style={[type.bodyMedium, styles.searchInput, webInputFocusReset, { color: colors.onSurface }]}
        accessibilityLabel={placeholder}
      />
    </View>
  );
}

export interface GlassTextFieldProps {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  error?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  style?: StyleProp<ViewStyle>;
  icon?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  floatingLabel?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  autoCorrect?: boolean;
  maxLength?: number;
  testID?: string;
  editable?: boolean;
}

export function GlassTextField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  multiline = false,
  error,
  autoCapitalize,
  style,
  icon,
  rightAccessory,
  floatingLabel = false,
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmitEditing,
  autoCorrect,
  maxLength,
  testID,
  editable = true,
}: GlassTextFieldProps) {
  const { colors, glass } = useTheme();
  const [focused, setFocused] = useState(false);
  const hasFloatingLabel = floatingLabel && Boolean(label);

  return (
    <View style={[styles.fieldWrap, style]}>
      {label && !hasFloatingLabel ? (
        <Text style={[type.labelMedium, { color: colors.mutedText }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.field,
          hasFloatingLabel && styles.fieldFloating,
          multiline && styles.fieldMultiline,
          {
            backgroundColor: glass.fill,
            borderColor: error
              ? withRim(colors.error, glass.border)
              : focused
                ? withRim(colors.primary, glass.border)
                : glass.border,
          },
        ]}
      >
        {hasFloatingLabel ? (
          <Text
            style={[
              type.labelMedium,
              styles.floatingLabel,
              {
                color: error ? colors.error : focused ? colors.primary : colors.mutedText,
                backgroundColor: colors.surface,
              },
            ]}
          >
            {label}
          </Text>
        ) : null}
        {icon ? <View style={styles.fieldIcon}>{icon}</View> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          maxLength={maxLength}
          testID={testID}
          editable={editable}
          selectionColor={colors.primary}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            type.bodyMedium,
            styles.fieldInput,
            webInputFocusReset,
            { color: colors.onSurface },
            multiline && styles.multilineInput,
          ]}
        />
        {rightAccessory ? <View style={styles.fieldAccessory}>{rightAccessory}</View> : null}
      </View>
      {error ? (
        <Text style={[type.labelSmall, { color: colors.error }]}>{error}</Text>
      ) : null}
    </View>
  );
}

export interface GlassSliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  formatValue?: (value: number) => string;
}

/**
 * Gesture-driven glass slider. Kept dependency-free (no native slider package)
 * and rendered with a Reanimated thumb for 60 fps updates.
 */
export function GlassSlider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  label,
  formatValue,
}: GlassSliderProps) {
  const { colors, glass } = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const progress = useSharedValue(0);

  const normalized = Math.min(1, Math.max(0, (value - min) / (max - min)));

  useEffect(() => {
    progress.value = withTiming(normalized, { duration: 140 });
  }, [normalized, progress]);

  const commit = useCallback(
    (next: number) => {
      const clamped = Math.min(1, Math.max(0, next));
      const raw = min + clamped * (max - min);
      const stepped = Math.round(raw / step) * step;
      onChange(Math.min(max, Math.max(min, Number(stepped.toFixed(4)))));
    },
    [max, min, onChange, step],
  );

  const handleBegin = useCallback(() => {}, []);

  const pan = Gesture.Pan()
    .onBegin((event) => {
      'worklet';
      if (trackWidth <= 0) return;
      progress.value = Math.min(1, Math.max(0, event.x / trackWidth));
      runOnJS(commit)(progress.value);
    })
    .onUpdate((event) => {
      'worklet';
      if (trackWidth <= 0) return;
      progress.value = Math.min(1, Math.max(0, event.x / trackWidth));
    })
    .onEnd(() => {
      'worklet';
      runOnJS(commit)(progress.value);
    });

  const tap = Gesture.Tap().onEnd((event) => {
    'worklet';
    if (trackWidth <= 0) return;
    progress.value = Math.min(1, Math.max(0, event.x / trackWidth));
    runOnJS(commit)(progress.value);
  });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * Math.max(0, trackWidth - 22) }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    width: progress.value * trackWidth,
  }));

  return (
    <View style={styles.sliderWrap}>
      <View style={styles.sliderHeader}>
        <Text style={[type.labelMedium, { color: colors.mutedText }]}>{label}</Text>
        <Text style={[type.monoSmall, { color: colors.primary }]}>
          {formatValue ? formatValue(value) : `${Math.round(normalized * 100)}%`}
        </Text>
      </View>
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <View
          style={styles.sliderHit}
          onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(normalized * 100) }}
          onAccessibilityAction={handleBegin}
        >
          <View style={[styles.sliderTrack, { backgroundColor: glass.border }]}>
            <Animated.View style={[styles.sliderFill, { backgroundColor: colors.primary }, fillStyle]} />
          </View>
          <Animated.View
            style={[
              styles.sliderThumb,
              {
                backgroundColor: colors.surface,
                borderColor: colors.primary,
                shadowColor: colors.primary,
              },
              thumbStyle,
            ]}
          />
        </View>
      </GestureDetector>
    </View>
  );
}

const withRim = (color: string, fallback: string) => {
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 8) hex = hex.slice(0, 6);
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 0.55)`;
  }
  return fallback;
};

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.medium,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: fontFamily.regular,
  },
  fieldWrap: { gap: 6 },
  field: {
    borderRadius: radii.small,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  fieldFloating: {
    minHeight: 54,
    borderRadius: radii.medium,
  },
  fieldMultiline: {
    minHeight: 108,
    paddingVertical: spacing.sm,
    alignItems: 'flex-start',
  },
  fieldIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    fontFamily: fontFamily.regular,
  },
  fieldAccessory: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingLabel: {
    position: 'absolute',
    top: -9,
    left: 14,
    paddingHorizontal: 5,
    borderRadius: radii.extraSmall,
    overflow: 'hidden',
    zIndex: 2,
    elevation: 2,
  },
  multilineInput: { textAlignVertical: 'top', minHeight: 88 },
  sliderWrap: { gap: spacing.xs },
  sliderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sliderHit: { height: 44, justifyContent: 'center' },
  sliderTrack: { height: 5, borderRadius: radii.pill, overflow: 'hidden' },
  sliderFill: { height: 5, borderRadius: radii.pill },
  sliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 2,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
