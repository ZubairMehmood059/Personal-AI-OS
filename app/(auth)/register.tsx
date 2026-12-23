import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import AlertCircle from 'lucide-react-native/dist/esm/icons/alert-circle.mjs';
import ArrowRight from 'lucide-react-native/dist/esm/icons/arrow-right.mjs';
import Briefcase from 'lucide-react-native/dist/esm/icons/briefcase.mjs';
import Eye from 'lucide-react-native/dist/esm/icons/eye.mjs';
import EyeOff from 'lucide-react-native/dist/esm/icons/eye-off.mjs';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap.mjs';
import LockKeyhole from 'lucide-react-native/dist/esm/icons/lock-keyhole.mjs';
import Mail from 'lucide-react-native/dist/esm/icons/mail.mjs';
import UserRound from 'lucide-react-native/dist/esm/icons/user-round.mjs';

import { AuthEnvelopeContainer } from '@/components/auth/AuthEnvelope';
import { AuthHeader, AuthScaffold } from '@/components/auth/AuthScaffold';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { GlassPrimaryButton, GlassTextField, LiquidGlassCard } from '@/components/glass';
import { getErrorMessage } from '@/api/errors';
import { isValidEmail } from '@/lib/validation';
import { sessionApi, type AuthSessionResult } from '@/services/session';
import { useAuthStore } from '@/state/auth-store';
import { useOnboardingStore } from '@/state/onboarding-store';
import { radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type FieldName = 'fullName' | 'email' | 'university' | 'major' | 'password';
type FieldErrors = Partial<Record<FieldName, string>>;

export default function RegisterScreen() {
  const { colors } = useTheme();
  const setIdentity = useOnboardingStore((state) => state.setIdentity);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [university, setUniversity] = useState('');
  const [major, setMajor] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sealed, setSealed] = useState(false);
  const pendingResultRef = useRef<AuthSessionResult | null>(null);

  const clearError = (field: FieldName) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (authError) setAuthError(null);
  };

  const handleContinue = async () => {
    if (submitting) return;
    const next: FieldErrors = {};
    if (!fullName.trim()) next.fullName = 'Full name is required.';
    else if (fullName.trim().length < 2) next.fullName = 'Enter at least 2 characters.';

    if (!email.trim()) next.email = 'Email is required.';
    else if (!isValidEmail(email)) next.email = 'Enter a valid email address.';

    if (!university.trim()) next.university = 'University or organization is required.';
    if (!major.trim()) next.major = 'Major or track is required.';

    if (!password) next.password = 'Password is required.';
    else if (password.length < 8) next.password = 'Use at least 8 characters.';

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setAuthError(null);
    try {
      const result = await sessionApi.register({
        email: email.trim(),
        password,
        displayName: fullName.trim(),
        acceptedTerms: true,
      });
      setIdentity({ fullName, email, university, major });
      pendingResultRef.current = result;
      setSealed(true);
    } catch (error) {
      setAuthError(getErrorMessage(error, 'Unable to create account. Please try again.'));
      setSubmitting(false);
    }
  };

  const handleSealedComplete = () => {
    const result = pendingResultRef.current;
    if (!result) return;
    pendingResultRef.current = null;
    const auth = useAuthStore.getState();
    auth.setSession(result);
    auth.beginOnboarding();
    router.push('/onboarding');
    setSubmitting(false);
  };

  const iconColor = colors.mutedText;

  return (
    <AuthScaffold keyboard contentStyle={styles.content}>
      <AuthHeader title="Create Account" onBack={() => safeBack('/login')} />

      <AuthEnvelopeContainer sealed={sealed} onSealedComplete={handleSealedComplete}>
        <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>
            Identity & Academic Profile
          </Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
            Personalize your OS workspace context.
          </Text>
        </View>

        <View style={styles.form}>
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
            returnKeyType="next"
            icon={<UserRound size={18} color={iconColor} strokeWidth={2} />}
          />
          <GlassTextField
            floatingLabel
            label="Email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              clearError('email');
            }}
            placeholder="zain.alam@university.edu"
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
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
            placeholder="University or organization"
            error={errors.university}
            autoCapitalize="words"
            returnKeyType="next"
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
            placeholder="Software Engineering"
            error={errors.major}
            autoCapitalize="words"
            returnKeyType="next"
            icon={<Briefcase size={18} color={iconColor} strokeWidth={2} />}
          />
          <GlassTextField
            floatingLabel
            label="Password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              clearError('password');
            }}
            placeholder="Min. 8 characters"
            error={errors.password}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleContinue}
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

        <GlassPrimaryButton
          label="Continue to Setup"
          fullWidth
          loading={submitting}
          onPress={handleContinue}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.1} />}
        />

        <SocialAuthButtons mode="register" />
        </LiquidGlassCard>
      </AuthEnvelopeContainer>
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
  eyeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.xs,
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
});
