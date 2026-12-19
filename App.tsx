import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { fetchBackendHealth } from './src/api/health';

const queryClient = new QueryClient();

function HealthCheckScreen() {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['backend-health'],
    queryFn: ({ signal }) => fetchBackendHealth(signal),
    retry: false,
  });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Personal AI OS</Text>
      <Text style={styles.subtitle}>Phase 0 — Android Foundation</Text>

      {isLoading ? (
        <ActivityIndicator size="small" color="#0A7AD8" />
      ) : error ? (
        <Text style={styles.error}>
          Backend unreachable: {error instanceof Error ? error.message : 'Unknown error'}
        </Text>
      ) : (
        <Text style={styles.success}>
          Backend {data?.status ?? 'UNKNOWN'} ({data?.service} v{data?.version})
        </Text>
      )}

      <Pressable style={styles.button} onPress={() => void refetch()}>
        <Text style={styles.buttonText}>Retry Health Check</Text>
      </Pressable>
      <StatusBar style="auto" />
    </View>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HealthCheckScreen />
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EAF3FC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0D1D2C',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#3E566E',
    marginBottom: 20,
  },
  success: {
    fontSize: 14,
    color: '#14765F',
    textAlign: 'center',
    marginBottom: 16,
  },
  error: {
    fontSize: 14,
    color: '#BA3840',
    textAlign: 'center',
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#0A7AD8',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
