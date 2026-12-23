import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Clock from 'lucide-react-native/dist/esm/icons/clock.mjs';
import FileSpreadsheet from 'lucide-react-native/dist/esm/icons/file-spreadsheet.mjs';
import FileText from 'lucide-react-native/dist/esm/icons/file-text.mjs';
import Folder from 'lucide-react-native/dist/esm/icons/folder.mjs';
import FolderOpen from 'lucide-react-native/dist/esm/icons/folder-open.mjs';
import FolderPlus from 'lucide-react-native/dist/esm/icons/folder-plus.mjs';
import History from 'lucide-react-native/dist/esm/icons/history.mjs';
import Presentation from 'lucide-react-native/dist/esm/icons/presentation.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import Star from 'lucide-react-native/dist/esm/icons/star.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import Upload from 'lucide-react-native/dist/esm/icons/upload.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  GlassChip,
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassSearchField,
  GlassSegmentedControl,
  LiquidGlassCard,
  type SegmentedOption,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import {
  ConfirmSheet,
  DocumentPreviewSheet,
  EditDocumentSheet,
  NewFolderSheet,
  UploadDocumentSheet,
} from '@/components/workspace/WorkspaceSheets';
import type { DocumentCategory, WorkspaceDocument } from '@/data/mock-data';
import {
  DOCUMENT_CATEGORIES,
  formatRelativeTime,
  getRecentWorkspaceDocuments,
  getWorkspaceFolderName,
  getWorkspaceFolderSummaries,
  type WorkspaceFolderSummary,
} from '@/lib/workspace';
import {
  getWorkspaceCounts,
  useWorkspaceStore,
  type WorkspaceDocumentPatch,
} from '@/state/workspace-store';
import { fontFamily, fontSizes, layout, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { getSessionMode } from '@/services/session';
import { refreshBackendWorkspace } from '@/repositories/sync-engine';
import { useSyncStore } from '@/state/sync-store';
import { SkeletonGlassBlock } from '@/components/glass';
import { getErrorMessage } from '@/api/errors';
import { downloadWorkspaceDocument } from '@/api/workspace';

type WorkspaceTab = 'overview' | 'explorer' | 'favorites' | 'recent';
type CategoryFilter = 'ALL' | DocumentCategory;
type BannerTone = 'success' | 'info' | 'error';

const TAB_OPTIONS: SegmentedOption<WorkspaceTab>[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'explorer', label: 'Explorer' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'recent', label: 'Recent' },
];

const CATEGORY_FILTERS: CategoryFilter[] = ['ALL', ...DOCUMENT_CATEGORIES];

const CATEGORY_ICONS: Record<DocumentCategory, React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>> = {
  PDF: FileText,
  NOTES: FileText,
  SLIDES: Presentation,
  SHEETS: FileSpreadsheet,
};

function pluralizeItems(count: number): string {
  return `${count} item${count === 1 ? '' : 's'}`;
}

function sortByNameAndDate(documents: WorkspaceDocument[]): WorkspaceDocument[] {
  return [...documents].sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a.title.localeCompare(b.title);
  });
}

