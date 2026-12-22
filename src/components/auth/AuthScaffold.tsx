import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { GlassIconButton, LiquidGlassBackground } from '@/components/glass';
import { getResponsiveLayout, spacing, type, useResponsive } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface AuthScaffoldProps {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  keyboard?: boolean;
  scroll?: boolean;
}

/** Shared Liquid Glass frame for pre-shell auth and onboarding screens. */
export function AuthScaffold({
  children,
  contentStyle,
  keyboard = false,
  scroll = true,
}: AuthScaffoldProps) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const { horizontalPadding, wide, compact, landscape } = getResponsiveLayout(width, height);

  const body = scroll ? (
    <ScrollView
      style={[styles.flex, { minHeight: height }]}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingHorizontal: horizontalPadding,
          paddingTop: insets.top + (compact ? spacing.xxs : spacing.xs),
          paddingBottom: Math.max(insets.bottom, spacing.md) + (landscape ? spacing.md : spacing.xl),
        },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View
        style={[
          styles.content,
          wide && styles.contentWide,
          contentStyle,
        ]}
      >
        {children}
      </View>
    </ScrollView>
  ) : (
    <View
      style={[
        styles.fillContent,
        {
          minHeight: height,
          paddingHorizontal: horizontalPadding,
          paddingTop: insets.top + spacing.xs,
          paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md,
        },
      ]}
    >
      <View style={[styles.content, styles.flex, contentStyle]}>{children}</View>
    </View>
  );

  return (
    <LiquidGlassBackground>
      {keyboard ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </LiquidGlassBackground>
  );
}

export interface AuthHeaderProps {
  title: string;
  onBack: () => void;
  style?: StyleProp<ViewStyle>;
}

export function AuthHeader({ title, onBack, style }: AuthHeaderProps) {
  const { colors } = useTheme();
  const { compact } = useResponsive();

  return (
    <View style={[styles.header, style]}>
      <GlassIconButton
        accessibilityLabel="Go back"
        onPress={onBack}
        size={46}
        icon={<ArrowLeft size={20} color={colors.onSurface} strokeWidth={2.1} />}
      />
      <Text
        style={[
          type.displaySmall,
          styles.headerTitle,
          compact && styles.headerTitleCompact,
          { color: colors.onSurface },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        maxFontSizeMultiplier={1.2}
      >
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  fillContent: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  contentWide: {
    maxWidth: 460,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 46,
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.xs,
  },
  headerTitleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
});
