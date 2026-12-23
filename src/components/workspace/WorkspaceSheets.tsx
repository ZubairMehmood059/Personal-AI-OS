import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AlertCircle from 'lucide-react-native/dist/esm/icons/alert-circle.mjs';
import CheckCircle2 from 'lucide-react-native/dist/esm/icons/check-circle-2.mjs';
import Download from 'lucide-react-native/dist/esm/icons/download.mjs';
import FileText from 'lucide-react-native/dist/esm/icons/file-text.mjs';
import Folder from 'lucide-react-native/dist/esm/icons/folder.mjs';
import Pencil from 'lucide-react-native/dist/esm/icons/pencil.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';
import ShieldCheck from 'lucide-react-native/dist/esm/icons/shield-check.mjs';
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
  GlassPrimaryButton,
  GlassTextField,
  LiquidGlassCard,
} from '@/components/glass';
import type {
  DocumentCategory,
  WorkspaceDocument,
  WorkspaceFolder,
} from '@/data/mock-data';
import {
  DOCUMENT_CATEGORIES,
  findDuplicateWorkspaceDocument,
  formatFileSize,
  formatRelativeTime,
  getWorkspaceDocumentPreview,
  stripFileExtension,
  validatePickedWorkspaceFile,
} from '@/lib/workspace';
import type {
  WorkspaceDocumentInput,
  WorkspaceDocumentPatch,
} from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { uploadWorkspaceDocument } from '@/api/workspace';
import { isBackendSyncEnabled } from '@/repositories/sync-engine';
import { getErrorMessage } from '@/api/errors';
import type { DocumentDto } from '@/api/contracts';
import { asString, asNumber, parseDateMs, parseJsonArray } from '@/repositories/helpers';

/* ------------------------------------------------------------------------- */
/* Shared sheet shell                                                         */
/* ------------------------------------------------------------------------- */