export function WorkspaceModuleScreen() {
  const { colors, glass, isDark } = useTheme();
  const params = useLocalSearchParams<{ quick?: string; document?: string }>();
  const quick = Array.isArray(params.quick) ? params.quick[0] : params.quick;
  const documentParam = Array.isArray(params.document) ? params.document[0] : params.document;

  const folders = useWorkspaceStore((state) => state.workspaceFolders);
  const documents = useWorkspaceStore((state) => state.workspaceDocuments);
  const addWorkspaceFolder = useWorkspaceStore((state) => state.addWorkspaceFolder);
  const deleteWorkspaceFolder = useWorkspaceStore((state) => state.deleteWorkspaceFolder);
  const addWorkspaceDocument = useWorkspaceStore((state) => state.addWorkspaceDocument);
  const insertWorkspaceDocumentFromServer = useWorkspaceStore((state) => state.insertWorkspaceDocumentFromServer);
  const updateWorkspaceDocument = useWorkspaceStore((state) => state.updateWorkspaceDocument);
  const toggleWorkspaceDocumentFavorite = useWorkspaceStore(
    (state) => state.toggleWorkspaceDocumentFavorite,
  );
  const markWorkspaceDocumentAccessed = useWorkspaceStore(
    (state) => state.markWorkspaceDocumentAccessed,
  );
  const deleteWorkspaceDocument = useWorkspaceStore((state) => state.deleteWorkspaceDocument);

  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [folderFilter, setFolderFilter] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; tone: BannerTone } | null>(null);
  const backendMode = getSessionMode() === 'backend';
  const syncStatus = useSyncStore((st) => st.status);
  const syncError = useSyncStore((st) => st.error);
  const syncHydrated = useSyncStore((st) => st.hydrated);
  const workspaceLoading = backendMode && !syncHydrated && syncStatus === 'loading';
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFolderId, setUploadFolderId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [openBusy, setOpenBusy] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);
  const [deleteFolderId, setDeleteFolderId] = useState<string | null>(null);

  const showBanner = useCallback((text: string, tone: BannerTone = 'success') => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setBanner({ text, tone });
    bannerTimerRef.current = setTimeout(() => {
      bannerTimerRef.current = null;
      setBanner(null);
    }, 4500);
  }, []);

  useEffect(
    () => () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    },
    [],
  );

  const folderSummaries = useMemo<WorkspaceFolderSummary[]>(
    () => getWorkspaceFolderSummaries(folders, documents),
    [folders, documents],
  );
  const counts = useMemo(
    () => getWorkspaceCounts({ workspaceFolders: folders, workspaceDocuments: documents }),
    [folders, documents],
  );
  const folderFilterName = folderFilter
    ? getWorkspaceFolderName(folders, folderFilter)
    : null;

  const trimmedQuery = search.trim().toLowerCase();

  const documentMatches = useCallback(
    (document: WorkspaceDocument) => {
      if (category !== 'ALL' && document.category !== category) return false;
      if (!trimmedQuery) return true;
      const folderName = getWorkspaceFolderName(folders, document.folderId);
      const haystack = [
        document.title,
        document.fileName ?? '',
        document.category,
        folderName,
        document.summary,
        document.contentState === 'metadata-only' ? 'metadata only' : 'local preview',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmedQuery);
    },
    [category, folders, trimmedQuery],
  );

  const overviewDocuments = useMemo(
    () => sortByNameAndDate(documents.filter(documentMatches)),
    [documentMatches, documents],
  );

  const explorerDocuments = useMemo(
    () =>
      sortByNameAndDate(
        documents.filter(
          (document) =>
            (folderFilter === null || document.folderId === folderFilter) &&
            documentMatches(document),
        ),
      ),
    [documentMatches, documents, folderFilter],
  );

  const favoriteDocuments = useMemo(
    () => sortByNameAndDate(documents.filter((document) => document.favorite && documentMatches(document))),
    [documentMatches, documents],
  );

  const recentDocuments = useMemo(
    () => getRecentWorkspaceDocuments(documents).filter(documentMatches),
    [documentMatches, documents],
  );

  const visibleFolders = useMemo(
    () =>
      folderSummaries.filter((folder) => {
        if (!trimmedQuery && category === 'ALL') return true;
        if (trimmedQuery && folder.name.toLowerCase().includes(trimmedQuery)) return true;
        return documents.some(
          (document) =>
            document.folderId === folder.id &&
            (category === 'ALL' || document.category === category) &&
            (!trimmedQuery || documentMatches(document)),
        );
      }),
    [category, documentMatches, documents, folderSummaries, trimmedQuery],
  );

  const previewDocument = previewId
    ? documents.find((document) => document.id === previewId) ?? null
    : null;
  const editingDocument = editId
    ? documents.find((document) => document.id === editId) ?? null
    : null;
  const deleteDocument = deleteDocId
    ? documents.find((document) => document.id === deleteDocId) ?? null
    : null;
  const deleteFolder = deleteFolderId
    ? folders.find((folder) => folder.id === deleteFolderId) ?? null
    : null;

  useEffect(() => {
    if (previewOpen && previewId && !documents.some((document) => document.id === previewId)) {
      setPreviewOpen(false);
      setPreviewId(null);
    }
    if (editId && !documents.some((document) => document.id === editId)) {
      setEditId(null);
    }
    if (deleteDocId && !documents.some((document) => document.id === deleteDocId)) {
      setDeleteDocId(null);
    }
  }, [deleteDocId, documents, editId, previewId, previewOpen]);

  useEffect(() => {
    if (folderFilter && !folders.some((folder) => folder.id === folderFilter)) {
      setFolderFilter(null);
    }
  }, [folderFilter, folders]);

  useEffect(() => {
    if (deleteFolderId && !folders.some((folder) => folder.id === deleteFolderId)) {
      setDeleteFolderId(null);
    }
  }, [deleteFolderId, folders]);

  const openUpload = useCallback(
    (initialFolderId?: string | null) => {
      setUploadFolderId(initialFolderId === undefined ? folderFilter : initialFolderId);
      setUploadOpen(true);
    },
    [folderFilter],
  );

  const lastQuickRef = useRef<string | null>(null);
  useEffect(() => {
    if (quick !== 'upload') {
      lastQuickRef.current = null;
      return;
    }
    if (lastQuickRef.current === 'upload') return;
    lastQuickRef.current = 'upload';
    openUpload(folderFilter);
    router.setParams({ quick: undefined });
  }, [folderFilter, openUpload, quick]);

  const lastDocumentParamRef = useRef<string | null>(null);
  useEffect(() => {
    if (!documentParam) {
      lastDocumentParamRef.current = null;
      return;
    }
    if (lastDocumentParamRef.current === documentParam) return;
    lastDocumentParamRef.current = documentParam;
    const target = useWorkspaceStore
      .getState()
      .workspaceDocuments.find((document) => document.id === documentParam);
    if (target) {
      markWorkspaceDocumentAccessed(target.id);
      setPreviewId(target.id);
      setPreviewOpen(true);
    } else {
      showBanner(
        'That document is no longer available in Workspace. It may have been deleted.',
        'error',
      );
    }
    router.setParams({ document: undefined });
  }, [documentParam, markWorkspaceDocumentAccessed, showBanner]);

  const openDocument = useCallback(
    (document: WorkspaceDocument) => {
      markWorkspaceDocumentAccessed(document.id);
      setPreviewId(document.id);
      setPreviewOpen(true);
    },
    [markWorkspaceDocumentAccessed],
  );

  const openFolder = useCallback((folderId: string) => {
    setFolderFilter(folderId);
    setTab('explorer');
  }, []);

  const clearFilters = useCallback(() => {
    setSearch('');
    setCategory('ALL');
    setFolderFilter(null);
  }, []);

  const clearFiltersLabel = 'Clear filters';
  const showClearFilters =
    Boolean(trimmedQuery) || category !== 'ALL' || (tab === 'explorer' && folderFilter !== null);

  const handleUploaded = useCallback(
    (title: string) => {
      showBanner(
        backendMode
          ? `Uploaded "${title}" to your private Workspace storage.`
          : `Saved local metadata for "${title}". This session is not connected to backend file storage.`,
        'success',
      );
    },
    [backendMode, showBanner],
  );

  const handleCreatedFolder = useCallback(
    (folderId: string, name: string) => {
      if (tab === 'explorer') setFolderFilter(folderId);
      showBanner(`Created folder â€œ${name}â€.`, 'success');
    },
    [showBanner, tab],
  );

  const handleOpenFile = useCallback(async () => {
    if (!previewDocument) return;
    if (previewDocument.contentState !== 'stored') {
      setOpenError('This document has no stored file. Only backend-uploaded files can be downloaded.');
      return;
    }
    setOpenError(null);
    setOpenBusy(true);
    try {
      const result = await downloadWorkspaceDocument(previewDocument.id);
      const fileName = result.fileName || previewDocument.fileName || `${previewDocument.title || 'document'}`;
      const mimeType = result.headers.get('content-type') || previewDocument.mimeType || 'application/octet-stream';

      if (Platform.OS === 'web') {
        const blob = new Blob([result.bytes], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showBanner(`Downloaded "${fileName}".`, 'success');
        return;
      }

      const FileSystem = await import('expo-file-system');
      const Sharing = await import('expo-sharing');
      const safeName = fileName.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-120) || 'document';
      const target = new FileSystem.File(FileSystem.Paths.cache, `workspace-${previewDocument.id}-${Date.now()}-${safeName}`);
      target.write(new Uint8Array(result.bytes));
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(target.uri, { mimeType, dialogTitle: fileName });
      } else {
        showBanner(`File saved to ${target.uri}`, 'success');
      }
    } catch (e) {
      setOpenError(getErrorMessage(e, 'The file could not be downloaded.'));
    } finally {
      setOpenBusy(false);
    }
  }, [previewDocument, showBanner]);

  const requestEditPreview = useCallback(() => {
    if (!previewDocument) return;
    setPreviewOpen(false);
    setEditId(previewDocument.id);
  }, [previewDocument]);

  const closeEditAndReturn = useCallback(() => {
    const currentId = editId;
    setEditId(null);
    if (
      currentId &&
      useWorkspaceStore.getState().workspaceDocuments.some((document) => document.id === currentId)
    ) {
      setPreviewId(currentId);
      setPreviewOpen(true);
    }
  }, [editId]);

  const handleSaveEdit = useCallback(
    (patch: WorkspaceDocumentPatch) => {
      if (!editingDocument) return;
      updateWorkspaceDocument(editingDocument.id, patch);
      showBanner('Document metadata updated on this device.', 'success');
    },
    [editingDocument, showBanner, updateWorkspaceDocument],
  );

  const requestDeletePreview = useCallback(() => {
    if (!previewDocument) return;
    setPreviewOpen(false);
    setDeleteDocId(previewDocument.id);
  }, [previewDocument]);

  const cancelDeleteDocument = useCallback(() => {
    setDeleteDocId(null);
    if (
      previewId &&
      useWorkspaceStore.getState().workspaceDocuments.some((document) => document.id === previewId)
    ) {
      setPreviewOpen(true);
    }
  }, [previewId]);

  const confirmDeleteDocument = useCallback(() => {
    if (!deleteDocument) return;
    const title = deleteDocument.title;
    const wasPreviewed = previewId === deleteDocument.id;
    deleteWorkspaceDocument(deleteDocument.id);
    setDeleteDocId(null);
    if (wasPreviewed) {
      setPreviewOpen(false);
      setPreviewId(null);
    }
    showBanner(
      deleteDocument.contentState === 'stored'
        ? `Deleted "${title}" and removed its stored file.`
        : `Removed "${title}" from Workspace.`,
      'success',
    );
  }, [deleteDocument, deleteWorkspaceDocument, previewId, showBanner]);

  const requestDeleteFolder = useCallback(() => {
    if (!folderFilter) return;
    if (folders.length <= 1) {
      showBanner(
        'At least one folder is required. Create another folder before deleting this one.',
        'info',
      );
      return;
    }
    setDeleteFolderId(folderFilter);
  }, [folderFilter, folders.length, showBanner]);

  const confirmDeleteFolder = useCallback(() => {
    if (!deleteFolder) return;
    const name = deleteFolder.name;
    const movedCount = documents.filter((document) => document.folderId === deleteFolder.id).length;
    const fallback = folders.find((folder) => folder.id !== deleteFolder.id);
    const deletedId = deleteFolder.id;
    const ok = deleteWorkspaceFolder(deletedId);
    setDeleteFolderId(null);
    if (!ok) {
      showBanner(
        'At least one folder is required. Create another folder before deleting this one.',
        'info',
      );
      return;
    }
    if (folderFilter === deletedId) {
      setFolderFilter(fallback?.id ?? null);
    }
    showBanner(
      movedCount > 0
        ? `Deleted â€œ${name}â€. ${movedCount} document${movedCount === 1 ? '' : 's'} moved to â€œ${fallback?.name ?? 'another folder'}â€.`
        : `Deleted empty folder â€œ${name}â€.`,
      'success',
    );
  }, [deleteFolder, deleteWorkspaceFolder, documents, folderFilter, folders, showBanner]);

  const handleAnalyze = useCallback(() => {
    if (!previewDocument) return;
    const metadataOnly = previewDocument.contentState === 'metadata-only';
    const prompt = metadataOnly
      ? `Review the saved metadata for "${previewDocument.title}" and explain what is available in Workspace.`
      : `Summarize "${previewDocument.title}" and list the key takeaways.`;
    const documentId = previewDocument.id;
    setPreviewOpen(false);
    setPreviewId(null);
    router.push(
      `/assistant?prompt=${encodeURIComponent(prompt)}&documentId=${encodeURIComponent(documentId)}`,
    );
  }, [previewDocument]);

  const deleteFolderMessage = useMemo(() => {
    if (!deleteFolder) return '';
    const movedCount = documents.filter((document) => document.folderId === deleteFolder.id).length;
    const fallback = folders.find((folder) => folder.id !== deleteFolder.id);
    if (movedCount > 0) {
      return `â€œ${deleteFolder.name}â€ contains ${movedCount} document${movedCount === 1 ? '' : 's'}. They will be moved to â€œ${fallback?.name ?? 'another folder'}â€ and keep their favorite and recent status. Only the local folder metadata is removed; original files are not touched.`;
    }
    return `â€œ${deleteFolder.name}â€ is empty. Deleting it removes only the local folder metadata from this device.`;
  }, [deleteFolder, documents, folders]);

  const renderDocumentCard = (document: WorkspaceDocument) => (
    <DocumentCard
      key={document.id}
      document={document}
      folderName={getWorkspaceFolderName(folders, document.folderId)}
      onOpen={() => openDocument(document)}
      onToggleFavorite={() => toggleWorkspaceDocumentFavorite(document.id)}
    />
  );

  const renderCategoryFilters = () => (
    <View style={styles.filterBlock}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {CATEGORY_FILTERS.map((option) => (
          <GlassChip
            key={option}
            label={option}
            compact
            selected={category === option}
            tone="accent"
            onPress={() => setCategory(option)}
          />
        ))}
      </ScrollView>
      {showClearFilters ? (
        <Pressable
          onPress={clearFilters}
          accessibilityRole="button"
          accessibilityLabel={clearFiltersLabel}
          style={({ pressed }) => [
            styles.clearFilters,
            {
              borderColor: withAlpha(colors.primary, 0.35),
              backgroundColor: withAlpha(colors.primary, isDark ? 0.14 : 0.07),
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <X size={13} color={colors.primary} strokeWidth={2.2} />
          <Text style={[type.labelSmall, { color: colors.primary }]}>{clearFiltersLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const renderEmptyState = (
    title: string,
    message: string,
    actionLabel?: string,
    onAction?: () => void,
  ) => (
    <LiquidGlassCard padding={spacing.lg} contentStyle={styles.emptyContent}>
      <View
        style={[
          styles.emptyIcon,
          { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
        ]}
      >
        <FolderOpen size={22} color={colors.primary} strokeWidth={2.1} />
      </View>
      <Text style={[type.titleMedium, { color: colors.onSurface }]}>{title}</Text>
      <Text style={[type.bodySmall, { color: colors.mutedText }]}>{message}</Text>
      {actionLabel && onAction ? (
        <GlassOutlinedButton label={actionLabel} onPress={onAction} fullWidth />
      ) : null}
    </LiquidGlassCard>
  );

  const bannerColor =
    banner?.tone === 'error'
      ? colors.error
      : banner?.tone === 'success'
        ? colors.success
        : colors.primary;

  const totalDocumentsLabel = pluralizeItems(counts.documents);

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.header}>
        <GlassIconButton
          accessibilityLabel="Go back"
          onPress={() => safeBack('/(tabs)/modules')}
          size={44}
          icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
        />
        <View style={styles.headerCopy}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>M6 Â· WORKSPACE</Text>
          <Text style={[type.headlineLarge, { color: colors.onSurface }]} numberOfLines={2}>
            Digital Workspace
          </Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
            Explorer, categories & local previews
          </Text>
        </View>
        <GlassIconButton
          accessibilityLabel="Upload document"
          onPress={() => openUpload()}
          size={44}
          icon={<Upload size={18} color={colors.primary} strokeWidth={2.1} />}
        />
      </View>

      {backendMode ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>{workspaceLoading ? 'Loading workspace?' : syncStatus === 'syncing' ? 'Syncing workspace?' : syncStatus === 'error' ? 'Workspace sync issue' : 'Backend synced'}</Text>
              <Text style={[type.bodySmall, { color: syncStatus === 'error' ? colors.error : colors.mutedText }]} numberOfLines={3}>{syncError ?? (syncHydrated ? 'Folders and document metadata are loaded from the backend.' : 'Fetching your workspace data from the server.')}</Text>
            </View>
            {syncStatus === 'error' ? <GlassOutlinedButton label="Retry" onPress={() => { void refreshBackendWorkspace(); }} /> : null}
          </View>
          {workspaceLoading ? (<View style={{ gap: 8, marginTop: spacing.sm }}><SkeletonGlassBlock height={14} width="92%" /><SkeletonGlassBlock height={14} width="72%" /></View>) : null}
        </LiquidGlassCard>
      ) : null}
      {banner ? (
        <View
          style={[
            styles.banner,
            {
              borderColor: withAlpha(bannerColor, 0.35),
              backgroundColor: withAlpha(bannerColor, isDark ? 0.16 : 0.08),
            },
          ]}
          accessibilityLiveRegion="polite"
        >
          <Text style={[type.bodySmall, styles.bannerText, { color: colors.onSurface }]}>
            {banner.text}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={() => setBanner(null)}
            style={({ pressed }) => [styles.dismissHit, pressed && { opacity: 0.6 }]}
          >
            <X size={15} color={colors.mutedText} strokeWidth={2} />
          </Pressable>
        </View>
      ) : null}

      <GlassSegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />

      <GlassSearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Search documents & folders..."
      />

      {tab === 'overview' ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.sectionTitleRow}>
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>Folders</Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                {counts.folders}
              </Text>
            </View>
            <GlassIconButton
              accessibilityLabel="Create folder"
              onPress={() => setNewFolderOpen(true)}
              size={34}
              icon={<FolderPlus size={16} color={colors.primary} strokeWidth={2.1} />}
            />
          </View>

          {visibleFolders.length > 0 ? (
            <View style={styles.folderGrid}>
              {visibleFolders.map((folder) => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  onPress={() => openFolder(folder.id)}
                />
              ))}
            </View>
          ) : (
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              No folders match your current search or category filter.
            </Text>
          )}

          {renderCategoryFilters()}

          <View style={styles.sectionHead}>
            <View style={styles.sectionTitleRow}>
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>Documents</Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                {totalDocumentsLabel}
              </Text>
            </View>
          </View>

          {overviewDocuments.length > 0
            ? overviewDocuments.map(renderDocumentCard)
            : documents.length === 0
              ? renderEmptyState(
                  'No documents yet',
                  'Upload document with the upload button. Files stay on your deviceâ€”only the name, type, and size metadata are saved locally.',
                  'Add document',
                  () => openUpload(),
                )
              : renderEmptyState(
                  'No documents match these filters',
                  'Try a different search term or category, or clear the active filters.',
                  clearFiltersLabel,
                  clearFilters,
                )}
        </View>
      ) : null}

      {tab === 'explorer' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.sm} radius={radii.medium}>
            <View style={styles.explorerHead}>
              <Text style={[styles.eyebrow, { color: colors.mutedText }]}>FOLDERS</Text>
              <View style={styles.explorerActions}>
                {folderFilter ? (
                  <Pressable
                    onPress={requestDeleteFolder}
                    accessibilityRole="button"
                    accessibilityLabel={
                      folderFilterName ? `Delete folder ${folderFilterName}` : 'Delete folder'
                    }
                    hitSlop={6}
                    style={({ pressed }) => [styles.smallAction, pressed && { opacity: 0.65 }]}
                  >
                    <Trash2 size={13} color={colors.error} strokeWidth={2} />
                    <Text style={[type.labelSmall, { color: colors.error }]}>Delete folder</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => setNewFolderOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Create folder"
                  hitSlop={6}
                  style={({ pressed }) => [styles.smallAction, pressed && { opacity: 0.65 }]}
                >
                  <FolderPlus size={13} color={colors.primary} strokeWidth={2} />
                  <Text style={[type.labelSmall, { color: colors.primary }]}>New folder</Text>
                </Pressable>
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              <GlassChip
                label={`All (${documents.length})`}
                compact
                selected={folderFilter === null}
                tone="accent"
                onPress={() => setFolderFilter(null)}
              />
              {folderSummaries.map((folder) => (
                <GlassChip
                  key={folder.id}
                  label={`${folder.name} (${folder.documentCount})`}
                  compact
                  selected={folderFilter === folder.id}
                  tone="accent"
                  onPress={() => setFolderFilter(folder.id)}
                  icon={
                    <Folder
                      size={13}
                      color={folderFilter === folder.id ? colors.primary : colors.mutedText}
                      strokeWidth={2}
                    />
                  }
                />
              ))}
            </ScrollView>
          </LiquidGlassCard>

          {renderCategoryFilters()}

          <View style={styles.sectionHead}>
            <View style={styles.sectionTitleRow}>
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>
                {folderFilterName ?? 'All documents'}
              </Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                {pluralizeItems(explorerDocuments.length)}
              </Text>
            </View>
          </View>

          {explorerDocuments.length > 0
            ? explorerDocuments.map(renderDocumentCard)
            : documents.length === 0
              ? renderEmptyState(
                  'No documents yet',
                  'Add document metadata with the upload button. Files stay on your deviceâ€”only the name, type, and size metadata are saved locally.',
                  'Add document',
                  () => openUpload(folderFilter),
                )
              : renderEmptyState(
                  folderFilterName
                    ? `No documents in ${folderFilterName}`
                    : 'No documents match these filters',
                  'Adjust the folder, category, or search filters, or add a document to this folder.',
                  showClearFilters ? clearFiltersLabel : 'Add document',
                  showClearFilters ? clearFilters : () => openUpload(folderFilter),
                )}
        </View>
      ) : null}

      {tab === 'favorites' ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.sectionTitleRow}>
              <Star size={17} color={colors.chartWarmGold} strokeWidth={2.1} />
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>Favorites</Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                {pluralizeItems(counts.favorites)}
              </Text>
            </View>
          </View>

          {renderCategoryFilters()}

          {favoriteDocuments.length > 0
            ? favoriteDocuments.map(renderDocumentCard)
            : counts.favorites === 0
              ? renderEmptyState(
                  'No favorites yet',
                  'Star a document from Overview, Explorer, or its preview to keep it one tap away.',
                  'Browse documents',
                  () => setTab('explorer'),
                )
              : renderEmptyState(
                  'No favorites match these filters',
                  'Clear the active search or category filter to see all of your favorites.',
                  clearFiltersLabel,
                  clearFilters,
                )}
        </View>
      ) : null}

      {tab === 'recent' ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.sectionTitleRow}>
              <Clock size={17} color={colors.primary} strokeWidth={2.1} />
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>Recent</Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                {pluralizeItems(recentDocuments.length)}
              </Text>
            </View>
          </View>

          {renderCategoryFilters()}

          {recentDocuments.length > 0
            ? recentDocuments.map(renderDocumentCard)
            : documents.length === 0
              ? renderEmptyState(
                  'No documents yet',
                  'Add document metadata to start building your recent activity list.',
                  'Add document',
                  () => openUpload(),
                )
              : renderEmptyState(
                  'No recent documents match these filters',
                  'Clear the active search or category filter to see your recent documents.',
                  clearFiltersLabel,
                  clearFilters,
                )}
        </View>
      ) : null}

      <View
        style={[
          styles.localNote,
          { borderColor: glass.border, backgroundColor: withAlpha(colors.primary, isDark ? 0.08 : 0.04) },
        ]}
      >
        <Sparkles size={15} color={colors.primary} strokeWidth={2.1} />
        <Text style={[type.bodySmall, styles.localNoteText, { color: colors.mutedText }]}>
          {backendMode
            ? 'Files you upload are stored privately in your Workspace backend. Metadata and file access are protected by your account.'
            : 'Local preview mode: this session is not connected to backend file storage. Sample/local metadata rows are not uploaded.'}
        </Text>
      </View>

      <UploadDocumentSheet
        visible={uploadOpen}
        folders={folders}
        documents={documents}
        initialFolderId={uploadFolderId}
        onClose={() => setUploadOpen(false)}
        onCreateFolder={addWorkspaceFolder}
        onAddDocument={addWorkspaceDocument}
        onInsertServerDocument={insertWorkspaceDocumentFromServer}
        onUploaded={handleUploaded}
      />

      <DocumentPreviewSheet
        visible={previewOpen && Boolean(previewDocument)}
        document={previewDocument}
        folderName={
          previewDocument
            ? getWorkspaceFolderName(folders, previewDocument.folderId)
            : 'Unfiled'
        }
        onClose={() => {
          setPreviewOpen(false);
          setPreviewId(null);
          setOpenError(null);
        }}
        onToggleFavorite={() => {
          if (previewDocument) toggleWorkspaceDocumentFavorite(previewDocument.id);
        }}
        onEdit={requestEditPreview}
        onDelete={requestDeletePreview}
        onAnalyze={handleAnalyze}
        onOpenFile={handleOpenFile}
        openBusy={openBusy}
        openError={openError}
      />

      <EditDocumentSheet
        visible={Boolean(editingDocument)}
        document={editingDocument}
        folders={folders}
        onClose={closeEditAndReturn}
        onSave={handleSaveEdit}
      />

      <NewFolderSheet
        visible={newFolderOpen}
        folders={folders}
        onClose={() => setNewFolderOpen(false)}
        onCreateFolder={addWorkspaceFolder}
        onCreated={handleCreatedFolder}
      />

      <ConfirmSheet
        visible={Boolean(deleteDocument)}
        title="Delete document metadata?"
        message={
          deleteDocument
            ? `â€œ${deleteDocument.title}â€ will be removed from Workspace along with its favorite and recent history. This removes saved metadata only; the original file on your device is not deleted.`
            : ''
        }
        confirmLabel="Delete metadata"
        onClose={cancelDeleteDocument}
        onConfirm={confirmDeleteDocument}
      />

      <ConfirmSheet
        visible={Boolean(deleteFolder)}
        title="Delete folder?"
        message={deleteFolderMessage}
        confirmLabel="Delete folder"
        onClose={() => setDeleteFolderId(null)}
        onConfirm={confirmDeleteFolder}
      />
    </Screen>
  );
}

