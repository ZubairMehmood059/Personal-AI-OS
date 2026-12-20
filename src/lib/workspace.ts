import type {
  DocumentCategory,
  SearchEntry,
  WorkspaceDocument,
  WorkspaceFolder,
} from '@/data/mock-data';

export const MAX_WORKSPACE_DOCUMENT_BYTES = 20 * 1024 * 1024;

export const DOCUMENT_CATEGORIES: readonly DocumentCategory[] = [
  'PDF',
  'NOTES',
  'SLIDES',
  'SHEETS',
];

const EXTENSION_CATEGORY: Record<string, DocumentCategory> = {
  pdf: 'PDF',
  txt: 'NOTES',
  md: 'NOTES',
  markdown: 'NOTES',
  rtf: 'NOTES',
  doc: 'NOTES',
  docx: 'NOTES',
  odt: 'NOTES',
  ppt: 'SLIDES',
  pptx: 'SLIDES',
  key: 'SLIDES',
  odp: 'SLIDES',
  xls: 'SHEETS',
  xlsx: 'SHEETS',
  csv: 'SHEETS',
  ods: 'SHEETS',
};

const MIME_CATEGORY: Record<string, DocumentCategory> = {
  'application/pdf': 'PDF',
  'text/plain': 'NOTES',
  'text/markdown': 'NOTES',
  'text/rtf': 'NOTES',
  'application/rtf': 'NOTES',
  'application/msword': 'NOTES',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'NOTES',
  'application/vnd.oasis.opendocument.text': 'NOTES',
  'application/vnd.ms-powerpoint': 'SLIDES',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'SLIDES',
  'application/vnd.oasis.opendocument.presentation': 'SLIDES',
  'application/vnd.ms-excel': 'SHEETS',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'SHEETS',
  'application/vnd.oasis.opendocument.spreadsheet': 'SHEETS',
  'text/csv': 'SHEETS',
};

export function isDocumentCategory(value: string): value is DocumentCategory {
  return (DOCUMENT_CATEGORIES as readonly string[]).includes(value);
}

export function inferDocumentCategory(
  fileName: string,
  mimeType?: string | null,
): DocumentCategory | null {
  const lowerName = fileName.trim().toLowerCase();
  const extension = lowerName.includes('.') ? lowerName.split('.').pop() : undefined;
  if (extension && EXTENSION_CATEGORY[extension]) {
    return EXTENSION_CATEGORY[extension];
  }
  const normalizedMime = (mimeType ?? '').split(';')[0]?.trim().toLowerCase();
  if (normalizedMime && MIME_CATEGORY[normalizedMime]) {
    return MIME_CATEGORY[normalizedMime];
  }
  return null;
}

export function stripFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0) return trimmed;
  return trimmed.slice(0, lastDot).trim();
}

export function formatFileSize(bytes?: number | null): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return 'Size unknown';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb >= 10 ? Math.round(kb) : Number(kb.toFixed(1))} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) return `${Number(mb.toFixed(1))} MB`;
  const gb = mb / 1024;
  return `${Number(gb.toFixed(1))} GB`;
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  if (!Number.isFinite(timestamp)) return 'Recently';
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function normalizeWorkspaceFileName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getWorkspaceFolderName(
  folders: readonly WorkspaceFolder[],
  folderId: string | null | undefined,
): string {
  if (!folderId) return 'Unfiled';
  return folders.find((folder) => folder.id === folderId)?.name ?? 'Unfiled';
}

export interface WorkspaceFolderSummary extends WorkspaceFolder {
  documentCount: number;
}

export function getWorkspaceFolderSummaries(
  folders: readonly WorkspaceFolder[],
  documents: readonly WorkspaceDocument[],
): WorkspaceFolderSummary[] {
  const counts = new Map<string, number>();
  documents.forEach((document) => {
    counts.set(document.folderId, (counts.get(document.folderId) ?? 0) + 1);
  });
  return folders.map((folder) => ({
    ...folder,
    documentCount: counts.get(folder.id) ?? 0,
  }));
}

export function getRecentWorkspaceDocuments(
  documents: readonly WorkspaceDocument[],
): WorkspaceDocument[] {
  return [...documents].sort((a, b) => {
    const aTime = a.lastAccessedAt ?? a.updatedAt;
    const bTime = b.lastAccessedAt ?? b.updatedAt;
    if (bTime !== aTime) return bTime - aTime;
    return a.title.localeCompare(b.title);
  });
}

export function findDuplicateWorkspaceDocument(
  documents: readonly WorkspaceDocument[],
  candidate: Pick<WorkspaceDocument, 'title' | 'fileName' | 'sizeBytes' | 'contentState'>,
): WorkspaceDocument | undefined {
  const candidateName = normalizeWorkspaceFileName(candidate.fileName || candidate.title);
  const candidateSize = candidate.sizeBytes;
  return documents.find((document) => {
    const docName = normalizeWorkspaceFileName(document.fileName || document.title);
    if (docName !== candidateName) return false;
    if (candidateSize != null && document.sizeBytes != null) {
      return candidateSize === document.sizeBytes;
    }
    return true;
  });
}

