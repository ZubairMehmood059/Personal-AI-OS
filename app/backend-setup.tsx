import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { getBuildTimeApiBaseUrl, getConfiguredApiBaseUrl, validateReleaseApiBaseUrl } from '@/api/config';
import { loadRuntimeApiBaseUrl, setRuntimeApiBaseUrl, clearRuntimeApiBaseUrl } from '@/services/backend-config';
import { spacing, radii, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export default function BackendSetupScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const existing = getConfiguredApiBaseUrl() ?? getBuildTimeApiBaseUrl() ?? '';
  const [value, setValue] = useState(existing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hint = useMemo(
    () =>
      'Enter the HTTPS API base URL from your backend deployment (example: https://api.example.com/api/v1). No API keys or secrets are entered here.',
    [],
  );

  const onSave = async () => {
    const trimmed = value.trim();
    setError(null);
    try {
      const validated = validateReleaseApiBaseUrl(trimmed);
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
    try {
      setSaving(true);
      await clearRuntimeApiBaseUrl();
      await loadRuntimeApiBaseUrl();
      setValue(getBuildTimeApiBaseUrl() ?? '');
      Alert.alert('Backend URL cleared', 'The app will require a backend URL before live API features work.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not clear backend URL.');
    } finally {
      setSaving(false);
    }
  };

  const current = getConfiguredApiBaseUrl();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}> 
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
          <Text style={[type.headlineMedium, { color: colors.onSurface }]}>Connect Backend</Text>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>{hint}</Text>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.large, padding: spacing.md, gap: spacing.sm }]}> 
            <Text style={[type.labelMedium, { color: colors.onSurface }]}>Backend API URL</Text>
            <TextInput
              value={value}
              onChangeText={setValue}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://your-domain.example/api/v1"
              placeholderTextColor={colors.mutedText}
              style={[styles.input, { color: colors.onSurface, borderColor: colors.borderSubtle, backgroundColor: colors.background, borderRadius: radii.medium }]}
            />
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>HTTPS required. Localhost/loopback URLs are not allowed. No API keys are entered here.</Text>
            {error ? <Text style={[type.bodySmall, { color: colors.error }]}>{error}</Text> : null}
          </View>

          <Pressable onPress={onSave} disabled={saving} style={[styles.primaryBtn, { backgroundColor: colors.primary, borderRadius: radii.medium, opacity: saving ? 0.7 : 1 }]}>
            <Text style={[type.labelLarge, { color: colors.onPrimary }]}>{saving ? 'Saving...' : 'Save & Continue'}</Text>
          </Pressable>
          <Pressable onPress={onClear} disabled={saving} style={[styles.secondaryBtn, { borderColor: colors.borderSubtle, borderRadius: radii.medium, opacity: saving ? 0.7 : 1 }]}>
            <Text style={[type.labelLarge, { color: colors.onSurface }]}>Clear saved URL</Text>
          </Pressable>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.large, padding: spacing.md, gap: spacing.xs }]}> 
            <Text style={[type.labelMedium, { color: colors.onSurface }]}>Status</Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              {current ? `Configured: ${current}` : 'No backend URL configured. Live API features will remain unavailable until a valid HTTPS backend URL is saved.'}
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
});