function FolderCard({
  folder,
  onPress,
}: {
  folder: WorkspaceFolderSummary;
  onPress: () => void;
}) {
  const { colors, glass, isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open folder ${folder.name}, ${pluralizeItems(folder.documentCount)}`}
      style={({ pressed }) => [
        styles.folderCard,
        {
          borderColor: glass.border,
          backgroundColor: glass.fill,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.folderIcon,
          {
            backgroundColor: withAlpha(colors.primary, isDark ? 0.2 : 0.1),
            borderColor: withAlpha(colors.primary, 0.22),
          },
        ]}
      >
        <Folder size={18} color={colors.primary} strokeWidth={2.1} />
      </View>
      <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>
        {folder.name}
      </Text>
      <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
        {pluralizeItems(folder.documentCount)}
      </Text>
    </Pressable>
  );
}

function DocumentCard({
  document,
  folderName,
  onOpen,
  onToggleFavorite,
}: {
  document: WorkspaceDocument;
  folderName: string;
  onOpen: () => void;
  onToggleFavorite: () => void;
}) {
  const { colors, glass, isDark } = useTheme();
  const CategoryIcon = CATEGORY_ICONS[document.category];
  const starColor = document.favorite ? colors.chartWarmGold : colors.mutedText;
  const metadataOnly = document.contentState === 'metadata-only';

  return (
    <View
      style={[
        styles.docCard,
        {
          borderColor: glass.border,
          backgroundColor: glass.fill,
        },
      ]}
    >
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Open ${document.title}, ${document.category}, ${folderName}`}
        style={({ pressed }) => [styles.docMain, pressed && { opacity: 0.78 }]}
      >
        <View
          style={[
            styles.docBadge,
            {
              borderColor: withAlpha(colors.primary, 0.36),
              backgroundColor: withAlpha(colors.primary, isDark ? 0.16 : 0.08),
            },
          ]}
        >
          <CategoryIcon size={13} color={colors.primary} strokeWidth={2.1} />
          <Text style={[styles.docBadgeText, { color: colors.primary }]}>
            {document.category}
          </Text>
        </View>
        <View style={styles.docCopy}>
          <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={3}>
            {document.title}
          </Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
            {folderName} Â· {document.sizeLabel} Â· {formatRelativeTime(document.updatedAt)}
          </Text>
          {metadataOnly ? (
            <Text style={[type.labelSmall, { color: colors.mutedText }]} numberOfLines={2}>
              Metadata only Â· file not stored
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={onToggleFavorite}
        accessibilityRole="button"
        accessibilityLabel={
          document.favorite
            ? `Remove ${document.title} from favorites`
            : `Add ${document.title} to favorites`
        }
        accessibilityState={{ selected: document.favorite }}
        hitSlop={10}
        style={({ pressed }) => [styles.starButton, pressed && { opacity: 0.6 }]}
      >
        <Star
          size={19}
          color={starColor}
          fill={document.favorite ? starColor : 'transparent'}
          strokeWidth={2}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bannerText: {
    flex: 1,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 34,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  folderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  folderCard: {
    width: '48.2%',
    borderWidth: 1,
    borderRadius: radii.large,
    padding: spacing.md,
    gap: 4,
    minHeight: 104,
  },
  folderIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  filterBlock: {
    gap: spacing.xs,
  },
  chipRow: {
    gap: spacing.xs,
    paddingVertical: 2,
    paddingRight: spacing.xs,
  },
  clearFilters: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    minHeight: 44,
  },
  dismissHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -10,
    marginRight: -10,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.large,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    minHeight: 72,
  },
  docMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    minWidth: 0,
  },
  docBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    minWidth: 58,
    justifyContent: 'center',
  },
  docBadgeText: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.6,
  },
  docCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  starButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emptyContent: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.medium,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  explorerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
    flexWrap: 'wrap',
  },
  explorerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  smallAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  localNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: spacing.sm,
    marginBottom: layout.contentBottomInset > 0 ? 0 : 0,
  },
  localNoteText: {
    flex: 1,
  },
});