interface SheetShellProps {
  visible: boolean;
  onClose: () => void;
  eyebrow: string;
  title: string;
  icon: React.ReactNode;
  closeLabel: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

function SheetShell({
  visible,
  onClose,
  eyebrow,
  title,
  icon,
  closeLabel,
  children,
  footer,
}: SheetShellProps) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const scrollMaxHeight = Math.max(220, Math.min(height * 0.54, 500));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
        />
        <View
          style={[
            styles.sheetWrap,
            { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.xs },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.panelLimit}>
            <LiquidGlassCard radius={radii.extraLarge} padding={spacing.lg} elevated>
              <View style={styles.sheetHeader}>
                <View
                  style={[
                    styles.headerIcon,
                    { backgroundColor: colors.primaryContainer, borderColor: glass.border },
                  ]}
                >
                  {icon}
                </View>
                <View style={styles.sheetHeaderCopy}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]} numberOfLines={2}>
                    {title}
                  </Text>
                </View>
                <GlassIconButton
                  accessibilityLabel={closeLabel}
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <ScrollView
                style={[styles.sheetScroll, { maxHeight: scrollMaxHeight }]}
                contentContainerStyle={styles.sheetScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>

              {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
            </LiquidGlassCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function InlineMessage({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'info' | 'success';
  children: React.ReactNode;
}) {
  const { colors, isDark } = useTheme();
  const color = tone === 'error' ? colors.error : tone === 'success' ? colors.success : colors.primary;
  return (
    <View
      style={[
        styles.messageRow,
        {
          borderColor: withAlpha(color, 0.35),
          backgroundColor: withAlpha(color, isDark ? 0.16 : 0.08),
        },
      ]}
      accessibilityLiveRegion="polite"
    >
      {tone === 'success' ? (
        <CheckCircle2 size={15} color={color} strokeWidth={2.1} />
      ) : (
        <AlertCircle size={15} color={color} strokeWidth={2.1} />
      )}
      <Text
        style={[
          type.bodySmall,
          styles.messageText,
          { color: tone === 'error' ? colors.error : colors.onSurface },
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>{children}</Text>;
}

function mapUploadedDocument(dto: DocumentDto): WorkspaceDocument {
  const sizeBytes = dto.sizeBytes == null ? undefined : asNumber(dto.sizeBytes);
  const contentState =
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
    category: (['PDF', 'NOTES', 'SLIDES', 'SHEETS'].includes(asString(dto.category))
      ? asString(dto.category)
      : 'PDF') as DocumentCategory,
    folderId: dto.folderId ?? '',
    fileName: dto.fileName ?? undefined,
    mimeType: dto.mimeType ?? undefined,
    sizeBytes,
    sizeLabel: asString(dto.sizeLabel) || (sizeBytes != null ? formatFileSize(sizeBytes) : 'Size unknown'),
    updatedAt: parseDateMs(dto.updatedAt, Date.now()) ?? Date.now(),
    favorite: Boolean(dto.favorite),
    contentState,
    summary: asString(dto.summary),
    takeaways,
    checksumSha256: dto.checksumSha256 ?? undefined,
  };
}

/* ------------------------------------------------------------------------- */
/* Upload document sheet                                                      */
/* ------------------------------------------------------------------------- */

export interface UploadDocumentSheetProps {
  visible: boolean;
  folders: WorkspaceFolder[];
  documents: WorkspaceDocument[];
  initialFolderId: string | null;
  onClose: () => void;
  onCreateFolder: (name: string) => string | null;
  onAddDocument: (input: WorkspaceDocumentInput) => string | null;
  onInsertServerDocument: (document: WorkspaceDocument) => void;
  onUploaded: (title: string) => void;
}

interface PickedFileState {
  fileName: string;
  category: DocumentCategory;
  sizeBytes: number;
  mimeType?: string;
  uri: string;
  webFile?: Blob | null;
}

export function UploadDocumentSheet({
  visible,
  folders,
  documents,
  initialFolderId,
  onClose,
  onCreateFolder,
  onAddDocument,
  onInsertServerDocument,
  onUploaded,
}: UploadDocumentSheetProps) {
  const { colors, glass } = useTheme();
  const backendMode = isBackendSyncEnabled();
  const [pickedFile, setPickedFile] = useState<PickedFileState | null>(null);
  const [title, setTitle] = useState('');
  const [folderId, setFolderId] = useState('');
  const [pickerBusy, setPickerBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) return;
    const fallbackFolder =
      folders.find((folder) => folder.id === initialFolderId)?.id ?? folders[0]?.id ?? '';
    setPickedFile(null);
    setTitle('');
    setFolderId(fallbackFolder);
    setPickerBusy(false);
    setUploadBusy(false);
    setUploadProgress(null);
    setError(null);
    setStatus(null);
    setNewFolderOpen(false);
    setNewFolderName('');
    setFolderError(null);
    // Reset only when the sheet opens; store updates while open must not wipe fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handlePickFile = async () => {
    if (pickerBusy || uploadBusy) return;
    setError(null);
    setStatus(null);
    setPickerBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: Platform.OS !== 'web',
        multiple: false,
        base64: false,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) {
        setStatus('Selection cancelled. Nothing was uploaded.');
        return;
      }
      const asset = result.assets[0] as DocumentPicker.DocumentPickerAsset & { file?: File };
      if (!asset) {
        setStatus('Selection cancelled. Nothing was uploaded.');
        return;
      }
      const validation = validatePickedWorkspaceFile(asset);
      if (!validation.ok) {
        setPickedFile(null);
        setError(validation.message);
        return;
      }
      const candidateTitle = stripFileExtension(validation.fileName);
      const duplicate = findDuplicateWorkspaceDocument(documents, {
        title: candidateTitle,
        fileName: validation.fileName,
        sizeBytes: validation.sizeBytes,
        contentState: backendMode ? 'stored' : 'metadata-only',
      });
      if (duplicate) {
        setPickedFile(null);
        setError(
          `"${duplicate.title}" with the same file name and size already exists in Workspace. Pick a different file or keep the existing one.`,
        );
        return;
      }
      setPickedFile({
        fileName: validation.fileName,
        category: validation.category,
        sizeBytes: validation.sizeBytes,
        mimeType: validation.mimeType,
        uri: asset.uri,
        webFile: Platform.OS === 'web' ? (asset.file ?? null) : null,
      });
      setTitle(candidateTitle || validation.fileName);
      setFolderId((current) => {
        if (folders.some((folder) => folder.id === current)) return current;
        if (folders.some((folder) => folder.id === initialFolderId)) return initialFolderId ?? '';
        return folders[0]?.id ?? '';
      });
    } catch {
      setPickedFile(null);
      setError('The document picker could not open the selected file on this device. Nothing was uploaded.');
    } finally {
      setPickerBusy(false);
    }
  };

  const handleCreateFolder = () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setFolderError('Folder name is required.');
      return;
    }
    if (folders.some((folder) => folder.name.toLowerCase() === trimmed.toLowerCase())) {
      setFolderError('A folder with that name already exists.');
      return;
    }
    const id = onCreateFolder(trimmed);
    if (!id) {
      setFolderError('Workspace could not create that folder.');
      return;
    }
    setFolderId(id);
    setNewFolderName('');
    setNewFolderOpen(false);
    setFolderError(null);
  };

  const handleSave = async () => {
    setError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Document title is required.');
      return;
    }
    if (!pickedFile) {
      setError('Choose a file first.');
      return;
    }
    const targetFolder = folders.find((folder) => folder.id === folderId) ?? folders[0];
    if (!targetFolder) {
      setError('Create a folder before adding a document.');
      return;
    }
    const duplicate = findDuplicateWorkspaceDocument(documents, {
      title: cleanTitle,
      fileName: pickedFile.fileName,
      sizeBytes: pickedFile.sizeBytes,
      contentState: backendMode ? 'stored' : 'metadata-only',
    });
    if (duplicate) {
      setError(`"${duplicate.title}" with the same file name and size already exists in Workspace.`);
      return;
    }

    if (!backendMode) {
      // Explicit local-preview fallback: no fake backend storage.
      const id = onAddDocument({
        title: cleanTitle,
        category: pickedFile.category,
        folderId: targetFolder.id,
        fileName: pickedFile.fileName,
        mimeType: pickedFile.mimeType,
        sizeBytes: pickedFile.sizeBytes,
        sizeLabel: formatFileSize(pickedFile.sizeBytes),
        contentState: 'metadata-only',
        summary: '',
        takeaways: [],
        favorite: false,
      });
      if (!id) {
        setError('Workspace could not save this local metadata. It may already exist.');
        return;
      }
      onUploaded(cleanTitle);
      onClose();
      return;
    }

    if (Platform.OS === 'web' && !pickedFile.webFile) {
      setError('The selected file could not be read for upload. Please choose it again.');
      return;
    }

    setUploadBusy(true);
    setUploadProgress(0);
    setStatus('Uploading file to your Workspace...');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const dto = await uploadWorkspaceDocument({
        file: {
          uri: pickedFile.uri,
          name: pickedFile.fileName,
          type: pickedFile.mimeType,
          webFile: pickedFile.webFile ?? null,
        },
        title: cleanTitle,
        category: pickedFile.category,
        folderId: targetFolder.id,
        signal: controller.signal,
        onProgress: (progress) => {
          if (typeof progress.fraction === 'number') {
            setUploadProgress(progress.fraction);
          } else if (progress.total && progress.total > 0) {
            setUploadProgress(Math.min(1, progress.loaded / progress.total));
          }
        },
      });
      const mapped = mapUploadedDocument(dto);
      // Server is authoritative for storage metadata and duplicate naming.
      mapped.folderId = mapped.folderId || targetFolder.id;
      onInsertServerDocument(mapped);
      onUploaded(mapped.title);
      onClose();
    } catch (e) {
      const msg = getErrorMessage(e, 'The file could not be uploaded. Nothing was saved.');
      setError(msg);
      setStatus(null);
    } finally {
      abortRef.current = null;
      setUploadBusy(false);
      setUploadProgress(null);
    }
  };

  const handleClose = () => {
    if (uploadBusy) {
      abortRef.current?.abort();
      return;
    }
    onClose();
  };

  const progressPct = uploadProgress == null ? null : Math.round(uploadProgress * 100);

  return (
    <SheetShell
      visible={visible}
      onClose={handleClose}
      eyebrow="M6 ? DIGITAL WORKSPACE"
      title={backendMode ? 'Upload document' : 'Add local document metadata'}
      closeLabel="Close upload document sheet"
      icon={<Upload size={18} color={colors.primary} strokeWidth={2.1} />}
      footer={
        <View style={styles.footerRow}>
          <GlassOutlinedButton
            label={uploadBusy ? 'Cancel upload' : 'Cancel'}
            onPress={handleClose}
            fullWidth
            style={styles.footerButton}
          />
          <GlassPrimaryButton
            label={uploadBusy ? `Uploading${progressPct == null ? '?' : ` ${progressPct}%`}` : backendMode ? 'Upload file' : 'Save metadata'}
            onPress={handleSave}
            disabled={!pickedFile || pickerBusy || uploadBusy}
            fullWidth
            style={styles.footerButton}
          />
        </View>
      }
    >
      <View
        style={[
          styles.scopeCard,
          {
            borderColor: withAlpha(backendMode ? colors.success : colors.primary, 0.3),
            backgroundColor: withAlpha(backendMode ? colors.success : colors.primary, 0.08),
          },
        ]}
      >
        <ShieldCheck size={16} color={backendMode ? colors.success : colors.primary} strokeWidth={2.1} />
        <Text style={[type.bodySmall, styles.scopeText, { color: colors.onSurface }]}>
          {backendMode
            ? 'The selected file is uploaded to your private Workspace storage only after you confirm. Upload progress is real, and the document appears only after the server confirms it was stored.'
            : 'Local preview mode: this session is not connected to backend file storage, so only metadata can be saved on this device. The file is not uploaded.'}
        </Text>
      </View>

      <SectionLabel>FILE</SectionLabel>
      {pickedFile ? (
        <View
          style={[styles.pickedCard, { borderColor: glass.border, backgroundColor: glass.fill }]}
        >
          <View
            style={[
              styles.pickedIcon,
              { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
            ]}
          >
            <FileText size={18} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.pickedCopy}>
            <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={1}>
              {pickedFile.fileName}
            </Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={1}>
              {formatFileSize(pickedFile.sizeBytes)} ? {pickedFile.mimeType ?? pickedFile.category}
            </Text>
          </View>
          <GlassPillBadge label={backendMode ? 'READY' : 'LOCAL'} tone="accent" />
        </View>
      ) : null}

      <GlassOutlinedButton
        label={pickerBusy ? 'Opening picker?' : pickedFile ? 'Choose a different file' : 'Choose file'}
        onPress={handlePickFile}
        disabled={pickerBusy || uploadBusy}
        fullWidth
        icon={
          pickerBusy ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Upload size={17} color={colors.onSurface} strokeWidth={2} />
          )
        }
      />

      {uploadBusy ? (
        <View style={[styles.progressCard, { borderColor: glass.border, backgroundColor: glass.fill }]}>
          <View style={styles.progressRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]}>
              {progressPct == null ? 'Uploading file?' : `Uploading file? ${progressPct}%`}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: withAlpha(colors.primary, 0.14) }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.primary,
                  width: `${Math.max(6, progressPct ?? 8)}%`,
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      {status ? <InlineMessage tone="info">{status}</InlineMessage> : null}
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}

      <GlassTextField
        label="Document title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. SE-302 Component Stack"
        maxLength={80}
      />

      {pickedFile ? (
        <>
          <SectionLabel>CATEGORY</SectionLabel>
          <View style={styles.chipWrap}>
            {DOCUMENT_CATEGORIES.map((category) => (
              <GlassChip
                key={category}
                label={category}
                compact
                selected={pickedFile.category === category}
                onPress={() => setPickedFile((current) => (current ? { ...current, category } : current))}
              />
            ))}
          </View>
        </>
      ) : (
        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
          The category (PDF, Notes, Slides or Sheets) is detected from the file type after you choose a file.
        </Text>
      )}

      <SectionLabel>FOLDER</SectionLabel>
      <View style={styles.chipWrap}>
        {folders.map((folder) => (
          <GlassChip
            key={folder.id}
            label={folder.name}
            compact
            selected={folderId === folder.id}
            onPress={() => setFolderId(folder.id)}
            icon={<Folder size={13} color={folderId === folder.id ? colors.primary : colors.mutedText} strokeWidth={2} />}
          />
        ))}
        <GlassChip
          label="New folder"
          compact
          selected={newFolderOpen}
          onPress={() => {
            setNewFolderOpen((open) => !open);
            setFolderError(null);
          }}
          icon={<Plus size={13} color={newFolderOpen ? colors.primary : colors.mutedText} strokeWidth={2} />}
        />
      </View>
      {newFolderOpen ? (
        <View style={styles.newFolderBlock}>
          <GlassTextField
            label="New folder name"
            value={newFolderName}
            onChangeText={(value) => {
              setNewFolderName(value);
              if (folderError) setFolderError(null);
            }}
            placeholder="e.g. Fall Semester"
            maxLength={40}
          />
          {folderError ? <InlineMessage tone="error">{folderError}</InlineMessage> : null}
          <GlassOutlinedButton
            label="Create folder"
            onPress={handleCreateFolder}
            fullWidth
            icon={<Plus size={16} color={colors.onSurface} strokeWidth={2} />}
          />
        </View>
      ) : folderError ? (
        <InlineMessage tone="error">{folderError}</InlineMessage>
      ) : null}
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Document preview sheet                                                     */
/* ------------------------------------------------------------------------- */

