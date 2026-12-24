import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import Check from 'lucide-react-native/dist/esm/icons/check.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';
import CircleQuestionMark from 'lucide-react-native/dist/esm/icons/circle-question-mark.mjs';
import LogOut from 'lucide-react-native/dist/esm/icons/log-out.mjs';
import ShieldCheck from 'lucide-react-native/dist/esm/icons/shield-check.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import UserCog from 'lucide-react-native/dist/esm/icons/user-cog.mjs';
import Server from 'lucide-react-native/dist/esm/icons/server.mjs';

import { AssistantPreferencesSheet } from '@/components/assistant/AssistantSheets';
import {
  GlassDivider,
  GlassOutlinedButton,
  GlassSegmentedControl,
  GlassSlider,
  LiquidGlassCard,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import {
  AccountSettingsSheet,
  HelpArchitectureSheet,
  PrivacySecuritySheet,
} from '@/components/profile/ProfileSheets';
import { resolveProfileIdentity } from '@/lib/profile';
import { getErrorMessage } from '@/api/errors';
import { getSessionMode } from '@/services/session';
import { saveServerSettings } from '@/repositories/profile-repository';
import { useAuthStore } from '@/state/auth-store';
import {
  ASSISTANT_TONES,
  useOnboardingStore,
} from '@/state/onboarding-store';
import { useWorkspaceStore } from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const THEME_OPTIONS = [
  { value: 'dark' as const, label: 'Dark' },
  { value: 'light' as const, label: 'Light' },
  { value: 'system' as const, label: 'System' },
];

type SheetKey = 'account' | 'ai' | 'privacy' | 'help' | null;

export default function ProfileScreen() {
  const { colors, glass, mode, setMode, glassIntensity, setGlassIntensity, isDark } =
    useTheme();
  const authUser = useAuthStore((state) => state.user);
  const biometricEnabled = useAuthStore((state) => state.biometricEnabled);
  const storedFullName = useOnboardingStore((state) => state.fullName);
  const storedEmail = useOnboardingStore((state) => state.email);
  const storedUniversity = useOnboardingStore((state) => state.university);
  const storedMajor = useOnboardingStore((state) => state.major);
  const assistantTone = useOnboardingStore((state) => state.assistantTone);
  const setAssistantTone = useOnboardingStore((state) => state.setAssistantTone);
  const autoConfirmLowRisk = useWorkspaceStore((state) => state.assistantAutoConfirmLowRisk);

  const [activeSheet, setActiveSheet] = useState<SheetKey>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      if (glassSaveTimer.current) clearTimeout(glassSaveTimer.current);
    },
    [],
  );

  const version = useMemo(() => Constants.expoConfig?.version ?? '0.1.0', []);

  const identity = useMemo(
    () =>
      resolveProfileIdentity(authUser, {
        fullName: storedFullName,
        email: storedEmail,
        university: storedUniversity,
        major: storedMajor,
      }),
    [authUser, storedFullName, storedEmail, storedUniversity, storedMajor],
  );

  const toneLabel =
    ASSISTANT_TONES.find((option) => option.id === assistantTone)?.label ??
    ASSISTANT_TONES[0].label;

  const showNotice = (message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3200);
  };

  const glassSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistSettings = async (patch: Parameters<typeof saveServerSettings>[0]) => {
    if (getSessionMode() !== 'backend') return;
    try {
      await saveServerSettings(patch);
    } catch (error) {
      showNotice(getErrorMessage(error, 'Settings could not be saved to the server.'));
    }
  };

  const handleModeChange = (nextMode: 'dark' | 'light' | 'system') => {
    setMode(nextMode);
    void persistSettings({ themeMode: nextMode });
  };

  const handleGlassIntensityChange = (value: number) => {
    setGlassIntensity(value);
    if (getSessionMode() !== 'backend') return;
    if (glassSaveTimer.current) clearTimeout(glassSaveTimer.current);
    glassSaveTimer.current = setTimeout(() => {
      void persistSettings({ glassIntensity: value });
    }, 500);
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await useAuthStore.getState().clearSession();
      router.replace('/welcome');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>PROFILE & OS SETTINGS</Text>
        <Text style={[type.displaySmall, { color: colors.onSurface }]}>Identity & Control</Text>
      </View>

      {notice ? (
        <View
          style={[
            styles.notice,
            {
              backgroundColor: withAlpha(colors.success, 0.12),
              borderColor: withAlpha(colors.success, 0.38),
            },
          ]}
          accessibilityRole="alert"
        >
          <Check size={16} color={colors.success} strokeWidth={2.4} />
          <Text style={[type.labelMedium, { color: colors.success }]}>{notice}</Text>
        </View>
      ) : null}

      <LiquidGlassCard padding={spacing.lg}>
        <View style={styles.identity}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
            ]}
          >
            <Text style={[type.headlineMedium, { color: colors.primary }]}>
              {identity.initials}
            </Text>
          </View>
          <View style={styles.identityCopy}>
            <Text style={[type.titleLarge, { color: colors.onSurface }]} numberOfLines={2}>
              {identity.fullName}
            </Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
              {identity.email}
            </Text>
            <Text style={[type.labelSmall, { color: colors.primary }]} numberOfLines={2}>
              {identity.major} â€¢ {identity.semester}
            </Text>
          </View>
        </View>
      </LiquidGlassCard>

      <LiquidGlassCard padding={spacing.lg} style={styles.section}>
        <Text style={[type.titleLarge, { color: colors.onSurface }]}>Appearance</Text>
        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
          Translucent Liquid Glass adapts seamlessly between light blue frost and deep midnight
          sapphire modes.
        </Text>
        <GlassSegmentedControl options={THEME_OPTIONS} value={mode} onChange={handleModeChange} />
        <GlassSlider
          label="Glass intensity"
          value={glassIntensity}
          onChange={handleGlassIntensityChange}
          formatValue={(value) => `${Math.round(value * 100)}%`}
        />
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          {isDark ? 'Deep Midnight Sapphire' : 'Frosted daylight'} Â· default 85%
        </Text>
      </LiquidGlassCard>

      <LiquidGlassCard padding={spacing.xs} style={styles.section}>
        <SettingLink
          icon={<UserCog size={19} color={colors.primary} strokeWidth={2.05} />}
          label="Account Settings"
          caption={identity.university}
          accessibilityLabel="Open Account Settings"
          onPress={() => setActiveSheet('account')}
        />
        <GlassDivider style={styles.divider} />
        <SettingLink
          icon={<Sparkles size={19} color={colors.primary} strokeWidth={2.05} />}
          label="AI Preferences"
          caption={toneLabel}
          accessibilityLabel="Open AI Preferences"
          onPress={() => setActiveSheet('ai')}
        />
        <GlassDivider style={styles.divider} />
        <SettingLink
          icon={<ShieldCheck size={19} color={colors.primary} strokeWidth={2.05} />}
          label="Privacy & Security"
          caption={`Biometric Lock ${biometricEnabled ? 'On' : 'Off'} â€¢ Zero-Trust Session`}
          accessibilityLabel="Open Privacy & Security"
          onPress={() => setActiveSheet('privacy')}
        />
        <GlassDivider style={styles.divider} />
        <SettingLink
          icon={<CircleQuestionMark size={19} color={colors.primary} strokeWidth={2.05} />}
          label="Help & Architecture"
          caption="Personal AI OS Spec & Support"
          accessibilityLabel="Open Help & Architecture"
          onPress={() => setActiveSheet('help')}
        />
        <GlassDivider style={styles.divider} />
        <SettingLink
          icon={<Server size={19} color={colors.primary} strokeWidth={2.05} />}
          label="Backend Connection"
          caption="Set or change the HTTPS API URL"
          accessibilityLabel="Open Backend Connection"
          onPress={() => router.push('/backend-setup' as never)}
        />
      </LiquidGlassCard>

      <GlassOutlinedButton
        label="Sign Out"
        icon={<LogOut size={17} color={colors.onSurface} strokeWidth={2} />}
        onPress={handleSignOut}
        disabled={signingOut}
        fullWidth
      />

      <View style={styles.about}>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          Personal AI OS A� v{version} A� {getSessionMode() === 'backend' ? 'Backend-connected workspace' : 'Local-first preview'}
        </Text>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          Built with Expo, Skia and Reanimated
        </Text>
      </View>

      <AccountSettingsSheet
        visible={activeSheet === 'account'}
        onClose={() => setActiveSheet(null)}
        onSaved={showNotice}
      />
      <AssistantPreferencesSheet
        visible={activeSheet === 'ai'}
        onClose={() => setActiveSheet(null)}
        tone={assistantTone}
        onToneChange={(tone) => {
          setAssistantTone(tone);
          void persistSettings({ assistantTone: tone });
        }}
        autoConfirmLowRisk={autoConfirmLowRisk}
        onAutoConfirmChange={(enabled) => {
          useWorkspaceStore.getState().setAssistantAutoConfirmLowRisk(enabled);
          void persistSettings({ assistantAutoConfirmLowRisk: enabled });
        }}
      />
      <PrivacySecuritySheet
        visible={activeSheet === 'privacy'}
        onClose={() => setActiveSheet(null)}
      />
      <HelpArchitectureSheet
        visible={activeSheet === 'help'}
        onClose={() => setActiveSheet(null)}
      />
    </Screen>
  );
}

function SettingLink({
  icon,
  label,
  caption,
  accessibilityLabel,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  caption: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.settingRow,
        pressed && { backgroundColor: withAlpha(colors.primary, 0.08) },
      ]}
    >
      <View style={styles.settingIcon}>{icon}</View>
      <View style={styles.settingCopy}>
        <Text style={[type.titleMedium, { color: colors.onSurface }]}>{label}</Text>
        <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
          {caption}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.mutedText} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, marginTop: spacing.xs },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.2,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.small,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: radii.medium,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCopy: { flex: 1, gap: 2 },
  section: { gap: spacing.sm },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 62,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.small,
  },
  settingIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingCopy: { flex: 1, gap: 1 },
  divider: { marginHorizontal: spacing.sm },
  about: { alignItems: 'center', gap: 2, paddingTop: spacing.xs },
});
