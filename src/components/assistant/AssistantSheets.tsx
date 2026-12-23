import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AudioLines from 'lucide-react-native/dist/esm/icons/audio-lines.mjs';
import Check from 'lucide-react-native/dist/esm/icons/check.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';
import FileText from 'lucide-react-native/dist/esm/icons/file-text.mjs';
import Paperclip from 'lucide-react-native/dist/esm/icons/paperclip.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';
import ShieldCheck from 'lucide-react-native/dist/esm/icons/shield-check.mjs';
import SlidersHorizontal from 'lucide-react-native/dist/esm/icons/sliders-horizontal.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  LiquidGlassCard,
  SkeletonGlassBlock,
} from '@/components/glass';
import { AiOrb3D } from '@/components/orb/AiOrb3D';
import {
  type AssistantThread,
  type WorkspaceDocument,
} from '@/data/mock-data';
import {
  formatRelativeTime,
  getWorkspaceFolderName,
} from '@/lib/workspace';
import {
  ASSISTANT_TONES,
  type AssistantToneId,
} from '@/state/onboarding-store';
import { useWorkspaceStore } from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

/* ------------------------------------------------------------------------- */
/* Thread drawer                                                              */
/* ------------------------------------------------------------------------- */

export interface ThreadDrawerProps {
  visible: boolean;
  threads: AssistantThread[];
  activeThreadId: string;
  onClose: () => void;
  onSelectThread: (threadId: string) => void;
  onNewThread: () => void;
  onDeleteThread: (threadId: string) => void;
}

function getThreadPreview(thread: AssistantThread): string {
  const last = thread.messages[thread.messages.length - 1];
  if (!last) return 'No messages yet â€” start a new prompt.';
  return last.text.replace(/\s+/g, ' ').trim();
}

