import React from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiquidGlassBackground } from '@/components/glass';
import { getResponsiveLayout, layout, spacing } from '@/theme';

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  bottomInset?: number;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared page frame: Liquid Glass backdrop, safe areas, readable max width,
 * and clearance for the floating navigation bar (or the side rail on wide
 * viewports, where the bottom clearance is no longer needed).
 */
export function Screen({
  children,
  scroll = true,
  padded = true,
  bottomInset,
  contentStyle,
  style,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const responsive = getResponsiveLayout(width, height);
  const { wide, compact, landscape, horizontalPadding, railOffset } = responsive;
  const resolvedBottomInset = bottomInset ?? responsive.bottomInset;

  const content = (
    <View
      style={[
        styles.content,
        !scroll && styles.contentFill,
        {
          maxWidth: responsive.contentMaxWidth,
          paddingHorizontal: padded ? horizontalPadding : 0,
          paddingTop: landscape ? spacing.xxs : spacing.sm,
          paddingBottom: resolvedBottomInset + insets.bottom,
          paddingLeft: padded ? horizontalPadding + railOffset : 0,
        },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <LiquidGlassBackground>
      <View
        style={[
          styles.root,
          { paddingTop: insets.top + (compact ? 4 : landscape ? 2 : 8) },
          style,
        ]}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </View>
    </LiquidGlassBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { width: '100%', alignSelf: 'center', gap: spacing.md },
  contentFill: { flex: 1 },
});
