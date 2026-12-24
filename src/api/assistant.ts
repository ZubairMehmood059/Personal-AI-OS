import { apiRequest } from '@/api/client';
import type {
  SendMessageRequestDto,
  SendMessageResponseDto,
  ThreadDetailDto,
  ThreadDto,
} from '@/api/contracts';

const ASSISTANT_SEND_TIMEOUT_MS = 90000;

export function fetchThreads(): Promise<ThreadDto[]> {
  return apiRequest<ThreadDto[]>('/assistant/threads');
}

export function fetchThread(id: string): Promise<ThreadDetailDto> {
  return apiRequest<ThreadDetailDto>(`/assistant/threads/${encodeURIComponent(id)}`);
}

export function createThread(title: string): Promise<ThreadDto> {
  return apiRequest<ThreadDto>('/assistant/threads', {
    method: 'POST',
    body: { title },
  });
}

export function deleteThread(id: string): Promise<void> {
  return apiRequest<void>(`/assistant/threads/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function sendThreadMessage(
  id: string,
  body: SendMessageRequestDto,
): Promise<SendMessageResponseDto> {
  return apiRequest<SendMessageResponseDto>(
    `/assistant/threads/${encodeURIComponent(id)}/messages`,
    { method: 'POST', body, timeoutMs: ASSISTANT_SEND_TIMEOUT_MS },
  );
}