export function ThreadDrawer({
  visible,
  threads,
  activeThreadId,
  onClose,
  onSelectThread,
  onNewThread,
  onDeleteThread,
}: ThreadDrawerProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();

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
          accessibilityLabel="Dismiss threads"
        />
        <View
          style={[
            styles.drawerPanel,
            {
              backgroundColor: colors.surface,
              borderRightColor: glass.border,
              shadowColor: glass.shadow,
              paddingTop: insets.top + spacing.md,
              paddingBottom: insets.bottom + spacing.md,
            },
          ]}
        >
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>M1 Â· ASSISTANT</Text>
              <Text style={[type.headlineSmall, { color: colors.onSurface }]}>Conversations</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                {threads.length} thread{threads.length === 1 ? '' : 's'} Â· stored locally
              </Text>
            </View>
            <GlassIconButton
              accessibilityLabel="Close threads"
              onPress={onClose}
              size={38}
              icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
            />
          </View>

          <View style={styles.drawerAction}>
            <GlassPrimaryButton
              label="Start new thread"
              onPress={onNewThread}
              icon={<Plus size={17} color={colors.onPrimary} strokeWidth={2.2} />}
              fullWidth
            />
          </View>

          <ScrollView
            style={styles.threadList}
            contentContainerStyle={styles.threadListContent}
            showsVerticalScrollIndicator={false}
          >
            {threads.map((thread) => {
              const active = thread.id === activeThreadId;
              const messageCount = thread.messages.length;
              return (
                <View
                  key={thread.id}
                  style={[
                    styles.threadRow,
                    {
                      borderColor: active
                        ? withAlpha(colors.primary, 0.45)
                        : glass.border,
                      backgroundColor: active
                        ? withAlpha(colors.primary, isDark ? 0.16 : 0.08)
                        : glass.fill,
                    },
                  ]}
                >
                  <Pressable
                    style={styles.threadMain}
                    onPress={() => onSelectThread(thread.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open thread ${thread.title}`}
                    accessibilityState={{ selected: active }}
                  >
                    <View style={styles.threadTitleRow}>
                      <Text
                        style={[type.titleSmall, styles.threadTitle, { color: colors.onSurface }]}
                        numberOfLines={1}
                      >
                        {thread.title}
                      </Text>
                      {active ? (
                        <View style={[styles.activeDot, { backgroundColor: colors.primary }]} />
                      ) : null}
                    </View>
                    <Text style={[type.labelSmall, { color: colors.primary }]}>
                      {thread.updatedLabel} Â· {messageCount} message{messageCount === 1 ? '' : 's'}
                    </Text>
                    <Text
                      style={[type.bodySmall, { color: colors.mutedText }]}
                      numberOfLines={2}
                    >
                      {getThreadPreview(thread)}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteThread(thread.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete thread ${thread.title}`}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      { borderColor: glass.border, backgroundColor: glass.fill },
                      pressed && { opacity: 0.65 },
                    ]}
                  >
                    <Trash2 size={15} color={colors.mutedText} strokeWidth={2} />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.drawerFooter}>
            <GlassPillBadge label="LOCAL PREVIEW Â· NO PROVIDER" tone="accent" />
            <Text style={[type.labelSmall, { color: colors.mutedText }]}>
              Backend streaming arrives with M1 endpoints.
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Attachment picker                                                          */
/* ------------------------------------------------------------------------- */

export interface AttachmentPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (document: WorkspaceDocument) => void;
}

export function AttachmentPickerSheet({
  visible,
  onClose,
  onSelect,
}: AttachmentPickerSheetProps) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();
  const documents = useWorkspaceStore((state) => state.workspaceDocuments);
  const folders = useWorkspaceStore((state) => state.workspaceFolders);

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
          accessibilityLabel="Dismiss attachment picker"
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
                  <Paperclip size={18} color={colors.primary} strokeWidth={2.1} />
                </View>
                <View style={styles.sheetHeaderCopy}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>
                    ATTACH FROM WORKSPACE
                  </Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    Choose a document
                  </Text>
                </View>
                <GlassIconButton
                  accessibilityLabel="Close attachment picker"
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <Text style={[type.bodySmall, styles.sheetSubtitle, { color: colors.mutedText }]}>
                Pick a saved document from your Digital Workspace. Uploaded documents are
                metadata-only unless they include a local preview, so the assistant is told what
                it actually has.
              </Text>

              <ScrollView
                style={styles.documentList}
                contentContainerStyle={styles.documentListContent}
                showsVerticalScrollIndicator={false}
              >
                {documents.length === 0 ? (
                  <View
                    style={[
                      styles.documentEmpty,
                      { borderColor: glass.border, backgroundColor: glass.fill },
                    ]}
                  >
                    <FileText size={20} color={colors.mutedText} strokeWidth={2} />
                    <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                      No documents in Workspace
                    </Text>
                    <Text style={[type.bodySmall, styles.documentEmptyText, { color: colors.mutedText }]}>
                      Add document metadata from Digital Workspace first, then attach it here.
                    </Text>
                  </View>
                ) : (
                  documents.map((document) => {
                    const metadataOnly = document.contentState === 'metadata-only';
                    return (
                      <Pressable
                        key={document.id}
                        onPress={() => onSelect(document)}
                        accessibilityRole="button"
                        accessibilityLabel={`Attach ${document.title}${
                          metadataOnly ? ', metadata only' : ''
                        }`}
                        style={({ pressed }) => [
                          styles.documentRow,
                          {
                            borderColor: glass.border,
                            backgroundColor: glass.fill,
                          },
                          pressed && { opacity: 0.75 },
                        ]}
                      >
                        <View
                          style={[
                            styles.docIcon,
                            {
                              backgroundColor: colors.primaryContainer,
                              borderColor: colors.borderSubtle,
                            },
                          ]}
                        >
                          <FileText size={17} color={colors.primary} strokeWidth={2} />
                        </View>
                        <View style={styles.documentCopy}>
                          <View style={styles.documentTitleRow}>
                            <Text
                              style={[type.titleSmall, styles.documentTitle, { color: colors.onSurface }]}
                              numberOfLines={1}
                            >
                              {document.title}
                            </Text>
                            <GlassPillBadge label={document.category} tone="accent" />
                            {metadataOnly ? (
                              <GlassPillBadge label="METADATA" tone="warning" />
                            ) : null}
                          </View>
                          <Text
                            style={[type.bodySmall, { color: colors.mutedText }]}
                            numberOfLines={1}
                          >
                            {getWorkspaceFolderName(folders, document.folderId)} Â·{' '}
                            {formatRelativeTime(document.updatedAt)} Â· {document.sizeLabel}
                          </Text>
                        </View>
                        <ChevronRight size={16} color={colors.mutedText} strokeWidth={2} />
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>

              <View style={styles.sheetFooterRow}>
                <ShieldCheck size={14} color={colors.success} strokeWidth={2.1} />
                <Text style={[type.labelSmall, styles.footerNote, { color: colors.mutedText }]}>
                  Only saved metadata or local preview text is shared with this local assistant
                  preview. Original files stay on-device.
                </Text>
              </View>
            </LiquidGlassCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Voice capture preview                                                      */
/* ------------------------------------------------------------------------- */

export const VOICE_PREVIEW_TRANSCRIPT = "What tasks do I have today?";

export interface VoiceCaptureModalProps {
  visible: boolean;
  onClose: () => void;
  onInsert: (transcript: string) => void;
  onSend: (transcript: string) => void;
}

export function VoiceCaptureModal({
  visible,
  onClose,
  onInsert,
  onSend,
}: VoiceCaptureModalProps) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!visible) {
      setReady(false);
      return;
    }
    setReady(false);
    const timer = setTimeout(() => setReady(true), 900);
    return () => clearTimeout(timer);
  }, [visible]);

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
          accessibilityLabel="Dismiss voice capture"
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
                <View style={styles.sheetHeaderCopy}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>
                    VOICE CAPTURE Â· LOCAL PREVIEW
                  </Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    {ready ? 'Transcript ready' : 'Listeningâ€¦'}
                  </Text>
                </View>
                <GlassIconButton
                  accessibilityLabel="Cancel voice capture"
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <View style={styles.voiceStage}>
                <AiOrb3D size={112} state="listening" />
                <Text
                  style={[type.bodySmall, styles.voiceHint, { color: colors.mutedText }]}
                >
                  Simulated capture for the UI phase. Live speech-to-text will plug in with the
                  assistant backend.
                </Text>
              </View>

              <View
                style={[
                  styles.transcriptCard,
                  {
                    borderColor: ready ? withAlpha(colors.primary, 0.4) : glass.border,
                    backgroundColor: withAlpha(colors.primary, 0.08),
                  },
                ]}
              >
                <AudioLines size={17} color={colors.primary} strokeWidth={2.1} />
                {ready ? (
                  <Text style={[type.bodyMedium, styles.transcriptText, { color: colors.onSurface }]}>
                    â€œ{VOICE_PREVIEW_TRANSCRIPT}â€
                  </Text>
                ) : (
                  <View style={styles.transcriptLoading}>
                    <SkeletonGlassBlock width="86%" height={12} />
                    <SkeletonGlassBlock width="58%" height={12} />
                  </View>
                )}
              </View>

              <View style={styles.voiceActions}>
                <GlassPrimaryButton
                  label="Send transcript"
                  onPress={() => onSend(VOICE_PREVIEW_TRANSCRIPT)}
                  disabled={!ready}
                  fullWidth
                />
                <GlassOutlinedButton
                  label="Insert into composer"
                  onPress={() => onInsert(VOICE_PREVIEW_TRANSCRIPT)}
                  disabled={!ready}
                  fullWidth
                />
              </View>
            </LiquidGlassCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Assistant preferences sheet                                                */
/* ------------------------------------------------------------------------- */

const TONE_DESCRIPTIONS: Record<AssistantToneId, string> = {
  concise: 'Short, structured answers with numbers first.',
  warm: 'Supportive coaching tone with gentle nudges.',
  executive: 'Direct decisions and next actions, no fluff.',
};

export interface AssistantPreferencesSheetProps {
  visible: boolean;
  onClose: () => void;
  tone: AssistantToneId;
  onToneChange: (tone: AssistantToneId) => void;
  autoConfirmLowRisk: boolean;
  onAutoConfirmChange: (enabled: boolean) => void;
}

export function AssistantPreferencesSheet({
  visible,
  onClose,
  tone,
  onToneChange,
  autoConfirmLowRisk,
  onAutoConfirmChange,
}: AssistantPreferencesSheetProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();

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
          accessibilityLabel="Dismiss assistant preferences"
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
                  <SlidersHorizontal size={18} color={colors.primary} strokeWidth={2.1} />
                </View>
                <View style={styles.sheetHeaderCopy}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>
                    M1 Â· ASSISTANT
                  </Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    Assistant preferences
                  </Text>
                </View>
                <GlassIconButton
                  accessibilityLabel="Close assistant preferences"
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <ScrollView
                style={styles.prefScroll}
                contentContainerStyle={styles.prefContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>
                  RESPONSE TONE
                </Text>
                <View style={styles.toneList} accessibilityRole="radiogroup">
                  {ASSISTANT_TONES.map((option) => {
                    const selected = option.id === tone;
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => onToneChange(option.id)}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        accessibilityState={{ checked: selected }}
                        style={({ pressed }) => [
                          styles.toneRow,
                          {
                            borderColor: selected
                              ? withAlpha(colors.primary, 0.55)
                              : glass.border,
                            backgroundColor: selected
                              ? withAlpha(colors.primary, isDark ? 0.16 : 0.08)
                              : glass.fill,
                          },
                          pressed && { opacity: 0.78 },
                        ]}
                      >
                        <View style={styles.toneCopy}>
                          <Text
                            style={[
                              type.titleSmall,
                              { color: selected ? colors.primary : colors.onSurface },
                            ]}
                          >
                            {option.label}
                          </Text>
                          <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                            {TONE_DESCRIPTIONS[option.id]}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.radioOuter,
                            {
                              borderColor: selected ? colors.primary : glass.border,
                              backgroundColor: selected
                                ? colors.primary
                                : 'transparent',
                            },
                          ]}
                        >
                          {selected ? (
                            <Check size={13} color={colors.onPrimary} strokeWidth={2.5} />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>
                  ZERO-TRUST CONFIRMATION
                </Text>
                <View
                  style={[
                    styles.settingRow,
                    { borderColor: glass.border, backgroundColor: glass.fill },
                  ]}
                >
                  <View style={styles.settingCopy}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                      Auto-confirm low-risk actions
                    </Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                      Study blocks and reminders can apply automatically. Financial proposals
                      always require explicit approval.
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onAutoConfirmChange(!autoConfirmLowRisk)}
                    accessibilityRole="switch"
                    accessibilityLabel="Auto-confirm low-risk actions"
                    accessibilityState={{ checked: autoConfirmLowRisk }}
                    hitSlop={8}
                    style={[
                      styles.switchTrack,
                      {
                        backgroundColor: autoConfirmLowRisk
                          ? colors.primary
                          : withAlpha(colors.mutedText, 0.3),
                        borderColor: glass.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.switchThumb,
                        autoConfirmLowRisk && styles.switchThumbOn,
                      ]}
                    />
                  </Pressable>
                </View>
              </ScrollView>

              <View style={styles.prefFooter}>
                <GlassOutlinedButton label="Done" onPress={onClose} fullWidth />
              </View>
            </LiquidGlassCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: 'rgba(4, 10, 18, 0.55)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  panelLimit: {
    width: '100%',
    maxWidth: 430,
  },
  drawerPanel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '86%',
    maxWidth: 340,
    borderRightWidth: 1,
    paddingHorizontal: spacing.md,
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 8, height: 0 },
    elevation: 18,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sheetHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.3,
  },
  drawerAction: {
    marginTop: spacing.md,
  },
  threadList: {
    flex: 1,
    marginTop: spacing.sm,
  },
  threadListContent: {
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.sm,
  },
  threadMain: {
    flex: 1,
    gap: 2,
  },
  threadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  threadTitle: {
    flex: 1,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
  },
  deleteButton: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerFooter: {
    gap: 6,
    marginTop: spacing.sm,
  },
  sheetSubtitle: {
    marginTop: spacing.xs,
  },
  documentList: {
    maxHeight: 350,
    marginTop: spacing.sm,
  },
  documentListContent: {
    gap: spacing.xs,
  },
  documentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.sm,
    minHeight: 58,
  },
  docIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  documentCopy: {
    flex: 1,
    gap: 2,
  },
  documentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  documentTitle: {
    flexShrink: 1,
  },
  documentEmpty: {
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  documentEmptyText: {
    textAlign: 'center',
  },
  sheetFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  footerNote: {
    flex: 1,
  },
  voiceStage: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  voiceHint: {
    textAlign: 'center',
    maxWidth: 320,
  },
  transcriptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.md,
    marginTop: spacing.md,
    minHeight: 62,
  },
  transcriptText: {
    flex: 1,
  },
  transcriptLoading: {
    flex: 1,
    gap: 8,
  },
  voiceActions: {
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  prefScroll: {
    maxHeight: 450,
    marginTop: spacing.xs,
  },
  prefContent: {
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
  sectionLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.1,
    marginTop: spacing.xs,
  },
  toneList: {
    gap: spacing.xs,
  },
  toneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.medium,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 58,
  },
  toneCopy: {
    flex: 1,
    gap: 2,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.md,
  },
  settingCopy: {
    flex: 1,
    gap: 3,
  },
  switchTrack: {
    width: 46,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  switchThumbOn: {
    transform: [{ translateX: 18 }],
  },
  prefFooter: {
    marginTop: spacing.xs,
  },
});
