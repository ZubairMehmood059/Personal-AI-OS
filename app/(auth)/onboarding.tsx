import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import Check from 'lucide-react-native/dist/esm/icons/check.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';

import { AuthHeader, AuthScaffold } from '@/components/auth/AuthScaffold';
import { GlassPrimaryButton, LiquidGlassCard } from '@/components/glass';
import { getErrorMessage } from '@/api/errors';
import { updateSettings } from '@/api/users';
import { getSessionMode } from '@/services/session';
import { useAuthStore } from '@/state/auth-store';
import {
  ASSISTANT_TONES,
  FOCUS_PILLARS,
  serializeSelectedPillars,
  useOnboardingStore,
  type AssistantToneId,
  type FocusPillarId,
} from '@/state/onboarding-store';
import { radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export default function OnboardingScreen() {
  const { colors, glass, isDark } = useTheme();
  const selectedPillars = useOnboardingStore((state) => state.selectedPillars);
  const assistantTone = useOnboardingStore((state) => state.assistantTone);
  const togglePillar = useOnboardingStore((state) => state.togglePillar);
  const setAssistantTone = useOnboardingStore((state) => state.setAssistantTone);
  const completeOnboarding = useOnboardingStore((state) => state.completeOnboarding);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const hasPillars = selectedPillars.length > 0;

  const handleLaunch = async () => {
    if (!hasPillars || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (getSessionMode() === 'backend') {
        await updateSettings({
          onboardingCompleted: true,
          assistantTone,
          selectedPillars: serializeSelectedPillars(selectedPillars),
        });
      }
      completeOnboarding();
      useAuthStore.getState().completeOnboarding();
      router.replace('/');
    } catch (error) {
      setSaveError(getErrorMessage(error, 'Unable to save your setup. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const selectedFill = withAlpha(colors.primary, isDark ? 0.16 : 0.1);

  return (
    <AuthScaffold contentStyle={styles.content}>
      <AuthHeader title="OS Calibration" onBack={() => safeBack('/register')} />

      <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.card}>
        <View style={styles.intro}>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>
            Select Primary Focus Pillars
          </Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
            Personal AI OS tailors your Home Command Center around these modules.
          </Text>
        </View>

        <View style={styles.pillarGrid} accessibilityRole="list">
          {FOCUS_PILLARS.map((pillar) => {
            const selected = selectedPillars.includes(pillar.id as FocusPillarId);
            return (
              <Pressable
                key={pillar.id}
                onPress={() => togglePillar(pillar.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={pillar.label}
                style={({ pressed }) => [
                  styles.pillarCard,
                  {
                    backgroundColor: selected ? selectedFill : glass.fill,
                    borderColor: selected
                      ? withAlpha(colors.primary, isDark ? 0.72 : 0.58)
                      : glass.border,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                {selected ? (
                  <View style={[styles.checkCircle, { backgroundColor: colors.primary }]}>
                    <Check size={13} color={colors.onPrimary} strokeWidth={3} />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.checkCircle,
                      { borderColor: colors.mutedText, borderWidth: 1.8 },
                    ]}
                  />
                )}
                <Text style={[type.bodyMedium, styles.pillarText, { color: colors.onSurface }]}>
                  {pillar.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!hasPillars ? (
          <Text style={[type.labelSmall, { color: colors.error }]}>
            Select at least one focus pillar to continue.
          </Text>
        ) : null}

        <Text style={[type.titleLarge, styles.toneHeading, { color: colors.onSurface }]}>
          AI Assistant Tone
        </Text>

        <View style={styles.toneList} accessibilityRole="radiogroup">
          {ASSISTANT_TONES.map((tone) => {
            const selected = assistantTone === (tone.id as AssistantToneId);
            return (
              <Pressable
                key={tone.id}
                onPress={() => setAssistantTone(tone.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={tone.label}
                style={({ pressed }) => [
                  styles.toneCard,
                  {
                    backgroundColor: selected ? selectedFill : glass.fill,
                    borderColor: selected
                      ? withAlpha(colors.primary, isDark ? 0.72 : 0.58)
                      : glass.border,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <Text style={[type.bodyLarge, styles.toneLabel, { color: colors.onSurface }]}>
                  {tone.label}
                </Text>
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: selected ? colors.primary : colors.mutedText },
                  ]}
                >
                  {selected ? (
                    <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        {saveError ? (
          <Text style={[type.labelSmall, { color: colors.error }]} accessibilityRole="alert">
            {saveError}
          </Text>
        ) : null}

        <GlassPrimaryButton
          label="Launch Personal AI OS"
          fullWidth
          disabled={!hasPillars || saving}
          loading={saving}
          onPress={handleLaunch}
          icon={<Sparkles size={18} color={colors.onPrimary} strokeWidth={2.1} />}
        />
      </LiquidGlassCard>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.lg,
  },
  intro: {
    gap: 4,
  },
  pillarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: -2,
  },
  pillarCard: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 64,
    borderRadius: radii.small,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillarText: {
    flex: 1,
  },
  toneHeading: {
    marginBottom: -6,
  },
  toneList: {
    gap: spacing.xs + 2,
  },
  toneCard: {
    minHeight: 54,
    borderRadius: radii.small,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  toneLabel: {
    flex: 1,
  },
  radioOuter: {
    width: 21,
    height: 21,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
  },
});
