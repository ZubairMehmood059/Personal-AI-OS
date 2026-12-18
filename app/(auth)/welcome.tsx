import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  LayoutGrid,
  LogIn,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserPlus,
} from 'lucide-react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import {
  GlassIconButton,
  GlassOutlinedButton,
  GlassPrimaryButton,
  LiquidGlassCard,
} from '@/components/glass';
import { AiOrb3D } from '@/components/orb/AiOrb3D';
import { fontFamily, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const PILLARS = [
  { label: '7 Modules', caption: 'Unified', icon: LayoutGrid },
  { label: 'Permissioned', caption: 'Agent', icon: ShieldCheck },
  { label: 'Adaptive', caption: 'Liquid UI', icon: SlidersHorizontal },
] as const;

export default function WelcomeScreen() {
  const { colors, isDark, setMode } = useTheme();

  return (
    <AuthScaffold contentStyle={styles.content}>
      <View style={styles.topBar}>
        <View
          style={[
            styles.versionPill,
            {
              borderColor: withAlpha(colors.primary, 0.34),
              backgroundColor: withAlpha(colors.primary, isDark ? 0.1 : 0.05),
            },
          ]}
        >
          <Text style={[styles.versionText, { color: colors.primary }]}>
            PERSONAL AI OS · v1.0
          </Text>
        </View>
        <GlassIconButton
          accessibilityLabel={isDark ? 'Switch to light appearance' : 'Switch to dark appearance'}
          onPress={() => setMode(isDark ? 'light' : 'dark')}
          size={50}
          icon={
            isDark ? (
              <Sun size={21} color={colors.onSurface} strokeWidth={2} />
            ) : (
              <Moon size={20} color={colors.onSurface} strokeWidth={2} />
            )
          }
        />
      </View>

      <View style={styles.hero}>
        <AiOrb3D size={196} state="idle" />
        <Text style={[type.displayLarge, styles.title, { color: colors.onSurface }]}>
          Your Intelligent{'\n'}Personal OS
        </Text>
        <Text style={[type.bodyLarge, styles.subtitle, { color: colors.mutedText }]}>
          Unify finances, productivity, university study, career growth, documents, and
          permissioned AI automation in one calm liquid glass workspace.
        </Text>
      </View>

      <LiquidGlassCard padding={spacing.md} radius={radii.large} style={styles.pillarCard}>
        <View style={styles.pillarRow}>
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <View key={pillar.label} style={styles.pillar}>
                <Icon size={20} color={colors.primary} strokeWidth={2.1} />
                <Text
                  style={[type.titleSmall, styles.pillarLabel, { color: colors.onSurface }]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.86}
                >
                  {pillar.label}
                </Text>
                <Text style={[type.bodySmall, styles.pillarCaption, { color: colors.mutedText }]}>
                  {pillar.caption}
                </Text>
              </View>
            );
          })}
        </View>
      </LiquidGlassCard>

      <View style={styles.actions}>
        <GlassPrimaryButton
          label="Create Account"
          fullWidth
          onPress={() => router.push('/register')}
          icon={<UserPlus size={19} color={colors.onPrimary} strokeWidth={2.1} />}
        />
        <GlassOutlinedButton
          label="Sign In"
          fullWidth
          onPress={() => router.push('/login')}
          icon={<LogIn size={19} color={colors.onSurface} strokeWidth={2.1} />}
        />
        <Text style={[type.labelSmall, styles.footerNote, { color: colors.mutedText }]}>
          Secure. Private. Built for focused work.
        </Text>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  versionPill: {
    minHeight: 30,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  versionText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  title: {
    textAlign: 'center',
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 342,
    lineHeight: 22,
    paddingHorizontal: spacing.xs,
  },
  pillarCard: {
    shadowOpacity: 0.35,
  },
  pillarRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pillar: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  pillarLabel: {
    textAlign: 'center',
    fontSize: 13.5,
    lineHeight: 18,
    minHeight: 36,
  },
  pillarCaption: {
    textAlign: 'center',
    lineHeight: 17,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  footerNote: {
    textAlign: 'center',
    paddingTop: spacing.xs,
    letterSpacing: 0.2,
  },
});
