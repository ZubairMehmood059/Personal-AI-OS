import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import AlertCircle from 'lucide-react-native/dist/esm/icons/alert-circle.mjs';
import CheckCircle2 from 'lucide-react-native/dist/esm/icons/check-circle-2.mjs';
import Globe from 'lucide-react-native/dist/esm/icons/globe.mjs';
import Server from 'lucide-react-native/dist/esm/icons/server.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';

import { AuthHeader, AuthScaffold } from '@/components/auth/AuthScaffold';
import {
  GlassOutlinedButton,
  GlassPrimaryButton,
  GlassTextField,
  LiquidGlassCard,
} from '@/components/glass';
import { getBuildTimeApiBaseUrl, getConfiguredApiBaseUrl, validateReleaseApiBaseUrl } from '@/api/config';
import { safeBack } from '@/lib/navigation';
import { clearRuntimeApiBaseUrl, loadRuntimeApiBaseUrl, setRuntimeApiBaseUrl } from '@/services/backend-config';
import { radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type TestState = { kind: 'idle' | 'testing' | 'success' | 'error'; message?: string };

export default function BackendSetupScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const existing = getConfiguredApiBaseUrl() ?? getBuildTimeApiBaseUrl() ?? '';
  const [value, setValue] = useState(existing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testState, setTestState] = useState<TestState>({ kind: 'idle' });

  const hint = useMemo(
    () =>
      'Enter the HTTPS API base URL from your backend deployment (e.g. https://api.example.com/api/v1).',
    [],
  );

  const normalizedInput = () => {
    const trimmed = value.trim().replace(/\/+$/, '');
    return validateReleaseApiBaseUrl(trimmed);
  };

  const onTestConnection = async () => {
    setError(null);
    setTestState({ kind: 'idle' });
    let validated: string;
    try {
      validated = normalizedInput();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Invalid backend URL.';
      setError(message);
      setTestState({ kind: 'error', message });
      return;
    }

    setTestState({ kind: 'testing', message: 'Testing connection...' });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`${validated}/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      const bodyText = await response.text().catch(() => '');
      if (!response.ok) {
        throw new Error(`Server responded with HTTP ${response.status}. Check that the URL points to your Personal AI OS backend.`);
      }
      const looksJson = bodyText.trim().startsWith('{') || bodyText.trim().startsWith('[');
      if (!looksJson) {
        throw new Error('URL responded, but not with the expected backend health response. Confirm the /api/v1 base URL.');
      }
      setTestState({ kind: 'success', message: 'Connection successful. Backend health endpoint responded.' });
    } catch (e) {
      const message =
        e instanceof Error && e.name === 'AbortError'
          ? 'Connection timed out. Check the URL, server status, and network.'
          : e instanceof Error
            ? e.message
            : 'Could not connect to backend.';
      setTestState({ kind: 'error', message });
    } finally {
      clearTimeout(timeout);
    }
  };

  const onSave = async () => {
    setError(null);
    try {
      const validated = normalizedInput();
      setSaving(true);
      await setRuntimeApiBaseUrl(validated);
      await loadRuntimeApiBaseUrl();
      router.replace('/welcome');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid backend URL.');
    } finally {
      setSaving(false);
    }
  };

  const onClear = async () => {
    setError(null);
    setTestState({ kind: 'idle' });
    try {
      setSaving(true);
      await clearRuntimeApiBaseUrl();
      await loadRuntimeApiBaseUrl();
      setValue(getBuildTimeApiBaseUrl() ?? '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not clear backend URL.');
    } finally {
      setSaving(false);
    }
  };

  const current = getConfiguredApiBaseUrl();
  const canSubmit = value.trim().length > 0 && !saving;

  return (
    <AuthScaffold keyboard contentStyle={styles.content}>
      <AuthHeader title="Connect Backend" onBack={() => safeBack('/welcome')} />

      <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>
            Server Endpoint
          </Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>{hint}</Text>
        </View>

        <GlassTextField
          floatingLabel
          label="Backend API URL"
          value={value}
          onChangeText={(t) => {
            setValue(t);
            if (error) setError(null);
            if (testState.kind !== 'idle') setTestState({ kind: 'idle' });
          }}
          placeholder="https://api.example.com/api/v1"
          error={error ?? undefined}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
          onSubmitEditing={onSave}
          editable={!saving}
          icon={<Globe size={18} color={colors.mutedText} strokeWidth={2} />}
        />

        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          HTTPS required. Localhost/loopback URLs are blocked in release builds. No API keys are stored here.
        </Text>

        {testState.kind !== 'idle' ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.statusBanner,
              {
                backgroundColor: withAlpha(
                  testState.kind === 'success'
                    ? colors.success
                    : testState.kind === 'error'
                      ? colors.error
                      : colors.primary,
                  0.12,
                ),
                borderColor: withAlpha(
                  testState.kind === 'success'
                    ? colors.success
                    : testState.kind === 'error'
                      ? colors.error
                      : colors.primary,
                  0.38,
                ),
              },
            ]}
          >
            {testState.kind === 'testing' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : testState.kind === 'success' ? (
              <CheckCircle2 size={18} color={colors.success} strokeWidth={2.1} />
            ) : (
              <AlertCircle size={18} color={colors.error} strokeWidth={2.1} />
            )}
            <Text
              style={[
                type.bodySmall,
                styles.statusText,
                {
                  color:
                    testState.kind === 'success'
                      ? colors.success
                      : testState.kind === 'error'
                        ? colors.error
                        : colors.onSurface,
                },
              ]}
            >
              {testState.message}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <GlassOutlinedButton
            label={testState.kind === 'testing' ? 'Testing...' : 'Test Connection'}
            fullWidth
            disabled={!canSubmit || testState.kind === 'testing'}
            onPress={onTestConnection}
            icon={<Server size={18} color={colors.onSurface} strokeWidth={2} />}
          />
          <GlassPrimaryButton
            label="Save & Continue"
            fullWidth
            loading={saving}
            disabled={!canSubmit}
            onPress={onSave}
            icon={<CheckCircle2 size={18} color={colors.onPrimary} strokeWidth={2.1} />}
          />
          {current ? (
            <GlassOutlinedButton
              label="Clear Saved URL"
              fullWidth
              disabled={saving}
              onPress={onClear}
              icon={<Trash2 size={17} color={colors.mutedText} strokeWidth={2} />}
            />
          ) : null}
        </View>
      </LiquidGlassCard>

      <LiquidGlassCard padding={spacing.md} radius={radii.medium} contentStyle={styles.statusCard}>
        <Text style={[type.labelMedium, { color: colors.onSurface }]}>Current Configuration</Text>
        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
          {current
            ? `Active URL: ${current}`
            : 'No backend URL saved yet. Live API features remain unavailable until a valid HTTPS URL is configured.'}
        </Text>
      </LiquidGlassCard>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  cardHeader: {
    gap: spacing.xxs,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.small,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  statusText: {
    flex: 1,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.xxs,
  },
  statusCard: {
    gap: spacing.xxs,
  },
});
