import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import Briefcase from 'lucide-react-native/dist/esm/icons/briefcase.mjs';
import Clock from 'lucide-react-native/dist/esm/icons/clock.mjs';
import Database from 'lucide-react-native/dist/esm/icons/database.mjs';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap.mjs';
import Layers from 'lucide-react-native/dist/esm/icons/layers.mjs';
import LayoutGrid from 'lucide-react-native/dist/esm/icons/layout-grid.mjs';
import Mail from 'lucide-react-native/dist/esm/icons/mail.mjs';
import ShieldCheck from 'lucide-react-native/dist/esm/icons/shield-check.mjs';
import UserRound from 'lucide-react-native/dist/esm/icons/user-round.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  GlassTextField,
  LiquidGlassCard,
} from '@/components/glass';
import { isValidEmail } from '@/lib/validation';
import { resolveProfileIdentity } from '@/lib/profile';
import { getErrorMessage } from '@/api/errors';
import { getSessionMode, sessionPlatform } from '@/services/session';
import { saveProfileName } from '@/repositories/profile-repository';
import { useAuthStore } from '@/state/auth-store';
import { useOnboardingStore } from '@/state/onboarding-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

/* ------------------------------------------------------------------------- */
/* Shared sheet shell                                                         */
/* ------------------------------------------------------------------------- */

