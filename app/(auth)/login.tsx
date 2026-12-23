import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import AlertCircle from 'lucide-react-native/dist/esm/icons/alert-circle.mjs';
import Eye from 'lucide-react-native/dist/esm/icons/eye.mjs';
import EyeOff from 'lucide-react-native/dist/esm/icons/eye-off.mjs';
import LockKeyhole from 'lucide-react-native/dist/esm/icons/lock-keyhole.mjs';
import LogIn from 'lucide-react-native/dist/esm/icons/log-in.mjs';
import Mail from 'lucide-react-native/dist/esm/icons/mail.mjs';

import { AuthEnvelopeContainer } from '@/components/auth/AuthEnvelope';
import { AuthHeader, AuthScaffold } from '@/components/auth/AuthScaffold';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { GlassPrimaryButton, GlassTextField, LiquidGlassCard } from '@/components/glass';
import { isMockAuthEnabled } from '@/api/config';
import { getErrorMessage } from '@/api/errors';
import { getSettings } from '@/api/users';
import { DEMO_CREDENTIALS, isValidEmail } from '@/lib/validation';
import { getSessionMode, sessionApi, type AuthSessionResult } from '@/services/session';
import { useAuthStore } from '@/state/auth-store';
import { useOnboardingStore } from '@/state/onboarding-store';
import { radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

interface LoginErrors {
  email?: string;
  password?: string;
}

export default function LoginScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sealed, setSealed] = useState(false);
  const pendingResultRef = useRef<AuthSessionResult | null>(null);

  const fillDemo = () => {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    setErrors({});
    setAuthError(null);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const next: LoginErrors = {};
    if (!email.trim()) next.email = 'Email is required.';
    else if (!isValidEmail(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Password is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setAuthError(null);
    try {
      const result = await sessionApi.login({ email: email.trim(), password });
      const onboarding = useOnboardingStore.getState();
      const normalizedEmail = result.user.email.toLowerCase();
      if (onboarding.email.toLowerCase() !== normalizedEmail) {
        onboarding.setIdentity({
          fullName: result.user.displayName,
          email: normalizedEmail,
          university: '',
          major: '',
        });
      }

      pendingResultRef.current = result;
      setSealed(true);
    } catch (error) {
      setAuthError(getErrorMessage(error, 'Unable to sign in. Please try again.'));
      setSubmitting(false);
    }
  };

  const handleSealedComplete = async () => {
    const result = pendingResultRef.current;
    if (!result) return;
    pendingResultRef.current = null;
    const onboarding = useOnboardingStore.getState();
    const normalizedEmail = result.user.email.toLowerCase();
    const auth = useAuthStore.getState();
    auth.setSession(result);

    let completed = true;
    if (getSessionMode() === 'backend') {
      try {
        const settings = await getSettings();
        onboarding.applyServerSettings({
          selectedPillars: settings.selectedPillars,
          assistantTone: settings.assistantTone,
          onboardingCompleted: settings.onboardingCompleted,
          fullName: result.user.displayName,
          email: normalizedEmail,
        });
        completed = settings.onboardingCompleted;
      } catch {
        // The session is valid even if settings could not be fetched.
      }
    }

    if (completed) {
      auth.completeOnboarding();
      router.replace('/');
    } else {
      auth.beginOnboarding();
      router.replace('/onboarding');
    }
    setSubmitting(false);
  };

  const iconColor = colors.mutedText;

  return (
    <AuthScaffold keyboard contentStyle={styles.content}>
      <AuthHeader title="Sign In" onBack={() => safeBack('/welcome')} />

      <AuthEnvelopeContainer sealed={sealed} onSealedComplete={handleSealedComplete}>
        <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>
            Welcome back to your OS
          </Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
            Sign in to continue to your unified workspace.
          </Text>
        </View>

        <View style={styles.form}>
          <GlassTextField
            floatingLabel
            label="Email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
              if (authError) setAuthError(null);
            }}
            placeholder={isMockAuthEnabled() ? DEMO_CREDENTIALS.email : 'you@example.com'}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            icon={<Mail size={18} color={iconColor} strokeWidth={2} />}
          />
          <GlassTextField
            floatingLabel
            label="Password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
              if (authError) setAuthError(null);
            }}
            placeholder="Your password"
            error={errors.password}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            icon={<LockKeyhole size={18} color={iconColor} strokeWidth={2} />}
            rightAccessory={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                onPress={() => setShowPassword((visible) => !visible)}
                hitSlop={10}
                style={styles.eyeButton}
              >
                {showPassword ? (
                  <EyeOff size={18} color={colors.mutedText} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={colors.mutedText} strokeWidth={2} />
                )}
              </Pressable>
            }
          />
        </View>

        {authError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: withAlpha(colors.error, 0.12),
                borderColor: withAlpha(colors.error, 0.4),
              },
            ]}
            accessibilityRole="alert"
          >
            <AlertCircle size={18} color={colors.error} strokeWidth={2.1} />
            <Text style={[type.bodySmall, styles.errorText, { color: colors.error }]}>
              {authError}
            </Text>
          </View>
        ) : null}

        <View style={[styles.helperRow, !isMockAuthEnabled() && styles.helperRowEnd]}>
          {isMockAuthEnabled() ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use demo credentials"
              onPress={fillDemo}
              hitSlop={4}
              style={({ pressed }) => [styles.helperLink, pressed && { opacity: 0.65 }]}
            >
              <Text style={[type.labelMedium, { color: colors.primary }]}>Use demo credentials</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Forgot password"
            onPress={() => router.push('/forgot-password')}
            hitSlop={4}
            style={({ pressed }) => [styles.helperLink, pressed && { opacity: 0.65 }]}
          >
            <Text style={[type.labelMedium, { color: colors.mutedText }]}>Forgot password?</Text>
          </Pressable>
        </View>

        <GlassPrimaryButton
          label="Sign In"
          fullWidth
          loading={submitting}
          onPress={handleSubmit}
          icon={<LogIn size={18} color={colors.onPrimary} strokeWidth={2.1} />}
        />

        <SocialAuthButtons mode="login" />
        </LiquidGlassCard>
      </AuthEnvelopeContainer>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Create a new account"
        onPress={() => router.push('/register')}
        style={({ pressed }) => [styles.footerLink, pressed && { opacity: 0.65 }]}
      >
        <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
          New to Personal AI OS?{' '}
          <Text style={[type.titleSmall, { color: colors.primary }]}>Create Account</Text>
        </Text>
      </Pressable>

      {isMockAuthEnabled() ? (
        <Text style={[type.labelSmall, styles.previewNote, { color: colors.mutedText }]}>
          Developer mock authentication is active. Use the demo account for local preview.
        </Text>
      ) : null}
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
  cardHeader: {
    gap: 4,
  },
  form: {
    gap: spacing.md,
    paddingTop: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.small,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  errorText: {
    flex: 1,
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
    rowGap: 0,
    marginTop: -4,
  },
  helperRowEnd: {
    justifyContent: 'flex-end',
  },
  helperLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  eyeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.xs,
  },
  footerLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewNote: {
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
});
