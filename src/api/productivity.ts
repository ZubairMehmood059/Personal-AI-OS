import { apiRequest } from '@/api/client';
import type {
  ProductivitySnapshotDto,
  SimpleEntryDto,
  SimpleRequestDto,
  TaskDto,
  TaskRequestDto,
} from '@/api/contracts';

export type SimpleListSlug = 'reminders' | 'routines' | 'notes' | 'goals';

export function fetchProductivitySnapshot(): Promise<ProductivitySnapshotDto> {
  return apiRequest<ProductivitySnapshotDto>('/productivity');
}

export function createTask(body: TaskRequestDto): Promise<TaskDto> {
  return apiRequest<TaskDto>('/productivity/tasks', { method: 'POST', body });
}

export function updateTask(id: string, body: TaskRequestDto): Promise<TaskDto> {
  return apiRequest<TaskDto>(`/productivity/tasks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteTask(id: string): Promise<void> {
  return apiRequest<void>(`/productivity/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createSimpleEntry(
  list: SimpleListSlug,
  body: SimpleRequestDto,
): Promise<SimpleEntryDto> {
  return apiRequest<SimpleEntryDto>(`/productivity/${list}`, { method: 'POST', body });
}

export function updateSimpleEntry(
  list: SimpleListSlug,
  id: string,
  body: SimpleRequestDto,
): Promise<SimpleEntryDto> {
  return apiRequest<SimpleEntryDto>(`/productivity/${list}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteSimpleEntry(list: SimpleListSlug, id: string): Promise<void> {
  return apiRequest<void>(`/productivity/${list}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
