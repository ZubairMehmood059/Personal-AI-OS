import { apiRequest } from '@/api/client';
import type {
  ActivityDto,
  CreateNotificationRequestDto,
  NotificationDto,
} from '@/api/contracts';

export function fetchActivity(): Promise<ActivityDto[]> {
  return apiRequest<ActivityDto[]>('/activity');
}

export function fetchNotifications(): Promise<NotificationDto[]> {
  return apiRequest<NotificationDto[]>('/notifications');
}

export function createNotification(
  body: CreateNotificationRequestDto,
): Promise<NotificationDto> {
  return apiRequest<NotificationDto>('/notifications', { method: 'POST', body });
}

export function setNotificationRead(id: string, read: boolean): Promise<NotificationDto> {
  return apiRequest<NotificationDto>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    body: { read },
  });
}

export function dismissNotificationApi(id: string): Promise<void> {
  return apiRequest<void>(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
