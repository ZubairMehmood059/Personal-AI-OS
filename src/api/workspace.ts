import { apiRequest } from '@/api/client';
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
