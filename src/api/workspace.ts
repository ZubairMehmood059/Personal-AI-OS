import { apiRequest, downloadBinary, uploadMultipart } from '@/api/client';
import type { BinaryResponse, UploadFileInput } from '@/api/client';
import type {
  DocumentDto,
  DocumentRequestDto,
  FolderDto,
  FolderRequestDto,
  WorkspaceSnapshotDto,
} from '@/api/contracts';

export function fetchWorkspaceSnapshot(): Promise<WorkspaceSnapshotDto> {
  return apiRequest<WorkspaceSnapshotDto>('/workspace');
}

export function createFolder(body: FolderRequestDto): Promise<FolderDto> {
  return apiRequest<FolderDto>('/workspace/folders', { method: 'POST', body });
}

export function updateFolder(id: string, body: FolderRequestDto): Promise<FolderDto> {
  return apiRequest<FolderDto>(`/workspace/folders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteFolder(id: string): Promise<void> {
  return apiRequest<void>(`/workspace/folders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createDocument(body: DocumentRequestDto): Promise<DocumentDto> {
  return apiRequest<DocumentDto>('/workspace/documents', { method: 'POST', body });
}

export function updateDocument(id: string, body: DocumentRequestDto): Promise<DocumentDto> {
  return apiRequest<DocumentDto>(`/workspace/documents/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteDocument(id: string): Promise<void> {
  return apiRequest<void>(`/workspace/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function uploadWorkspaceDocument(input: {
  file: UploadFileInput;
  title?: string;
  category?: string;
  folderId?: string | null;
  onProgress?: (progress: { loaded: number; total?: number; fraction?: number }) => void;
  signal?: AbortSignal;
}): Promise<DocumentDto> {
  const configured = Number(process.env.EXPO_PUBLIC_UPLOAD_TIMEOUT_MS ?? 120000);
  const timeoutMs = Number.isFinite(configured) ? Math.max(5000, configured) : 120000;
  return uploadMultipart<DocumentDto>('/workspace/documents/upload', {
    file: input.file,
    fields: {
      title: input.title,
      category: input.category,
      folderId: input.folderId ?? undefined,
    },
    timeoutMs,
    onProgress: input.onProgress,
    signal: input.signal,
  });
}

export function downloadWorkspaceDocument(
  id: string,
  options: { signal?: AbortSignal } = {},
): Promise<BinaryResponse> {
  const configured = Number(process.env.EXPO_PUBLIC_UPLOAD_TIMEOUT_MS ?? 120000);
  const timeoutMs = Number.isFinite(configured) ? Math.max(5000, configured) : 120000;
  return downloadBinary(`/workspace/documents/${encodeURIComponent(id)}/download`, {
    timeoutMs,
    signal: options.signal,
  });
}
