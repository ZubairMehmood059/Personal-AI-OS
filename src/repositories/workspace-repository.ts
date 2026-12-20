import {
  createDocument,
  createFolder,
  deleteDocument,
  deleteFolder,
  fetchWorkspaceSnapshot,
  updateDocument,
  updateFolder,
} from '@/api/workspace';
import type { DocumentDto, FolderDto } from '@/api/contracts';
import type {
  DocumentCategory,
  WorkspaceDocument,
  WorkspaceDocumentContentState,
  WorkspaceFolder,
} from '@/data/mock-data';
import { formatFileSize } from '@/lib/workspace';
import type { SyncCollection, SyncModule } from '@/repositories/sync-engine';
import { asNumber, asString, parseDateMs, parseJsonArray, toIsoOrUndefined } from '@/repositories/helpers';

const CATEGORIES: DocumentCategory[] = ['PDF', 'NOTES', 'SLIDES', 'SHEETS'];

function mapFolder(dto: FolderDto): WorkspaceFolder {
  return { id: asString(dto.id), name: asString(dto.name) };
}

function mapDocument(dto: DocumentDto, local?: WorkspaceDocument, state?: any): WorkspaceDocument {
  const sizeBytes = dto.sizeBytes == null ? undefined : asNumber(dto.sizeBytes);
  const folders: WorkspaceFolder[] = state?.workspaceFolders ?? [];
  const fallbackFolder = folders[0]?.id ?? '';
  const contentState: WorkspaceDocumentContentState =
    dto.contentState === 'seed-preview'
      ? 'seed-preview'
      : dto.contentState === 'stored'
        ? 'stored'
        : 'metadata-only';
  const takeaways = parseJsonArray<unknown>(dto.takeawaysJson)
    .map((entry) => asString(entry))
    .filter((entry) => entry.length > 0);
  return {
    id: asString(dto.id),
    title: asString(dto.title) || 'Untitled document',
    category: CATEGORIES.includes(dto.category as DocumentCategory)
      ? (dto.category as DocumentCategory)
      : 'PDF',
    folderId: dto.folderId ?? fallbackFolder,
    fileName: dto.fileName ?? undefined,
    mimeType: dto.mimeType ?? undefined,
    sizeBytes,
    sizeLabel: asString(dto.sizeLabel) || (sizeBytes != null ? formatFileSize(sizeBytes) : 'Size unknown'),
    updatedAt: parseDateMs(dto.updatedAt, local?.updatedAt ?? Date.now()) ?? Date.now(),
    lastAccessedAt: local?.lastAccessedAt,
    favorite: Boolean(dto.favorite),
    contentState,
    summary: asString(dto.summary),
    takeaways,
    checksumSha256: dto.checksumSha256 ?? undefined,
  };
}

function documentBody(item: WorkspaceDocument) {
  return {
    title: item.title,
    category: item.category,
    folderId: item.folderId || null,
    fileName: item.fileName ?? null,
    mimeType: item.mimeType ?? null,
    sizeBytes: item.sizeBytes ?? null,
    sizeLabel: item.sizeLabel,
    updatedAt: toIsoOrUndefined(item.updatedAt) ?? null,
    favorite: item.favorite,
    contentState: item.contentState,
    summary: item.summary,
    takeawaysJson: JSON.stringify(item.takeaways ?? []),
  };
}

const folders: SyncCollection = {
  key: 'workspace.folders',
  stateKey: 'workspaceFolders',
  select: (snapshot) => snapshot.folders ?? [],
  mapServer: (dto: FolderDto) => mapFolder(dto),
  create: (item: WorkspaceFolder) => createFolder({ name: item.name }),
  update: (id, item: WorkspaceFolder) => updateFolder(id, { name: item.name }),
  remove: (id) => deleteFolder(id),
};

const documents: SyncCollection = {
  key: 'workspace.documents',
  stateKey: 'workspaceDocuments',
  select: (snapshot) => snapshot.documents ?? [],
  mapServer: (dto: DocumentDto, local?: WorkspaceDocument, state?: any) =>
    mapDocument(dto, local, state),
  // Access tracking is local-only UI state and must not trigger server writes.
  fingerprint: (item: WorkspaceDocument) => {
    const { lastAccessedAt: _ignored, ...persisted } = item;
    return JSON.stringify(persisted);
  },
  create: (item: WorkspaceDocument) => createDocument(documentBody(item)),
  update: (id, item: WorkspaceDocument) => updateDocument(id, documentBody(item)),
  remove: (id) => deleteDocument(id),
};

export const workspaceSyncModule: SyncModule = {
  id: 'workspace',
  fetchSnapshot: fetchWorkspaceSnapshot,
  collections: [folders, documents],
};
