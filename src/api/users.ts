import { apiRequest } from './client';
import type {
  AuthUserDto,
  UpdateProfileRequestDto,
  UpdateSettingsRequestDto,
  UserSettingsDto,
} from './contracts';

export function getMe(signal?: AbortSignal): Promise<AuthUserDto> {
  return apiRequest<AuthUserDto>('/users/me', { method: 'GET', signal });
}

export function updateMe(input: UpdateProfileRequestDto, signal?: AbortSignal): Promise<AuthUserDto> {
  return apiRequest<AuthUserDto>('/users/me', { method: 'PATCH', body: input, signal });
}

export function getSettings(signal?: AbortSignal): Promise<UserSettingsDto> {
  return apiRequest<UserSettingsDto>('/users/me/settings', { method: 'GET', signal });
}

export function updateSettings(
  input: UpdateSettingsRequestDto,
  signal?: AbortSignal,
): Promise<UserSettingsDto> {
  return apiRequest<UserSettingsDto>('/users/me/settings', { method: 'PUT', body: input, signal });
}