export interface DocumentPreviewSheetProps {
  visible: boolean;
  document: WorkspaceDocument | null;
  folderName: string;
  onClose: () => void;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAnalyze: () => void;
  onOpenFile: () => void;
  openBusy?: boolean;
  openError?: string | null;
}

export function DocumentPreviewSheet({
  visible,
  document,
  folderName,
  onClose,
  onToggleFavorite,
  onEdit,
  onDelete,
  onAnalyze,
  onOpenFile,
  openBusy = false,
  openError = null,
}: DocumentPreviewSheetProps) {
  const { colors, glass } = useTheme();
  if (!document) return null;
  const preview = getWorkspaceDocumentPreview(document);
  const starColor = document.favorite ? colors.chartWarmGold : colors.mutedText;
  const isStored = document.contentState === 'stored';
  const metaRows: { label: string; value: string }[] = [
    { label: 'Folder', value: folderName },
    { label: 'File', value: document.fileName ?? document.title },
    { label: 'Size', value: document.sizeLabel },
    { label: 'Updated', value: formatRelativeTime(document.updatedAt) },
    {
      label: 'Last opened',
      value: document.lastAccessedAt
        ? formatRelativeTime(document.lastAccessedAt)
        : 'Not opened yet',
    },
  ];

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      eyebrow="M6 ? DOCUMENT PREVIEW"
      title={document.title}
      closeLabel="Close document preview"
      icon={<FileText size={18} color={colors.primary} strokeWidth={2.1} />}
      footer={
        <View style={styles.previewActions}>
          {isStored ? (
            <GlassOutlinedButton
              label={openBusy ? 'Opening file?' : 'Open / Download file'}
              onPress={onOpenFile}
              disabled={openBusy}
              fullWidth
              icon={openBusy ? <ActivityIndicator size="small" color={colors.primary} /> : <Download size={16} color={colors.onSurface} strokeWidth={2.1} />}
            />
          ) : null}
          {openError ? <InlineMessage tone="error">{openError}</InlineMessage> : null}
          <GlassPrimaryButton
            label="Analyze in AI Assistant"
            onPress={onAnalyze}
            fullWidth
            icon={<Sparkles size={16} color={colors.onPrimary} strokeWidth={2.1} />}
          />
          <Text style={[type.labelSmall, styles.actionHint, { color: colors.mutedText }]}>
            Opens the Assistant with a prefilled prompt and this document attached. Nothing is sent automatically.
          </Text>
          <View style={styles.footerRow}>
            <GlassOutlinedButton
              label="Edit metadata"
              onPress={onEdit}
              fullWidth
              style={styles.footerButton}
              icon={<Pencil size={15} color={colors.onSurface} strokeWidth={2} />}
            />
            <GlassOutlinedButton
              label="Delete"
              onPress={onDelete}
              fullWidth
              style={styles.footerButton}
              icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />}
            />
          </View>
        </View>
      }
    >
      <View style={styles.previewTopRow}>
        <GlassPillBadge label={document.category} tone="accent" />
        <GlassPillBadge
          label={isStored ? 'STORED FILE' : preview.isMetadataOnly ? 'METADATA ONLY' : 'LOCAL PREVIEW'}
          tone={isStored ? 'success' : preview.isMetadataOnly ? 'warning' : 'accent'}
        />
        <Pressable
          onPress={onToggleFavorite}
          accessibilityRole="button"
          accessibilityLabel={
            document.favorite
              ? `Remove ${document.title} from favorites`
              : `Add ${document.title} to favorites`
          }
          accessibilityState={{ selected: document.favorite }}
          hitSlop={8}
          style={({ pressed }) => [
            styles.favoriteToggle,
            {
              borderColor: document.favorite ? withAlpha(colors.chartWarmGold, 0.45) : glass.border,
              backgroundColor: document.favorite ? withAlpha(colors.chartWarmGold, 0.14) : glass.fill,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Star size={16} color={starColor} fill={document.favorite ? starColor : 'transparent'} strokeWidth={2} />
          <Text style={[type.labelSmall, { color: document.favorite ? colors.chartWarmGold : colors.mutedText }]}>
            {document.favorite ? 'Favorited' : 'Favorite'}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.metaBox, { borderColor: glass.border, backgroundColor: glass.fill }]}>
        {metaRows.map((row, index) => (
          <View
            key={row.label}
            style={[
              styles.metaRow,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.borderSubtle,
              },
            ]}
          >
            <Text style={[type.labelSmall, { color: colors.mutedText }]}>{row.label}</Text>
            <Text style={[type.bodySmall, styles.metaValue, { color: colors.onSurface }]} numberOfLines={2}>
              {row.value}
            </Text>
          </View>
        ))}
      </View>

      <View style={[styles.block, { borderColor: glass.border, backgroundColor: glass.fill }]}>
        <View style={styles.blockHead}>
          <Text style={[type.titleSmall, { color: colors.onSurface }]}>AI Summary</Text>
          <GlassPillBadge
            label={isStored ? 'FILE STORED' : preview.isMetadataOnly ? 'NO FILE CONTENTS' : 'SAMPLE PREVIEW'}
            tone={isStored ? 'success' : preview.isMetadataOnly ? 'warning' : 'accent'}
          />
        </View>
        <Text style={[type.bodyMedium, { color: colors.onSurface }]}>{preview.summary}</Text>
      </View>

      <View style={[styles.block, { borderColor: glass.border, backgroundColor: glass.fill }]}>
        <Text style={[type.titleSmall, { color: colors.onSurface }]}>Key takeaways</Text>
        <View style={styles.takeawayList}>
          {preview.takeaways.map((takeaway, index) => (
            <View key={`${index}-${takeaway}`} style={styles.takeawayRow}>
              <CheckCircle2 size={15} color={preview.isMetadataOnly ? colors.mutedText : colors.primary} strokeWidth={2} />
              <Text style={[type.bodySmall, styles.takeawayText, { color: colors.onSurface }]}>{takeaway}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.scopeRow}>
        <ShieldCheck size={14} color={colors.success} strokeWidth={2.1} />
        <Text style={[type.labelSmall, styles.scopeText, { color: colors.mutedText }]}>
          {isStored
            ? 'This file is stored privately in your Workspace backend. Download uses your authenticated session; the file is not publicly exposed.'
            : preview.isMetadataOnly
              ? 'Only saved metadata is shown. No file bytes were stored for this legacy/local metadata row.'
              : 'Bundled sample preview text. Live AI extraction is not connected yet.'}
        </Text>
      </View>
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Edit document metadata sheet                                               */
/* ------------------------------------------------------------------------- */

export interface EditDocumentSheetProps {
  visible: boolean;
  document: WorkspaceDocument | null;
  folders: WorkspaceFolder[];
  onClose: () => void;
  onSave: (patch: WorkspaceDocumentPatch) => void;
}

export function EditDocumentSheet({
  visible,
  document,
  folders,
  onClose,
  onSave,
}: EditDocumentSheetProps) {
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('PDF');
  const [folderId, setFolderId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !document) return;
    setTitle(document.title);
    setCategory(document.category);
    setFolderId(document.folderId);
    setError(null);
    // Only seed the form when the sheet opens for a document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, document?.id]);

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Document title is required.');
      return;
    }
    if (!folders.some((folder) => folder.id === folderId)) {
      setError('Choose a folder for this document.');
      return;
    }
    onSave({ title: cleanTitle, category, folderId });
    onClose();
  };

  return (
    <SheetShell
      visible={visible && Boolean(document)}
      onClose={onClose}
      eyebrow="M6 ? EDIT METADATA"
      title="Edit document details"
      closeLabel="Close edit document sheet"
      icon={<Pencil size={18} color={colors.primary} strokeWidth={2.1} />}
      footer={
        <View style={styles.footerRow}>
          <GlassOutlinedButton label="Cancel" onPress={onClose} fullWidth style={styles.footerButton} />
          <GlassPrimaryButton label="Save changes" onPress={handleSave} fullWidth style={styles.footerButton} />
        </View>
      }
    >
      <GlassTextField
        label="Document title"
        value={title}
        onChangeText={(value) => {
          setTitle(value);
          if (error) setError(null);
        }}
        placeholder="Document title"
        maxLength={80}
      />
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}

      <SectionLabel>CATEGORY</SectionLabel>
      <View style={styles.chipWrap}>
        {DOCUMENT_CATEGORIES.map((option) => (
          <GlassChip key={option} label={option} compact selected={category === option} onPress={() => setCategory(option)} />
        ))}
      </View>

      <SectionLabel>FOLDER</SectionLabel>
      <View style={styles.chipWrap}>
        {folders.map((folder) => (
          <GlassChip
            key={folder.id}
            label={folder.name}
            compact
            selected={folderId === folder.id}
            onPress={() => setFolderId(folder.id)}
            icon={<Folder size={13} color={folderId === folder.id ? colors.primary : colors.mutedText} strokeWidth={2} />}
          />
        ))}
      </View>
      <Text style={[type.bodySmall, { color: colors.mutedText }]}>Editing changes saved metadata only. Stored file bytes are not modified.</Text>
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* New folder sheet                                                           */
/* ------------------------------------------------------------------------- */

export interface NewFolderSheetProps {
  visible: boolean;
  folders: WorkspaceFolder[];
  onClose: () => void;
  onCreateFolder: (name: string) => string | null;
  onCreated: (folderId: string, name: string) => void;
}

export function NewFolderSheet({ visible, folders, onClose, onCreateFolder, onCreated }: NewFolderSheetProps) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setError(null);
  }, [visible]);

  const handleCreate = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Folder name is required.');
      return;
    }
    if (folders.some((folder) => folder.name.toLowerCase() === trimmed.toLowerCase())) {
      setError('A folder with that name already exists.');
      return;
    }
    const id = onCreateFolder(trimmed);
    if (!id) {
      setError('Workspace could not create that folder.');
      return;
    }
    onCreated(id, trimmed);
    onClose();
  };

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      eyebrow="M6 ? FOLDERS"
      title="New folder"
      closeLabel="Close new folder sheet"
      icon={<Folder size={18} color={colors.primary} strokeWidth={2.1} />}
      footer={
        <View style={styles.footerRow}>
          <GlassOutlinedButton label="Cancel" onPress={onClose} fullWidth style={styles.footerButton} />
          <GlassPrimaryButton label="Create folder" onPress={handleCreate} fullWidth style={styles.footerButton} />
        </View>
      }
    >
      <GlassTextField
        label="Folder name"
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (error) setError(null);
        }}
        placeholder="e.g. Fall Semester"
        maxLength={40}
      />
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
      <Text style={[type.bodySmall, { color: colors.mutedText }]}>Folders group document metadata. Folder and document links stay intact when you rename or move documents.</Text>
    </SheetShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Confirm delete sheet                                                       */
