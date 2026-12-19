import { getSettings, updateMe, updateSettings } from '@/api/users';
import type { AuthUserDto, UserSettingsDto } from '@/api/contracts';
import { getSessionMode } from '@/services/session';
import { useAuthStore } from '@/state/auth-store';
import { useOnboardingStore, serializeSelectedPillars, type AssistantToneId } from '@/state/onboarding-store';
import { useThemeStore } from '@/state/theme-store';
import { useWorkspaceStore } from '@/state/workspace-store';

export interface ProfileSettingsPatch {
  assistantTone?: AssistantToneId;
  assistantAutoConfirmLowRisk?: boolean;
  themeMode?: 'dark' | 'light' | 'system';
  glassIntensity?: number; // 0..1 UI scale
  onboardingCompleted?: boolean;
  selectedPillars?: string; // JSON string
}

export function mapServerSettingsToLocal(settings: UserSettingsDto): void {
  useOnboardingStore.getState().applyServerSettings({
    selectedPillars: settings.selectedPillars,
    assistantTone: settings.assistantTone,
    onboardingCompleted: settings.onboardingCompleted,
  });
  // Theme: backend stores themeMode + glassIntensity 0..100
  const mode = settings.themeMode === 'light' || settings.themeMode === 'dark' || settings.themeMode === 'system'
    ? settings.themeMode
    : null;
  if (mode) useThemeStore.getState().setMode(mode);
  if (typeof settings.glassIntensity === 'number' && Number.isFinite(settings.glassIntensity)) {
    useThemeStore.getState().setGlassIntensity(Math.max(0, Math.min(100, settings.glassIntensity)) / 100);
  }
  // Auto-confirm is stored in workspace store (local) but backend also has it.
  useWorkspaceStore.getState().setAssistantAutoConfirmLowRisk(Boolean(settings.assistantAutoConfirmLowRisk));
}

export async function pullServerProfileAndSettings(): Promise<void> {
  if (getSessionMode() !== 'backend') return;
  const settings = await getSettings();
  mapServerSettingsToLocal(settings);
  const user = useAuthStore.getState().user;
  if (user) {
    useOnboardingStore.getState().applyServerSettings({
      fullName: user.displayName,
      email: user.email,
    });
  }
  useAuthStore.setState({ hasCompletedOnboarding: settings.onboardingCompleted });
}

export async function saveProfileName(fullName: string): Promise<AuthUserDto> {
  const user = await updateMe({ fullName: fullName.trim() });
  useAuthStore.getState().updateProfile({ displayName: user.displayName, email: user.email });
  useOnboardingStore.getState().applyServerSettings({ fullName: user.displayName, email: user.email });
  return user;
}

export async function saveServerSettings(patch: ProfileSettingsPatch): Promise<UserSettingsDto> {
  const current = useOnboardingStore.getState();
  const theme = useThemeStore.getState();
  const payload = {
    assistantTone: patch.assistantTone ?? current.assistantTone,
    assistantAutoConfirmLowRisk:
      patch.assistantAutoConfirmLowRisk ?? useWorkspaceStore.getState().assistantAutoConfirmLowRisk,
    themeMode: patch.themeMode ?? theme.mode,
    glassIntensity:
      patch.glassIntensity !== undefined
        ? Math.round(Math.max(0, Math.min(1, patch.glassIntensity)) * 100)
        : Math.round(theme.glassIntensity * 100),
    onboardingCompleted: patch.onboardingCompleted ?? current.onboardingCompleted,
    selectedPillars: patch.selectedPillars ?? serializeSelectedPillars(current.selectedPillars),
  };
  const saved = await updateSettings(payload);
  mapServerSettingsToLocal(saved);
  return saved;
}