export interface PickedWorkspaceFile {
  name?: string | null;
  size?: number | null;
  uri?: string | null;
  mimeType?: string | null;
}

export type PickedWorkspaceFileValidation =
  | {
      ok: true;
      fileName: string;
      category: DocumentCategory;
      sizeBytes: number;
      mimeType?: string;
    }
  | {
      ok: false;
      code: 'empty' | 'inaccessible' | 'unsupported' | 'too-large';
      message: string;
    };

export function validatePickedWorkspaceFile(
  asset: PickedWorkspaceFile,
): PickedWorkspaceFileValidation {
  const fileName = typeof asset.name === 'string' ? asset.name.trim() : '';
  if (!fileName) {
    return {
      ok: false,
      code: 'empty',
      message: 'The selected file did not provide a readable name. Nothing was added.',
    };
  }

  // The picker URI is only used as a one-time accessibility signal. Workspace
  // never persists or re-opens device URIs in this local-first build.
  if (typeof asset.uri !== 'string' || !asset.uri.trim()) {
    return {
      ok: false,
      code: 'inaccessible',
      message: 'The selected file could not be accessed. Nothing was added to Workspace.',
    };
  }

  if (typeof asset.size !== 'number' || !Number.isFinite(asset.size) || asset.size < 0) {
    return {
      ok: false,
      code: 'inaccessible',
      message: 'Could not read the selected file size. Nothing was added to Workspace.',
    };
  }

  if (asset.size <= 0) {
    return {
      ok: false,
      code: 'empty',
      message: 'The selected file is empty (0 bytes). Nothing was added to Workspace.',
    };
  }

  const category = inferDocumentCategory(fileName, asset.mimeType);
  if (!category) {
    return {
      ok: false,
      code: 'unsupported',
      message:
        'Unsupported file type. Workspace accepts PDF, notes/documents, slides and spreadsheets.',
    };
  }

  if (asset.size > MAX_WORKSPACE_DOCUMENT_BYTES) {
    return {
      ok: false,
      code: 'too-large',
      message: 'This file is larger than the 20 MB local import limit. Nothing was added.',
    };
  }

  return {
    ok: true,
    fileName,
    category,
    sizeBytes: asset.size,
    mimeType: asset.mimeType?.trim() || undefined,
  };
}

export interface WorkspaceDocumentPreview {
  isMetadataOnly: boolean;
  summary: string;
  takeaways: string[];
}

/**
 * Local preview copy for a Workspace document. Uploaded documents are
 * metadata-only: the picker's file contents are never read, stored, or sent
 * anywhere in this local build.
 */
export function getWorkspaceDocumentPreview(
  document: WorkspaceDocument,
): WorkspaceDocumentPreview {
  if (document.contentState === 'stored') {
    const hasSummary = document.summary.trim().length > 0;
    return {
      isMetadataOnly: false,
      summary: hasSummary
        ? document.summary
        : 'This file is stored securely in your Workspace. AI summary extraction is not connected yet, but you can open or download the original file.',
      takeaways:
        document.takeaways.length > 0
          ? document.takeaways
          : [
              `Stored file: ${document.fileName ?? document.title}.`,
              `Category: ${document.category}. Size: ${document.sizeLabel}.`,
              'Use Open / Download to access the original file. AI extraction is not connected yet.',
            ],
    };
  }

  if (document.contentState === 'metadata-only' || !document.summary.trim()) {
    return {
      isMetadataOnly: true,
      summary: 'Metadata only. Workspace saved details for this document, but no file bytes are stored for this row.',
      takeaways: [
        `Recorded file: ${document.fileName ?? document.title}.`,
        `Category: ${document.category}. Size: ${document.sizeLabel}.`,
        'No file bytes were uploaded or stored for this metadata-only row.',
      ],
    };
  }

  return {
    isMetadataOnly: false,
    summary: document.summary,
    takeaways: document.takeaways.length > 0 ? document.takeaways : ['No takeaways available.'],
  };
}

export function createWorkspaceSearchEntries(
  documents: readonly WorkspaceDocument[],
  folders: readonly WorkspaceFolder[],
): SearchEntry[] {
  return documents.map((document) => {
    const folderName = getWorkspaceFolderName(folders, document.folderId);
    return {
      id: `search-${document.id}`,
      module: 'workspace',
      code: 'M6',
      title: document.title,
      subtitle: `${document.category} - ${folderName}`,
      route: `/module/workspace?document=${encodeURIComponent(document.id)}`,
      keywords: `document file folder ${folderName} ${document.category} ${document.fileName ?? ''} ${document.contentState === 'seed-preview' ? document.summary : 'metadata only'}`,
    };
  });
}