interface SheetShellProps {
  visible: boolean;
  onClose: () => void;
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

function SheetShell({
  visible,
  onClose,
  icon,
  eyebrow,
  title,
  children,
  footer,
}: SheetShellProps) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${title}`}
        />
        <View
          style={[
            styles.sheetWrap,
            { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.xs },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.panelLimit}>
            <LiquidGlassCard radius={radii.extraLarge} padding={spacing.lg} elevated>
              <View style={styles.sheetHeader}>
                <View
                  style={[
                    styles.headerIcon,
                    { backgroundColor: colors.primaryContainer, borderColor: glass.border },
                  ]}
                >
                  {icon}
                </View>
                <View style={styles.sheetHeaderCopy}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>{title}</Text>
                </View>
                <GlassIconButton
                  accessibilityLabel={`Close ${title}`}
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <ScrollView
                style={styles.sheetScroll}
                contentContainerStyle={styles.sheetContent}
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>

              {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
            </LiquidGlassCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Account settings sheet                                                     */
/* ------------------------------------------------------------------------- */

export interface AccountSettingsSheetProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

type AccountField = 'fullName' | 'email' | 'university' | 'major';
type AccountErrors = Partial<Record<AccountField, string>>;

export function AccountSettingsSheet({
  visible,
  onClose,
  onSaved,
}: AccountSettingsSheetProps) {
  const { colors, glass } = useTheme();
  const authUser = useAuthStore((state) => state.user);
  const storedFullName = useOnboardingStore((state) => state.fullName);
  const storedEmail = useOnboardingStore((state) => state.email);
  const storedUniversity = useOnboardingStore((state) => state.university);
  const storedMajor = useOnboardingStore((state) => state.major);

  const identity = resolveProfileIdentity(authUser, {
    fullName: storedFullName,
    email: storedEmail,
    university: storedUniversity,
    major: storedMajor,
  });

  const [fullName, setFullName] = useState(identity.fullName);
  const [email, setEmail] = useState(identity.email);
  const [university, setUniversity] = useState(identity.university);
  const [major, setMajor] = useState(identity.major);
  const [errors, setErrors] = useState<AccountErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const backendMode = getSessionMode() === 'backend';

  useEffect(() => {
    if (!visible) return;
    setFullName(identity.fullName);
    setEmail(identity.email);
    setUniversity(identity.university);
    setMajor(identity.major);
    setErrors({});
    setSaveError(null);
    // Reset drafts only when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const clearError = (field: AccountField) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (saveError) setSaveError(null);
  };

  const handleSave = async () => {
    if (saving) return;
    const next: AccountErrors = {};
    if (!fullName.trim()) next.fullName = 'Full name is required.';
    else if (fullName.trim().length < 2) next.fullName = 'Enter at least 2 characters.';
    if (!backendMode) {
      if (!email.trim()) next.email = 'Email is required.';
      else if (!isValidEmail(email)) next.email = 'Enter a valid email address.';
    }
    if (!university.trim()) next.university = 'University or organization is required.';
    if (!major.trim()) next.major = 'Major or track is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const nextName = fullName.trim();
    const nextEmail = backendMode ? identity.email : email.trim().toLowerCase();
    setSaving(true);
    setSaveError(null);
    try {
      if (backendMode) {
        await saveProfileName(nextName);
      } else {
        useAuthStore.getState().updateProfile({ displayName: nextName, email: nextEmail });
      }
      useOnboardingStore.getState().setIdentity({
        fullName: nextName,
        email: nextEmail,
        university: university.trim(),
        major: major.trim(),
      });
      onSaved(backendMode ? 'Account name saved to your account.' : 'Account settings saved.');
      onClose();
    } catch (error) {
      setSaveError(getErrorMessage(error, 'Unable to save account settings.'));
    } finally {
      setSaving(false);
    }
  };

  const iconColor = colors.mutedText;

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      icon={<UserRound size={18} color={colors.primary} strokeWidth={2.1} />}
      eyebrow="PROFILE & OS SETTINGS"
      title="Account Settings"
      footer={
        <View style={styles.footerRow}>
          <GlassOutlinedButton label="Cancel" onPress={onClose} style={styles.footerButton} disabled={saving} />
          <GlassPrimaryButton
            label={saving ? 'Saving…' : 'Save Changes'}
            onPress={handleSave}
            style={styles.footerButton}
            loading={saving}
            disabled={saving}
          />
        </View>
      }
    >
      <Text style={[type.bodySmall, { color: colors.mutedText }]}>
        Update the identity and academic context used across your workspace.
      </Text>
      <GlassTextField
        floatingLabel
        label="Full Name"
        value={fullName}
        onChangeText={(value) => {
          setFullName(value);
          clearError('fullName');
        }}
        placeholder="Zain Alam"
        error={errors.fullName}
        autoCapitalize="words"
        autoCorrect={false}
        icon={<UserRound size={18} color={iconColor} strokeWidth={2} />}
      />
      <GlassTextField
        floatingLabel
        label="Email"
        value={email}
        onChangeText={(value) => {
          if (backendMode) return;
          setEmail(value);
          clearError('email');
        }}
        placeholder="zain.alam@university.edu"
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!backendMode}
        icon={<Mail size={18} color={iconColor} strokeWidth={2} />}
      />
      <GlassTextField
        floatingLabel
        label="University / Organization"
        value={university}
        onChangeText={(value) => {
          setUniversity(value);
          clearError('university');
        }}
        placeholder="National University of Sciences"
        error={errors.university}
        autoCapitalize="words"
        icon={<GraduationCap size={18} color={iconColor} strokeWidth={2} />}
      />
      <GlassTextField
        floatingLabel
        label="Major / Track"
        value={major}
        onChangeText={(value) => {
          setMajor(value);
          clearError('major');
        }}
        placeholder="B.S. Software Engineering"
        error={errors.major}
        autoCapitalize="words"
        icon={<Briefcase size={18} color={iconColor} strokeWidth={2} />}
      />
      {saveError ? (
        <View
          style={[
            styles.previewNote,
            {
              backgroundColor: withAlpha(colors.error, 0.1),
              borderColor: withAlpha(colors.error, 0.34),
            },
          ]}
        >
          <Text style={[type.labelSmall, styles.previewNoteText, { color: colors.error }]}>
            {saveError}
          </Text>
        </View>
      ) : null}
      <View
        style={[
          styles.previewNote,
          { backgroundColor: glass.fill, borderColor: glass.border },
        ]}
      >
        <GlassPillBadge label={backendMode ? 'BACKEND SYNC' : 'LOCAL PREVIEW'} tone="accent" />
        <Text style={[type.labelSmall, styles.previewNoteText, { color: colors.mutedText }]}>
          {backendMode
            ? 'Name is saved to your account. Email is managed by sign-in and is read-only here. University and track stay on this device for now.'
            : 'Profile edits are stored on this device until the users API is connected.'}
        </Text>
      </View>
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Privacy & security sheet                                                   */
/* ------------------------------------------------------------------------- */

export interface PrivacySecuritySheetProps {
  visible: boolean;
  onClose: () => void;
}

function formatExpiry(iso: string | null): string {
  if (!iso) return 'No active session';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'No active session';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `Today at ${hours}:${minutes}`;
}

export function PrivacySecuritySheet({ visible, onClose }: PrivacySecuritySheetProps) {
  const { colors, glass, isDark } = useTheme();
  const biometricEnabled = useAuthStore((state) => state.biometricEnabled);
  const setBiometricEnabled = useAuthStore((state) => state.setBiometricEnabled);
  const accessTokenExpiresAt = useAuthStore((state) => state.accessTokenExpiresAt);
  const devBypass = useAuthStore((state) => state.devBypass);

  const sessionMode = devBypass
    ? 'Development workspace preview'
    : getSessionMode() === 'backend'
      ? `Backend API (${sessionPlatform.apiBaseUrl})`
      : 'Local mock adapter';
  const tokenStorage = sessionPlatform.supportsPersistentSecrets
    ? `SecureStore on ${sessionPlatform.os}`
    : 'Memory-only on web (not persisted; reload requires sign-in)';

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      icon={<ShieldCheck size={18} color={colors.primary} strokeWidth={2.1} />}
      eyebrow="PROFILE & OS SETTINGS"
      title="Privacy & Security"
      footer={<GlassOutlinedButton label="Done" onPress={onClose} fullWidth />}
    >
      <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>BIOMETRIC LOCK</Text>
      <View
        style={[
          styles.settingRow,
          { borderColor: glass.border, backgroundColor: glass.fill },
        ]}
      >
        <View style={styles.settingCopy}>
          <Text style={[type.titleSmall, { color: colors.onSurface }]}>Require biometric unlock</Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]}>
            UI preference only — native device biometrics are not connected in this preview.
          </Text>
        </View>
        <Pressable
          onPress={() => setBiometricEnabled(!biometricEnabled)}
          accessibilityRole="switch"
          accessibilityLabel="Biometric lock"
          accessibilityState={{ checked: biometricEnabled }}
          hitSlop={8}
          style={[
            styles.switchTrack,
            {
              backgroundColor: biometricEnabled
                ? colors.primary
                : withAlpha(colors.mutedText, 0.3),
              borderColor: glass.border,
            },
          ]}
        >
          <View
            style={[
              styles.switchThumb,
              biometricEnabled && styles.switchThumbOn,
              isDark && styles.switchThumbDark,
            ]}
          />
        </Pressable>
      </View>

      <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>
        ZERO-TRUST SESSION
      </Text>
      <View
        style={[
          styles.infoCard,
          { borderColor: glass.border, backgroundColor: glass.fill },
        ]}
      >
        <InfoRow
          icon={<ShieldCheck size={15} color={colors.primary} strokeWidth={2} />}
          label="Session mode"
          value={sessionMode}
        />
        <View style={[styles.infoDivider, { backgroundColor: glass.border }]} />
        <InfoRow
          icon={<Database size={15} color={colors.primary} strokeWidth={2} />}
          label="Refresh token storage"
          value={tokenStorage}
        />
        <View style={[styles.infoDivider, { backgroundColor: glass.border }]} />
        <InfoRow
          icon={<Clock size={15} color={colors.primary} strokeWidth={2} />}
          label="Access token expiry"
          value={formatExpiry(accessTokenExpiresAt)}
        />
      </View>
      <Text style={[type.labelSmall, { color: colors.mutedText }]}>
        Access tokens stay in memory. Sign out revokes the session and clears stored refresh tokens.
      </Text>
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Help & architecture sheet                                                  */
/* ------------------------------------------------------------------------- */

export interface HelpArchitectureSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function HelpArchitectureSheet({ visible, onClose }: HelpArchitectureSheetProps) {
  const { colors, glass } = useTheme();
  const version = Constants.expoConfig?.version ?? '0.1.0';

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      icon={<Layers size={18} color={colors.primary} strokeWidth={2.1} />}
      eyebrow="PROFILE & OS SETTINGS"
      title="Help & Architecture"
      footer={<GlassOutlinedButton label="Done" onPress={onClose} fullWidth />}
    >
      <Text style={[type.bodySmall, { color: colors.mutedText }]}>
        Personal AI OS unifies seven modules under one permissioned assistant workspace.
      </Text>
      <View
        style={[
          styles.infoCard,
          { borderColor: glass.border, backgroundColor: glass.fill },
        ]}
      >
        <InfoRow
          icon={<Layers size={15} color={colors.primary} strokeWidth={2} />}
          label="Release"
          value={`Personal AI OS v${version}`}
        />
        <View style={[styles.infoDivider, { backgroundColor: glass.border }]} />
        <InfoRow
          icon={<LayoutGrid size={15} color={colors.primary} strokeWidth={2} />}
          label="Architecture"
          value="7 modules · Expo + React Native · zero-trust automation with Undo"
        />
        <View style={[styles.infoDivider, { backgroundColor: glass.border }]} />
        <InfoRow
          icon={<Database size={15} color={colors.primary} strokeWidth={2} />}
          label="Data"
          value="Local-first preview store · backend APIs connect in Phase 3"
        />
      </View>
      <Text style={[type.labelSmall, { color: colors.mutedText }]}>
        Spec, traceability, and open decisions live in the project repository documentation.
      </Text>
      {__DEV__ ? (
        <GlassOutlinedButton
          label="Open component gallery"
          icon={<LayoutGrid size={16} color={colors.onSurface} strokeWidth={2} />}
          fullWidth
          onPress={() => {
            onClose();
            router.push('/gallery');
          }}
        />
      ) : null}
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* ------------------------------------------------------------------------- */

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function InfoRow({ icon, label, value }: InfoRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>{icon}</View>
      <View style={styles.infoCopy}>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>{label}</Text>
        <Text style={[type.bodySmall, { color: colors.onSurface }]}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: 'rgba(4, 10, 18, 0.55)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  panelLimit: {
    width: '100%',
    maxWidth: 430,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sheetHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.3,
  },
  sheetScroll: {
    maxHeight: 470,
    marginTop: spacing.sm,
  },
  sheetContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  sheetFooter: {
    marginTop: spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  footerButton: {
    flex: 1,
  },
  previewNote: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.small,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  previewNoteText: {
    flex: 1,
    minWidth: 180,
  },
  sectionLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.1,
    marginTop: spacing.xs,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.md,
  },
  settingCopy: {
    flex: 1,
    gap: 3,
  },
  switchTrack: {
    width: 46,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  switchThumbOn: {
    transform: [{ translateX: 18 }],
  },
  switchThumbDark: {
    backgroundColor: '#F8FAFC',
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  infoIcon: {
    paddingTop: 2,
  },
  infoCopy: {
    flex: 1,
    gap: 2,
  },
  infoDivider: {
    height: StyleSheet.hairlineWidth,
    opacity: 0.7,
  },
});