/* ------------------------------------------------------------------------- */

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmSheet({ visible, title, message, confirmLabel, onClose, onConfirm }: ConfirmSheetProps) {
  const { colors } = useTheme();
  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      eyebrow="M6 ? CONFIRM"
      title={title}
      closeLabel="Close confirmation"
      icon={<Trash2 size={18} color={colors.error} strokeWidth={2.1} />}
      footer={
        <View style={styles.footerRow}>
          <GlassOutlinedButton label="Cancel" onPress={onClose} fullWidth style={styles.footerButton} />
          <Pressable
            onPress={onConfirm}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            style={({ pressed }) => [styles.dangerButton, { backgroundColor: colors.error, opacity: pressed ? 0.85 : 1 }]}
          >
            <Trash2 size={16} color="#FFFFFF" strokeWidth={2.1} />
            <Text style={[type.labelLarge, { color: '#FFFFFF' }]}>{confirmLabel}</Text>
          </Pressable>
        </View>
      }
    >
      <Text style={[type.bodyMedium, { color: colors.onSurface }]}>{message}</Text>
    </SheetShell>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, backgroundColor: 'rgba(4, 10, 18, 0.55)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: spacing.md },
  panelLimit: { width: '100%', maxWidth: 430 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sheetHeaderCopy: { flex: 1, gap: 2, minWidth: 0 },
  headerIcon: { width: 42, height: 42, borderRadius: radii.small, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontFamily: fontFamily.semibold, fontSize: fontSizes.xs, lineHeight: lineHeights.xs, letterSpacing: 1.3 },
  sheetScroll: { marginTop: spacing.sm },
  sheetScrollContent: { gap: spacing.sm, paddingBottom: spacing.xs },
  sheetFooter: { marginTop: spacing.sm },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  footerButton: { flex: 1 },
  sectionLabel: { fontFamily: fontFamily.semibold, fontSize: fontSizes.xs, lineHeight: lineHeights.xs, letterSpacing: 1.1, marginTop: spacing.xxs },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, borderWidth: 1, borderRadius: radii.medium, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  messageText: { flex: 1 },
  scopeCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, borderWidth: 1, borderRadius: radii.medium, padding: spacing.sm },
  scopeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  scopeText: { flex: 1 },
  pickedCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.medium, padding: spacing.sm },
  pickedIcon: { width: 36, height: 36, borderRadius: radii.small, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pickedCopy: { flex: 1, gap: 2, minWidth: 0 },
  newFolderBlock: { gap: spacing.xs },
  progressCard: { borderWidth: 1, borderRadius: radii.medium, padding: spacing.sm, gap: spacing.xs },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  progressTrack: { height: 8, borderRadius: radii.pill, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.pill },
  previewTopRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  favoriteToggle: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 5, marginLeft: 'auto' },
  metaBox: { borderWidth: 1, borderRadius: radii.medium, paddingHorizontal: spacing.md },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.xs },
  metaValue: { flex: 1, textAlign: 'right' },
  block: { borderWidth: 1, borderRadius: radii.medium, padding: spacing.md, gap: spacing.xs },
  blockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  takeawayList: { gap: spacing.xs, marginTop: 2 },
  takeawayRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  takeawayText: { flex: 1 },
  previewActions: { gap: spacing.xs },
  actionHint: { textAlign: 'center' },
  dangerButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radii.medium, minHeight: 46, paddingHorizontal: spacing.md },
});
