import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  FileText,
  History,
  MessageSquarePlus,
  Mic,
  Paperclip,
  SendHorizontal,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react-native';

import { AssistantMessageBubble } from '@/components/assistant/AssistantMessage';
import {
  AssistantPreferencesSheet,
  AttachmentPickerSheet,
  ThreadDrawer,
  VoiceCaptureModal,
} from '@/components/assistant/AssistantSheets';
import {
  GlassChip,
  GlassIconButton,
  GlassPillBadge,
  LiquidGlassCard,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { AiOrb3D, type OrbState } from '@/components/orb/AiOrb3D';
import {
  ASSISTANT_STARTER_PROMPTS,
  createAssistantReply,
  createEmptyAssistantThread,
  deriveAssistantThreadTitle,
  type AssistantMessage,
  type AssistantReply,
  type WorkspaceDocument,
} from '@/data/mock-data';
import { QuickCommandSheet } from '@/navigation/QuickCommandSheet';
import { getWorkspaceFolderName } from '@/lib/workspace';
import {
  ASSISTANT_TONES,
  useOnboardingStore,
  type AssistantToneId,
} from '@/state/onboarding-store';
import {
  getAssistantProposalDisplay,
  useWorkspaceStore,
} from '@/state/workspace-store';
import { fontFamily, layout, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * The glass composer draws its own focus rim; strip the browser's native
 * textarea ring on web so it doesn't render a second box inside it.
 */
const webInputFocusReset =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

const TONE_SHORT_LABEL: Record<AssistantToneId, string> = {
  concise: 'Concise',
  warm: 'Warm',
  executive: 'Executive',
};

const THINKING_MESSAGE: AssistantMessage = {
  id: 'assistant-thinking',
  role: 'assistant',
  text: '',
  timestampLabel: '',
};

const THINKING_DELAY_MS = 900;
const RESPONDING_DELAY_MS = 800;

export default function AssistantScreen() {
  const { colors, glass, isDark } = useTheme();
  const params = useLocalSearchParams<{ prompt?: string; documentId?: string }>();
  const promptParam = Array.isArray(params.prompt) ? params.prompt[0] : params.prompt;
  const documentIdParam = Array.isArray(params.documentId)
    ? params.documentId[0]
    : params.documentId;

  const threads = useWorkspaceStore((state) => state.assistantThreads);
  const activeThreadId = useWorkspaceStore((state) => state.assistantActiveThreadId);
  const proposalDecisions = useWorkspaceStore((state) => state.assistantProposalDecisions);
  const assistantAutoConfirmLowRisk = useWorkspaceStore(
    (state) => state.assistantAutoConfirmLowRisk,
  );
  const workspaceDocuments = useWorkspaceStore((state) => state.workspaceDocuments);
  const workspaceFolders = useWorkspaceStore((state) => state.workspaceFolders);

  const assistantTone = useOnboardingStore((state) => state.assistantTone);
  const setAssistantTone = useOnboardingStore((state) => state.setAssistantTone);

  const [draft, setDraft] = useState('');
  const [attachmentId, setAttachmentId] = useState<string | null>(null);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [stream, setStream] = useState<{ threadId: string } | null>(null);
  const [responding, setResponding] = useState(false);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const busyRef = useRef(false);
  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const respondingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousThreadIdRef = useRef<string | undefined>(undefined);
  const previousMessageCountRef = useRef(0);
  const documentHandoffRef = useRef<string | null>(null);

  const attachment = useMemo(
    () =>
      attachmentId
        ? workspaceDocuments.find((document) => document.id === attachmentId) ?? null
        : null,
    [attachmentId, workspaceDocuments],
  );

  const attachmentFolderName = attachment
    ? getWorkspaceFolderName(workspaceFolders, attachment.folderId)
    : '';

  const activeThread = useMemo(
    () => threads.find((thread) => thread.id === activeThreadId) ?? threads[0],
    [activeThreadId, threads],
  );

  const activeMessages = activeThread?.messages ?? [];

  const lastAssistantIndex = useMemo(() => {
    for (let index = activeMessages.length - 1; index >= 0; index -= 1) {
      if (activeMessages[index]?.role === 'assistant') return index;
    }
    return -1;
  }, [activeMessages]);

  const toneOption =
    ASSISTANT_TONES.find((option) => option.id === assistantTone) ?? ASSISTANT_TONES[0];
  const toneShortLabel = TONE_SHORT_LABEL[toneOption.id];

  const orbState: OrbState = stream ? 'thinking' : responding ? 'responding' : 'idle';
  const busy = stream !== null;
  const showStreamingBubble = Boolean(
    stream && activeThread && stream.threadId === activeThread.id,
  );
  const canSend = (draft.trim().length > 0 || attachment !== null) && !busy;

  const orbHint = stream
    ? 'Thinking across your modules…'
    : responding
      ? 'Writing a response…'
      : 'Tap for Voice • Hold for quick commands';

  // Prompt handoff from Home / Quick Command / Workspace: pre-fill, never auto-send.
  useEffect(() => {
    if (promptParam) setDraft(promptParam);
  }, [promptParam]);

  // Document handoff from Workspace: resolve against the live canonical store.
  useEffect(() => {
    if (!documentIdParam) {
      documentHandoffRef.current = null;
      return;
    }
    if (documentHandoffRef.current === documentIdParam) return;
    documentHandoffRef.current = documentIdParam;

    const document = useWorkspaceStore
      .getState()
      .workspaceDocuments.find((item) => item.id === documentIdParam);
    if (document) {
      setAttachmentId(document.id);
      setComposerNotice(null);
      if (!promptParam) {
        setDraft(`Summarize "${document.title}" and list the key takeaways.`);
      }
    } else {
      setAttachmentId(null);
      setComposerNotice(
        'The Workspace document linked from this request is no longer available. It may have been deleted, so nothing was attached.',
      );
    }
  }, [documentIdParam, promptParam]);

  // Keep the composer attachment live: if the document is deleted elsewhere,
  // remove it and explain what happened instead of sending a stale snapshot.
  useEffect(() => {
    if (!attachmentId) return;
    if (!workspaceDocuments.some((document) => document.id === attachmentId)) {
      setAttachmentId(null);
      setComposerNotice(
        'The attached Workspace document is no longer available. It may have been deleted, so it was removed from this message.',
      );
    }
  }, [attachmentId, workspaceDocuments]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(
    () => () => {
      if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);
      if (respondingTimerRef.current) clearTimeout(respondingTimerRef.current);
    },
    [],
  );

  // Keep the thread anchored: top on thread switch, bottom on new messages.
  useEffect(() => {
    if (!activeThread) return;
    const threadId = activeThread.id;
    const messageCount = activeThread.messages.length;
    const previousThreadId = previousThreadIdRef.current;
    const previousCount = previousMessageCountRef.current;

    previousThreadIdRef.current = threadId;
    previousMessageCountRef.current = messageCount;

    if (previousThreadId !== threadId) {
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
    } else if (messageCount > previousCount) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [activeThread]);

  useEffect(() => {
    if (stream && activeThread && stream.threadId === activeThread.id) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [activeThread, stream]);

  const sendPrompt = useCallback(
    (
      rawText: string,
      options: { attachment?: WorkspaceDocument | null; clearComposer?: boolean } = {},
    ) => {
      const sourceAttachment = options.attachment ?? null;
      const clearComposer = options.clearComposer ?? true;
      const trimmed = rawText.trim();
      if ((!trimmed && !sourceAttachment) || busyRef.current) return;

      const state = useWorkspaceStore.getState();
      let targetThread =
        state.assistantThreads.find(
          (thread) => thread.id === state.assistantActiveThreadId,
        ) ?? state.assistantThreads[0];

      if (!targetThread) {
        const fresh = createEmptyAssistantThread(`thread-${Date.now()}`);
        state.addAssistantThread(fresh);
        state.setAssistantActiveThread(fresh.id);
        targetThread = fresh;
      }

      const threadId = targetThread.id;
      const promptText = trimmed || `Summarise ${sourceAttachment!.title}`;
      const now = Date.now();
      const suffix = Math.random().toString(36).slice(2, 7);
      const userMessage: AssistantMessage = {
        id: `msg-user-${now}-${suffix}`,
        role: 'user',
        text: promptText,
        timestampLabel: 'Just now',
        ...(sourceAttachment
          ? {
              attachment: {
                documentId: sourceAttachment.id,
                title: sourceAttachment.title,
                category: sourceAttachment.category,
              },
            }
          : {}),
      };

      state.appendAssistantMessage(threadId, userMessage);
      if (targetThread.title === 'New Conversation' || targetThread.messages.length === 0) {
        state.renameAssistantThread(threadId, deriveAssistantThreadTitle(promptText));
      }

      const proposalId = `proposal-${now}-${suffix}`;
      const reply: AssistantReply = createAssistantReply({
        prompt: promptText,
        attachment: sourceAttachment,
        workspaceDocuments: state.workspaceDocuments,
        workspaceFolders: state.workspaceFolders,
        taskOverrides: state.taskOverrides,
        proposalId,
      });

      busyRef.current = true;
      if (clearComposer) {
        setDraft('');
        setAttachmentId(null);
      }
      if (respondingTimerRef.current) {
        clearTimeout(respondingTimerRef.current);
        respondingTimerRef.current = null;
      }
      setResponding(false);
      setStream({ threadId });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      thinkingTimerRef.current = setTimeout(() => {
        thinkingTimerRef.current = null;
        const latest = useWorkspaceStore.getState();
        const assistantMessage: AssistantMessage = {
          id: `msg-assistant-${Date.now()}-${suffix}`,
          role: 'assistant',
          text: reply.text,
          timestampLabel: 'Just now',
          ...(reply.proposal ? { proposal: reply.proposal } : {}),
          ...(reply.followUps.length > 0 ? { followUps: reply.followUps } : {}),
        };
        latest.appendAssistantMessage(threadId, assistantMessage);

        // Zero-trust: only low-risk actions may auto-apply, and only when the
        // explicit preference is enabled. Financial proposals stay manual.
        if (
          reply.proposal &&
          reply.proposal.risk === 'low' &&
          latest.assistantAutoConfirmLowRisk
        ) {
          latest.decideAssistantProposal(reply.proposal.id, 'approved', true);
        }

        busyRef.current = false;
        setStream(null);
        setResponding(true);
        respondingTimerRef.current = setTimeout(() => {
          respondingTimerRef.current = null;
          setResponding(false);
        }, RESPONDING_DELAY_MS);
      }, THINKING_DELAY_MS);
    },
    [],
  );

  const handleSend = useCallback(() => {
    if (!canSend) return;
    sendPrompt(draft, { attachment, clearComposer: true });
  }, [attachment, canSend, draft, sendPrompt]);

  const handleFollowUp = useCallback(
    (prompt: string) => {
      sendPrompt(prompt, { clearComposer: false });
    },
    [sendPrompt],
  );

  const handleQuickPrompt = useCallback((prompt: string) => {
    setQuickOpen(false);
    setDraft(prompt);
  }, []);

  const handleNewThread = useCallback(() => {
    const state = useWorkspaceStore.getState();
    const fresh = createEmptyAssistantThread(
      `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    );
    state.addAssistantThread(fresh);
    state.setAssistantActiveThread(fresh.id);
    setDrawerOpen(false);
    setDraft('');
    setAttachmentId(null);
    setComposerNotice(null);
  }, []);

  const handleSelectThread = useCallback((threadId: string) => {
    useWorkspaceStore.getState().setAssistantActiveThread(threadId);
    setDrawerOpen(false);
  }, []);

  const handleDeleteThread = useCallback((threadId: string) => {
    useWorkspaceStore.getState().deleteAssistantThread(threadId);
  }, []);

  const handleApprove = useCallback((proposalId: string) => {
    useWorkspaceStore.getState().decideAssistantProposal(proposalId, 'approved');
  }, []);

  const handleDecline = useCallback((proposalId: string) => {
    useWorkspaceStore.getState().decideAssistantProposal(proposalId, 'declined');
  }, []);

  const handleAutoConfirmChange = useCallback((enabled: boolean) => {
    useWorkspaceStore.getState().setAssistantAutoConfirmLowRisk(enabled);
  }, []);

  const handlePickAttachment = useCallback((document: WorkspaceDocument) => {
    setAttachmentId(document.id);
    setComposerNotice(null);
    setAttachmentOpen(false);
  }, []);

  const handleVoiceInsert = useCallback((transcript: string) => {
    setVoiceOpen(false);
    setDraft(transcript);
  }, []);

  const handleVoiceSend = useCallback(
    (transcript: string) => {
      setVoiceOpen(false);
      sendPrompt(transcript, { clearComposer: true });
    },
    [sendPrompt],
  );

  return (
    <>
      <Screen
        scroll={false}
        padded
        bottomInset={keyboardVisible ? spacing.xs : layout.contentBottomInset}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={12}
        >
          {/* Header: history, active thread title, quick actions */}
          <View style={styles.header}>
            <GlassIconButton
              accessibilityLabel="Open conversation history"
              onPress={() => setDrawerOpen(true)}
              size={40}
              icon={<History size={18} color={colors.onSurface} strokeWidth={2} />}
            />
            <View style={styles.headerCopy}>
              <Text
                style={[type.titleLarge, styles.headerTitle, { color: colors.onSurface }]}
                numberOfLines={2}
              >
                AI Assistant
              </Text>
              <Text
                style={[type.bodySmall, { color: colors.primary }]}
                numberOfLines={2}
              >
                {activeThread?.title ?? 'New Conversation'}
              </Text>
            </View>
            <View style={styles.headerActions}>
              <GlassIconButton
                accessibilityLabel="Open quick commands"
                onPress={() => setQuickOpen(true)}
                size={40}
                icon={<Zap size={17} color={colors.primary} strokeWidth={2.1} />}
              />
              <GlassIconButton
                accessibilityLabel="New conversation"
                onPress={handleNewThread}
                size={40}
                icon={
                  <MessageSquarePlus size={18} color={colors.onSurface} strokeWidth={2} />
                }
              />
              <GlassIconButton
                accessibilityLabel="Assistant preferences"
                onPress={() => setPrefsOpen(true)}
                size={40}
                icon={
                  <SlidersHorizontal size={18} color={colors.onSurface} strokeWidth={2} />
                }
              />
            </View>
          </View>

          {/* Central Intelligence orb card */}
          <LiquidGlassCard padding={spacing.sm} radius={radii.large}>
            <View style={styles.orbCardRow}>
              <AiOrb3D
                size={64}
                state={orbState}
                onTap={() => setVoiceOpen(true)}
                onLongPress={() => setQuickOpen(true)}
              />
              <View style={styles.orbCardCopy}>
                <Text
                  style={[type.titleMedium, { color: colors.onSurface }]}
                  numberOfLines={2}
                >
                  Central Intelligence
                </Text>
                <Text
                  style={[type.bodySmall, { color: colors.mutedText }]}
                  numberOfLines={4}
                >
                  {orbHint}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Assistant tone: ${toneOption.label}`}
                onPress={() => setPrefsOpen(true)}
                style={({ pressed }) => [styles.toneHit, pressed && { opacity: 0.75 }]}
              >
                <GlassPillBadge label={toneShortLabel} tone="accent" />
              </Pressable>
            </View>
          </LiquidGlassCard>

          {/* Conversation thread */}
          <ScrollView
            ref={scrollRef}
            style={styles.thread}
            contentContainerStyle={styles.threadContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {activeMessages.length === 0 && !showStreamingBubble ? (
              <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
                <View style={styles.emptyCard}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>
                    NEW CONVERSATION
                  </Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    Where should we start?
                  </Text>
                  <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
                    I can brief you on today’s plan, audit spending, build an exam plan or
                    review a workspace document.
                  </Text>
                  <View style={styles.starterRow}>
                    {ASSISTANT_STARTER_PROMPTS.map((prompt) => (
                      <GlassChip
                        key={prompt}
                        label={prompt}
                        compact
                        onPress={busy ? undefined : () => handleFollowUp(prompt)}
                      />
                    ))}
                  </View>
                </View>
              </LiquidGlassCard>
            ) : null}

            {activeMessages.map((message, index) => {
              const proposal = message.proposal;
              const display = proposal
                ? getAssistantProposalDisplay(proposal.id, proposalDecisions)
                : null;
              const isLastAssistant = index === lastAssistantIndex;

              return (
                <AssistantMessageBubble
                  key={message.id}
                  message={message}
                  text={message.text}
                  proposalStatus={display?.status ?? 'pending'}
                  proposalAuto={display?.auto ?? false}
                  onApprove={proposal ? () => handleApprove(proposal.id) : undefined}
                  onDecline={proposal ? () => handleDecline(proposal.id) : undefined}
                  onFollowUp={isLastAssistant ? handleFollowUp : undefined}
                  interactionsDisabled={busy}
                />
              );
            })}

            {showStreamingBubble ? (
              <AssistantMessageBubble
                message={THINKING_MESSAGE}
                text=""
                thinking
                streaming
                interactionsDisabled
              />
            ) : null}
          </ScrollView>

          {/* Composer */}
          <LiquidGlassCard padding={spacing.xs} radius={radii.large} elevated>
            {composerNotice ? (
              <View
                style={[
                  styles.noticeRow,
                  {
                    backgroundColor: withAlpha(colors.error, isDark ? 0.16 : 0.08),
                    borderColor: withAlpha(colors.error, 0.35),
                  },
                ]}
                accessibilityLiveRegion="polite"
              >
                <AlertCircle size={14} color={colors.error} strokeWidth={2.1} />
                <Text style={[type.labelSmall, styles.noticeText, { color: colors.error }]}>
                  {composerNotice}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss assistant notice"
                  onPress={() => setComposerNotice(null)}
                  style={({ pressed }) => [styles.iconHit, pressed && { opacity: 0.6 }]}
                >
                  <X size={14} color={colors.error} strokeWidth={2.2} />
                </Pressable>
              </View>
            ) : null}
            {attachment ? (
              <View
                style={[
                  styles.attachmentRow,
                  {
                    backgroundColor: withAlpha(colors.primary, isDark ? 0.16 : 0.08),
                    borderColor: withAlpha(colors.primary, 0.35),
                  },
                ]}
              >
                <FileText size={14} color={colors.primary} strokeWidth={2} />
                <Text
                  style={[type.labelSmall, styles.attachmentText, { color: colors.onSurface }]}
                  numberOfLines={1}
                >
                  {attachment.title} · {attachment.category} · {attachmentFolderName}
                  {attachment.contentState === 'metadata-only' ? ' · metadata only' : ''}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove attachment"
                  onPress={() => setAttachmentId(null)}
                  style={({ pressed }) => [styles.iconHit, pressed && { opacity: 0.6 }]}
                >
                  <X size={14} color={colors.mutedText} strokeWidth={2.2} />
                </Pressable>
              </View>
            ) : null}

            <View style={styles.composerRow}>
              <GlassIconButton
                accessibilityLabel="Attach workspace document"
                onPress={() => setAttachmentOpen(true)}
                size={40}
                icon={<Paperclip size={18} color={colors.mutedText} strokeWidth={2} />}
              />
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Ask or command any module…"
                placeholderTextColor={colors.mutedText}
                selectionColor={colors.primary}
                multiline
                maxLength={600}
                accessibilityLabel="Message assistant"
                style={[
                  type.bodyMedium,
                  styles.composerInput,
                  webInputFocusReset,
                  { color: colors.onSurface },
                ]}
              />
              <GlassIconButton
                accessibilityLabel="Voice input"
                onPress={() => setVoiceOpen(true)}
                size={40}
                icon={<Mic size={18} color={colors.primary} strokeWidth={2.1} />}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                accessibilityState={{ disabled: !canSend, busy }}
                disabled={!canSend}
                onPress={handleSend}
                style={({ pressed }) => [
                  styles.sendButton,
                  {
                    backgroundColor: canSend
                      ? colors.primary
                      : withAlpha(colors.mutedText, 0.22),
                    shadowColor: colors.primary,
                    opacity: pressed && canSend ? 0.88 : 1,
                  },
                ]}
              >
                <SendHorizontal
                  size={19}
                  color={canSend ? colors.onPrimary : colors.mutedText}
                  strokeWidth={2.2}
                />
              </Pressable>
            </View>
          </LiquidGlassCard>
        </KeyboardAvoidingView>
      </Screen>

      <ThreadDrawer
        visible={drawerOpen}
        threads={threads}
        activeThreadId={activeThread?.id ?? ''}
        onClose={() => setDrawerOpen(false)}
        onSelectThread={handleSelectThread}
        onNewThread={handleNewThread}
        onDeleteThread={handleDeleteThread}
      />
      <AssistantPreferencesSheet
        visible={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        tone={assistantTone}
        onToneChange={setAssistantTone}
        autoConfirmLowRisk={assistantAutoConfirmLowRisk}
        onAutoConfirmChange={handleAutoConfirmChange}
      />
      <AttachmentPickerSheet
        visible={attachmentOpen}
        onClose={() => setAttachmentOpen(false)}
        onSelect={handlePickAttachment}
      />
      <VoiceCaptureModal
        visible={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onInsert={handleVoiceInsert}
        onSend={handleVoiceSend}
      />
      <QuickCommandSheet
        visible={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSelectPrompt={handleQuickPrompt}
        onOpenAssistant={() => setQuickOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  headerCopy: {
    flex: 1,
    minWidth: 120,
    gap: 1,
  },
  toneHit: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -12,
    marginRight: -10,
  },
  headerTitle: {
    fontSize: 17.5,
    lineHeight: 23,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
  },
  orbCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  orbCardCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  thread: {
    flex: 1,
  },
  threadContent: {
    gap: spacing.sm,
    paddingTop: 2,
    paddingBottom: spacing.xs,
  },
  emptyCard: {
    gap: spacing.xs,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 11.5,
    lineHeight: 13,
    letterSpacing: 1.3,
  },
  starterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.small,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    marginBottom: spacing.xs,
  },
  attachmentText: {
    flex: 1,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    borderRadius: radii.small,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    marginBottom: spacing.xs,
  },
  noticeText: {
    flex: 1,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 112,
    paddingVertical: 10,
    paddingHorizontal: 2,
    textAlignVertical: 'center',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
