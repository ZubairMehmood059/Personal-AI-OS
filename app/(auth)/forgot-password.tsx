import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Mail from 'lucide-react-native/dist/esm/icons/mail.mjs';
import MailCheck from 'lucide-react-native/dist/esm/icons/mail-check.mjs';
import SendHorizontal from 'lucide-react-native/dist/esm/icons/send-horizontal.mjs';

import { AuthHeader, AuthScaffold } from '@/components/auth/AuthScaffold';
import { GlassPrimaryButton, GlassTextField, LiquidGlassCard } from '@/components/glass';
import { getErrorMessage } from '@/api/errors';
import { isValidEmail } from '@/lib/validation';
import { getSessionMode, sessionApi } from '@/services/session';
import { radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export default function ForgotPasswordScreen() {
  const { colors, glass } = useTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    if (!email.trim()) {
      setError('Email is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }

    setError(undefined);
    setSubmitting(true);
    try {
      const result = await sessionApi.forgotPassword({ email: email.trim() });
      setConfirmation(result.message);
      setSubmitted(true);
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Unable to submit the reset request. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScaffold keyboard contentStyle={styles.content}>
      <AuthHeader title="Forgot Password" onBack={() => safeBack('/login')} />

      <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>
            Reset your password
          </Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
            Enter your account email to request a password reset.
          </Text>
        </View>

        {submitted ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: withAlpha(colors.success, 0.12),
                borderColor: withAlpha(colors.success, 0.38),
              },
            ]}
            accessibilityRole="alert"
          >
            <View
              style={[
                styles.bannerIcon,
                { backgroundColor: withAlpha(colors.success, 0.16) },
              ]}
            >
              <MailCheck size={19} color={colors.success} strokeWidth={2.1} />
            </View>
            <View style={styles.bannerCopy}>
              <Text style={[type.titleSmall, { color: colors.success }]}>Request received</Text>
              <Text style={[type.bodySmall, { color: colors.onSurface }]}>
                {confirmation ??
                  'If the account exists, a password reset request was recorded.'}
              </Text>
            </View>
          </View>
        ) : null}

        <GlassTextField
          floatingLabel
          label="Email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError(undefined);
            if (submitted) {
              setSubmitted(false);
              setConfirmation(null);
            }
          }}
          placeholder={getSessionMode() === 'backend' ? 'you@example.com' : 'zain.alam@university.edu'}
          error={error}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="send"
          onSubmitEditing={handleSubmit}
          icon={<Mail size={18} color={colors.mutedText} strokeWidth={2} />}
        />

        <GlassPrimaryButton
          label={submitted ? 'Send Again' : 'Send Reset Link'}
          fullWidth
          loading={submitting}
          onPress={handleSubmit}
          icon={<SendHorizontal size={18} color={colors.onPrimary} strokeWidth={2.1} />}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to sign in"
          onPress={() => router.replace('/login')}
          style={({ pressed }) => [styles.backLink, pressed && { opacity: 0.65 }]}
        >
          <ArrowLeft size={15} color={colors.primary} strokeWidth={2.1} />
          <Text style={[type.labelLarge, { color: colors.primary }]}>Back to Sign In</Text>
        </Pressable>
      </LiquidGlassCard>

      <View
        style={[
          styles.note,
          { backgroundColor: glass.fill, borderColor: glass.border },
        ]}
      >
        <Text style={[type.labelSmall, styles.noteText, { color: colors.mutedText }]}>
          {getSessionMode() === 'backend'
            ? 'Email delivery requires the server MAIL_* configuration. This screen never claims an email was sent.'
            : 'Developer mock mode: no email is sent. Use the backend mode for real reset requests.'}
        </Text>
      </View>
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
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.small,
    padding: spacing.sm,
  },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCopy: {
    flex: 1,
    gap: 3,
  },
  backLink: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  note: {
    borderWidth: 1,
    borderRadius: radii.small,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  noteText: {
    textAlign: 'center',
  },
});
