import { apiRequest, publicRequest } from './client';
import type { HealthResponseDto } from './contracts';

export type HealthResponse = HealthResponseDto;

export async function fetchBackendHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return publicRequest<HealthResponse>('/health', { method: 'GET', signal });
}

export async function fetchBackendHealthAuthenticated(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health', { method: 'GET', signal });
}
