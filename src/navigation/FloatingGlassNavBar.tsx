import React, { useCallback, useEffect, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import Activity from 'lucide-react-native/dist/esm/icons/activity.mjs';
import Home from 'lucide-react-native/dist/esm/icons/home.mjs';
import LayoutGrid from 'lucide-react-native/dist/esm/icons/layout-grid.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import UserRound from 'lucide-react-native/dist/esm/icons/user-round.mjs';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { QuickCommandSheet } from '@/navigation/QuickCommandSheet';
import { fontSizes, layout, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

interface NavItem {
  route: string;
  label: string;
  icon: IconComponent;
}

const NAV_ITEMS: NavItem[] = [
  { route: 'index', label: 'Home', icon: Home },
  { route: 'assistant', label: 'Assistant', icon: Sparkles },
  { route: 'modules', label: 'Modules', icon: LayoutGrid },
  { route: 'activity', label: 'Activity', icon: Activity },
  { route: 'profile', label: 'Profile', icon: UserRound },
];

/**
 * Floating Liquid Glass navigation shell.
 *
 * Compact widths get the uniform five-tab bottom pill from the visual
 * references; widths at or above 600 dp get a docked rail with the same order.
 * Long-pressing Assistant opens the Quick Command sheet.
 */
export function FloatingGlassNavBar({
  state,
  navigateToTab,
}: Pick<BottomTabBarProps, 'state' | 'navigateToTab'>) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= layout.railBreakpoint;

  const [quickOpen, setQuickOpen] = useState(false);
  const hidden = useSharedValue(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      hidden.value = withTiming(1, { duration: 160 });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      hidden.value = withSpring(0, { damping: 18, stiffness: 200 });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [hidden]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: 1 - hidden.value * 0.9,
    transform: [{ translateY: hidden.value * 90 }],
  }));

  const focusedRoute = state.routes[state.index]?.name ?? 'index';

  const go = useCallback(
    (routeName: string) => {
      const route = state.routes.find((candidate) => candidate.name === routeName);
      if (route) navigateToTab(route.key);
    },
    [navigateToTab, state.routes],
  );

  const openAssistant = useCallback(() => {
    setQuickOpen(false);
    go('assistant');
  }, [go]);

  const handlePrompt = useCallback((prompt: string) => {
    setQuickOpen(false);
    router.navigate({ pathname: '/assistant', params: { prompt } });
  }, []);

  const renderItem = (item: NavItem, vertical: boolean) => {
    const selected = focusedRoute === item.route;
    const Icon = item.icon;
    return (
      <Pressable
        key={item.route}
        onPress={() => go(item.route)}
        onLongPress={item.route === 'assistant' ? () => setQuickOpen(true) : undefined}
        delayLongPress={350}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityHint={
          item.route === 'assistant' ? 'Long press to open quick commands' : undefined
        }
        accessibilityState={{ selected }}
        hitSlop={4}
        style={({ pressed }) => [
          vertical ? styles.railItem : styles.item,
          selected && {
            backgroundColor: withAlpha(colors.primary, isDark ? 0.22 : 0.12),
            borderColor: withAlpha(colors.primary, isDark ? 0.28 : 0.18),
          },
          pressed && { opacity: 0.78 },
        ]}
      >
        <Icon
          size={vertical ? 22 : 21}
          color={selected ? colors.primary : colors.mutedText}
          strokeWidth={selected ? 2.2 : 1.9}
        />
        <Text
          style={[
            styles.itemLabel,
            { color: selected ? colors.primary : colors.mutedText },
            vertical && styles.railLabel,
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          maxFontSizeMultiplier={1.2}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  };

  const surface = (
    <View
      style={[
        wide ? styles.railSurface : styles.barSurface,
        { borderColor: glass.border, shadowColor: glass.shadow, backgroundColor: glass.fill },
      ]}
    >
      <LinearGradient
        colors={[glass.fillElevated, glass.fill]}
        style={[StyleSheet.absoluteFill, { borderRadius: radii.extraLarge }]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[glass.sheen, 'transparent']}
        style={styles.sheen}
        pointerEvents="none"
      />
      <View style={[styles.topRim, { backgroundColor: glass.sheen }]} pointerEvents="none" />
      {wide ? (
        <View style={styles.railContent}>
          {NAV_ITEMS.map((item) => renderItem(item, true))}
        </View>
      ) : (
        <View style={styles.barContent}>
          {NAV_ITEMS.map((item) => renderItem(item, false))}
        </View>
      )}
    </View>
  );

  return (
    <>
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.overlay,
          wide ? styles.overlayRail : styles.overlayBottom,
          overlayStyle,
        ]}
      >
        <View
          style={[
            wide ? styles.railWrap : styles.barWrap,
            !wide && {
              paddingHorizontal: width < 360 ? spacing.xs : spacing.md,
              paddingBottom: Math.max(insets.bottom, 10) + 6,
            },
          ]}
          pointerEvents="box-none"
        >
          {surface}
        </View>
      </Animated.View>

      <QuickCommandSheet
        visible={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSelectPrompt={handlePrompt}
        onOpenAssistant={openAssistant}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute' },
  overlayBottom: { left: 0, right: 0, bottom: 0 },
  overlayRail: { left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  barWrap: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  railWrap: { alignItems: 'flex-start', paddingLeft: spacing.sm },
  barSurface: {
    width: '100%',
    maxWidth: layout.navMaxWidth,
    height: layout.navBarHeight,
    borderRadius: radii.extraLarge,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.5,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 14,
  },
  railSurface: {
    width: 96,
    borderRadius: radii.extraLarge,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 10, height: 8 },
    elevation: 12,
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: StyleSheet.hairlineWidth * 2,
    opacity: 0.55,
  },
  barContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 8,
    gap: 0,
  },
  railContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  item: {
    flex: 1,
    minHeight: 56,
    borderRadius: radii.large,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 0,
  },
  railItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 58,
    width: 78,
    borderRadius: radii.large,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  itemLabel: {
    fontFamily: type.labelSmall.fontFamily,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0,
    textAlign: 'center',
  },
  railLabel: { fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
});
