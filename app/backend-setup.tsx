import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { getBuildTimeApiBaseUrl, getConfiguredApiBaseUrl, validateReleaseApiBaseUrl } from '@/api/config';
import { loadRuntimeApiBaseUrl, setRuntimeApiBaseUrl, clearRuntimeApiBaseUrl } from '@/services/backend-config';
import { spacing, radii, type } from '@/theme';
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
      'Enter the HTTPS API base URL from your backend deployment (example: https://api.example.com/api/v1). No API keys or secrets are entered here.',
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
      // Accept JSON health payloads; avoid treating unrelated HTML as success.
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}> 
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
          <Text style={[type.headlineMedium, { color: colors.onSurface }]}>Connect Backend</Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>{hint}</Text>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.large, padding: spacing.md, gap: spacing.sm }]}> 
            <Text style={[type.labelMedium, { color: colors.onSurface }]}>Backend API URL</Text>
            <TextInput
              value={value}
              onChangeText={(t) => {
                setValue(t);
                if (error) setError(null);
                if (testState.kind !== 'idle') setTestState({ kind: 'idle' });
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://your-domain.example/api/v1"
              placeholderTextColor={colors.mutedText}
              style={[styles.input, { color: colors.onSurface, borderColor: colors.borderSubtle, backgroundColor: colors.background, borderRadius: radii.medium }]}
              editable={!saving}
            />
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              HTTPS required. Localhost/loopback URLs are not allowed. No API keys are entered here.
            </Text>
            {error ? <Text style={[type.bodySmall, { color: colors.error }]}>{error}</Text> : null}
            {testState.kind !== 'idle' ? (
              <View style={styles.testRow}>
                {testState.kind === 'testing' ? <ActivityIndicator size="small" color={colors.primary} /> : null}
                <Text
                  style={[
                    type.bodySmall,
                    {
                      color:
                        testState.kind === 'success'
                          ? colors.primary
                          : testState.kind === 'error'
                            ? colors.error
                            : colors.mutedText,
                      flex: 1,
                    },
                  ]}
                >
                  {testState.message}
                </Text>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={onTestConnection}
            disabled={!canSubmit || testState.kind === 'testing'}
            style={[styles.secondaryBtn, { borderColor: colors.borderSubtle, borderRadius: radii.medium, opacity: !canSubmit || testState.kind === 'testing' ? 0.7 : 1 }]}
          >
            <Text style={[type.labelLarge, { color: colors.onSurface }]}>
              {testState.kind === 'testing' ? 'Testing...' : 'Test Connection'}
            </Text>
          </Pressable>

          <Pressable
            onPress={onSave}
            disabled={!canSubmit}
            style={[styles.primaryBtn, { backgroundColor: colors.primary, borderRadius: radii.medium, opacity: !canSubmit ? 0.7 : 1 }]}
          >
            <Text style={[type.labelLarge, { color: colors.onPrimary }]}>{saving ? 'Saving...' : 'Save & Continue'}</Text>
          </Pressable>

          <Pressable
            onPress={onClear}
            disabled={saving}
            style={[styles.secondaryBtn, { borderColor: colors.borderSubtle, borderRadius: radii.medium, opacity: saving ? 0.7 : 1 }]}
          >
            <Text style={[type.labelLarge, { color: colors.onSurface }]}>Clear Saved URL</Text>
          </Pressable>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.large, padding: spacing.md, gap: spacing.xs }]}> 
            <Text style={[type.labelMedium, { color: colors.onSurface }]}>Status</Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              {current
                ? `Configured: ${current}`
                : 'No backend URL configured. Live API features remain unavailable until a valid HTTPS backend URL is saved.'}
            </Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              You can save a URL now and sign in after the backend is reachable.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  card: { borderWidth: 1 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  primaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  secondaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1 },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
