import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AlertCircle } from 'lucide-react-native';

import { getSessionMode } from '@/services/session';
import { fontFamily, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

interface SocialAuthButtonsProps {
  mode: 'login' | 'register';
}

function GoogleLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" accessibilityLabel="Google logo">
      <Path fill="#4285F4" d="M21.805 10.023h-9.79v3.955h5.627c-.243 1.36-.98 2.513-2.09 3.286v2.73h3.38c1.98-1.823 3.123-4.51 3.123-7.7 0-.743-.067-1.457-.19-2.271z" />
      <Path fill="#34A853" d="M12.015 22c2.826 0 5.196-.937 6.928-2.536l-3.38-2.73c-.937.628-2.136 1-3.548 1-2.73 0-5.042-1.844-5.868-4.322H2.65v2.818A9.996 9.996 0 0 0 12.015 22z" />
      <Path fill="#FBBC05" d="M6.147 13.412A6.01 6.01 0 0 1 5.834 11.5c0-.664.114-1.307.313-1.912V6.77H2.65A9.996 9.996 0 0 0 1.515 11.5c0 1.614.386 3.141 1.135 4.73l3.497-2.818z" />
      <Path fill="#EA4335" d="M12.015 5.266c1.54 0 2.92.53 4.008 1.57l3.006-3.005C17.205 2.096 14.835 1 12.015 1A9.996 9.996 0 0 0 2.65 6.77l3.497 2.818c.826-2.478 3.138-4.322 5.868-4.322z" />
    </Svg>
  );
}

export function SocialAuthButtons({ mode }: SocialAuthButtonsProps) {
  const { colors, isDark } = useTheme();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const actionLabel = mode === 'login' ? 'Sign in' : 'Continue';

  const handleGooglePress = () => {
    if (loading) return;
    setNotice(
      getSessionMode() === 'backend'
        ? 'Google Sign-In is unavailable in this build: no Google OAuth client or token provider is configured. Use email and password.'
        : 'Google Sign-In is unavailable in developer preview mode. Use email and password.',
    );
  };

  const buttonBg = isDark ? withAlpha(colors.surface, 0.72) : withAlpha('#FFFFFF', 0.88);
  const buttonBorder = withAlpha(colors.borderSubtle, isDark ? 0.9 : 1);
  const pressedBg = isDark ? withAlpha(colors.primary, 0.12) : withAlpha(colors.primary, 0.06);

  return (
    <View style={styles.root}>
      <View style={styles.dividerRow}>
        <View style={[styles.line, { backgroundColor: withAlpha(colors.borderSubtle, 0.9) }]} />
        <Text style={[type.labelSmall, { color: colors.mutedText, letterSpacing: 0.4 }]}>OR CONTINUE WITH</Text>
        <View style={[styles.line, { backgroundColor: withAlpha(colors.borderSubtle, 0.9) }]} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${actionLabel} with Google`}
        accessibilityHint="Google Sign-In is not available in this build. Use email and password."
        disabled={loading}
        onPress={handleGooglePress}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: pressed ? pressedBg : buttonBg,
            borderColor: buttonBorder,
            opacity: loading ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.iconSlot}>
          {loading ? <ActivityIndicator size="small" color={colors.primary} /> : <GoogleLogo />}
        </View>
        <Text style={[styles.buttonLabel, { color: colors.onSurface }]}>{actionLabel} with Google</Text>
        <View style={styles.iconSlot} />
      </Pressable>

      <Text style={[type.labelSmall, styles.previewLabel, { color: colors.mutedText }]}>
        Google Sign-In is not available in this build. Use email and password.
      </Text>

      {notice ? (
        <View
          style={[styles.notice, { backgroundColor: withAlpha(colors.warning, 0.12), borderColor: withAlpha(colors.warning, 0.35) }]}
          accessibilityRole="alert"
        >
          <AlertCircle size={16} color={colors.warning} strokeWidth={2} />
          <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1, lineHeight: 18 }]}>{notice}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.sm,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
    marginBottom: 2,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  button: {
    minHeight: 52,
    borderRadius: radii.medium,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  iconSlot: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  previewLabel: {
    textAlign: 'center',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.small,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
});
