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
import AlertCircle from 'lucide-react-native/dist/esm/icons/alert-circle.mjs';
import History from 'lucide-react-native/dist/esm/icons/history.mjs';
import MessageSquarePlus from 'lucide-react-native/dist/esm/icons/message-square-plus.mjs';
import SendHorizontal from 'lucide-react-native/dist/esm/icons/send-horizontal.mjs';
import SlidersHorizontal from 'lucide-react-native/dist/esm/icons/sliders-horizontal.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import { AssistantMessageBubble } from '@/components/assistant/AssistantMessage';
import {
  AssistantPreferencesSheet,
  ThreadDrawer,
} from '@/components/assistant/AssistantSheets';
import {
  GlassChip,
  GlassIconButton,
  GlassPillBadge,
  LiquidGlassCard,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { AiOrb3D, type OrbState } from '@/components/orb/AiOrb3D';
import { ASSISTANT_STARTER_PROMPTS, type AssistantMessage } from '@/data/mock-data';
import { QuickCommandSheet } from '@/navigation/QuickCommandSheet';
import { getSessionMode } from '@/services/session';
import { getErrorMessage } from '@/api/errors';
import { createThread, deleteThread, fetchThread, fetchThreads, sendThreadMessage } from '@/api/assistant';
import { ASSISTANT_TONES, useOnboardingStore, type AssistantToneId } from '@/state/onboarding-store';
import { layout, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const webInputFocusReset =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

const TONE_SHORT_LABEL: Record<AssistantToneId, string> = {
  concise: 'Concise',
  warm: 'Warm',
  executive: 'Executive',
};

type ThreadItem = { id: string; title: string; updatedLabel: string };

export default function AssistantScreen() {
  const { colors, glass, isDark } = useTheme();
  const params = useLocalSearchParams<{ prompt?: string }>();
  const promptParam = Array.isArray(params.prompt) ? params.prompt[0] : params.prompt;

  const assistantTone = useOnboardingStore((state) => state.assistantTone);
  const setAssistantTone = useOnboardingStore((state) => state.setAssistantTone);

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const busyRef = useRef(false);
  const previousThreadIdRef = useRef<string | null>(null);
  const previousMessageCountRef = useRef(0);
  const respondingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (respondingTimerRef.current) clearTimeout(respondingTimerRef.current);
    };
  }, []);

  const backendMode = getSessionMode() === 'backend';
  const activeThread = useMemo(() => threads.find((t) => t.id === activeThreadId) ?? null, [threads, activeThreadId]);
  const toneOption = ASSISTANT_TONES.find((option) => option.id === assistantTone) ?? ASSISTANT_TONES[0];
  const toneShortLabel = TONE_SHORT_LABEL[toneOption.id];
  const orbState: OrbState = sending
    ? 'thinking'
    : responding
      ? 'responding'
      : keyboardVisible || draft.trim().length > 0
        ? 'listening'
        : 'idle';
  const canSend = draft.trim().length > 0 && !sending && backendMode && !!activeThreadId;
  const orbHint = sending
    ? 'Waiting for backend response...'
    : responding
      ? 'Response received'
      : orbState === 'listening'
        ? 'Listening to your prompt...'
        : 'Backend-connected assistant';

  const mapMessage = (m: any): AssistantMessage => ({
    id: String(m.id),
    role: m.role === 'assistant' ? 'assistant' : 'user',
    text: String(m.text ?? ''),
    timestampLabel: m.timestampLabel ? new Date(m.timestampLabel).toLocaleString() : '',
  });

  const loadThreads = useCallback(async (preferredId?: string | null) => {
    if (!backendMode) return;
    setLoadingThreads(true);
    setError(null);
    try {
      const list = await fetchThreads();
      const mapped = list.map((t) => ({ id: t.id, title: t.title, updatedLabel: t.updatedLabel ?? '' }));
      setThreads(mapped);
      const nextId = preferredId && mapped.some((t) => t.id === preferredId) ? preferredId : (activeThreadId && mapped.some((t) => t.id === activeThreadId) ? activeThreadId : mapped[0]?.id ?? null);
      setActiveThreadId(nextId);
      if (!nextId && mapped.length === 0) {
        const created = await createThread('New Conversation');
        const createdMapped = { id: created.id, title: created.title, updatedLabel: created.updatedLabel ?? '' };
        setThreads([createdMapped]);
        setActiveThreadId(createdMapped.id);
        setMessages([]);
      }
    } catch (e) {
      setError(getErrorMessage(e, 'Unable to load conversations.'));
    } finally {
      setLoadingThreads(false);
    }
  }, [backendMode, activeThreadId]);

  const loadMessages = useCallback(async (threadId: string) => {
    if (!backendMode) return;
    setLoadingMessages(true);
    setError(null);
    try {
      const detail = await fetchThread(threadId);
      setMessages((detail.messages ?? []).map(mapMessage));
      setThreads((prev) => prev.map((t) => t.id === threadId ? { ...t, title: detail.title, updatedLabel: detail.updatedLabel ?? '' } : t));
    } catch (e) {
      setError(getErrorMessage(e, 'Unable to load conversation history.'));
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }, [backendMode]);

  useEffect(() => { void loadThreads(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (activeThreadId) void loadMessages(activeThreadId); }, [activeThreadId, loadMessages]);
  useEffect(() => { if (promptParam) setDraft(promptParam); }, [promptParam]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (!activeThreadId) return;
    const threadId = activeThreadId;
    const count = messages.length;
    if (previousThreadIdRef.current !== threadId) {
      previousThreadIdRef.current = threadId;
      previousMessageCountRef.current = count;
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
    } else if (count > previousMessageCountRef.current) {
      previousMessageCountRef.current = count;
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    } else {
      previousMessageCountRef.current = count;
    }
  }, [activeThreadId, messages.length]);

  const onNewThread = async () => {
    if (!backendMode) return;
    try {
      setError(null);
      const created = await createThread('New Conversation');
      const item = { id: created.id, title: created.title, updatedLabel: created.updatedLabel ?? '' };
      setThreads((prev) => [item, ...prev.filter((t) => t.id !== item.id)]);
      setActiveThreadId(item.id);
      setMessages([]);
      setDrawerOpen(false);
    } catch (e) {
      setError(getErrorMessage(e, 'Unable to create conversation.'));
    }
  };

  const onDeleteThread = async (threadId: string) => {
    if (!backendMode) return;
    try {
      setError(null);
      await deleteThread(threadId);
      const remaining = threads.filter((t) => t.id !== threadId);
      setThreads(remaining);
      if (activeThreadId === threadId) {
        const nextId = remaining[0]?.id ?? null;
        setActiveThreadId(nextId);
        setMessages([]);
        if (!nextId) await onNewThread();
      }
    } catch (e) {
      setError(getErrorMessage(e, 'Unable to delete conversation.'));
    }
  };

  const sendPrompt = useCallback(async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || busyRef.current || !activeThreadId || !backendMode) return;
    busyRef.current = true;
    setSending(true);
    setError(null);
    const optimistic: AssistantMessage = { id: `tmp-${Date.now()}`, role: 'user', text: trimmed, timestampLabel: 'Sending?' };
    setMessages((prev) => [...prev, optimistic]);
    setDraft('');
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const res = await sendThreadMessage(activeThreadId, { message: trimmed });
      setMessages((prev) => {
        const withoutTmp = prev.filter((m) => m.id !== optimistic.id);
        return [...withoutTmp, mapMessage(res.userMessage), mapMessage(res.assistantMessage)];
      });
      setResponding(true);
      if (respondingTimerRef.current) clearTimeout(respondingTimerRef.current);
      respondingTimerRef.current = setTimeout(() => setResponding(false), 2200);
      await loadThreads(activeThreadId);
    } catch (e) {
      // The user message may have been saved server-side before the provider failed;
      // reload persisted truth from the backend. Both loaders clear transient errors,
      // so surface the explicit send failure only after they finish.
      const failureMessage = getErrorMessage(e, 'Unable to send message.');
      await loadMessages(activeThreadId);
      await loadThreads(activeThreadId);
      setError(failureMessage);
    } finally {
      setSending(false);
      busyRef.current = false;
    }
  }, [activeThreadId, backendMode, loadMessages, loadThreads]);

  const onComposerSend = () => { void sendPrompt(draft); };

  const header = (
    <View style={styles.headerRow}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>M1 ? AI ASSISTANT</Text>
        <Text style={[type.headlineLarge, { color: colors.onSurface }]} numberOfLines={1}>{activeThread?.title || 'Assistant'}</Text>
      </View>
      <GlassIconButton accessibilityLabel="Conversations" onPress={() => setDrawerOpen(true)} icon={<History size={19} color={colors.onSurface} strokeWidth={2} />} />
      <GlassIconButton accessibilityLabel="New conversation" onPress={() => { void onNewThread(); }} icon={<MessageSquarePlus size={19} color={colors.onSurface} strokeWidth={2} />} />
      <GlassIconButton accessibilityLabel="Assistant preferences" onPress={() => setPrefsOpen(true)} icon={<SlidersHorizontal size={19} color={colors.onSurface} strokeWidth={2} />} />
    </View>
  );

  return (
    <Screen scroll={false} bottomInset={layout.contentBottomInset + spacing.md} style={styles.screenContent}>
      {header}

      <LiquidGlassCard padding={spacing.lg} radius={radii.extraLarge} style={styles.heroCard}>
        <View style={styles.heroRow}>
          <AiOrb3D state={orbState} size={110} />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text style={[type.titleMedium, { color: colors.onSurface }]}>AI Command Center</Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>{orbHint}</Text>
            <View style={styles.metaRow}>
              <GlassPillBadge label={backendMode ? 'BACKEND' : 'LOCAL MODE'} tone={backendMode ? 'success' : 'warning'} />
              <GlassPillBadge label={toneShortLabel.toUpperCase()} tone="default" />
            </View>
          </View>
        </View>
      </LiquidGlassCard>

      {!backendMode ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
            <AlertCircle size={18} color={colors.warning} />
            <Text style={[type.bodySmall, { color: colors.mutedText, flex: 1 }]}>Assistant backend integration requires backend auth mode. Sign in with a backend account.</Text>
          </View>
        </LiquidGlassCard>
      ) : null}

      {error ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
            <AlertCircle size={18} color={colors.error} />
            <Text style={[type.bodySmall, { color: colors.error, flex: 1 }]} numberOfLines={4}>{error}</Text>
            <GlassChip label="Retry" selected={false} onPress={() => { if (activeThreadId) void loadMessages(activeThreadId); else void loadThreads(); }} />
          </View>
        </LiquidGlassCard>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.messagesContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {loadingThreads || loadingMessages ? (
            <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>Loading conversation?</Text>
            </LiquidGlassCard>
          ) : null}

          {!loadingMessages && messages.length === 0 ? (
            <View style={{ gap: spacing.md }}>
              <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Start a real conversation</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: 4 }]}>Messages are stored in your backend account. If the AI provider is not configured, the server will return an explicit error (no fake reply).</Text>
              </LiquidGlassCard>
              <View style={styles.promptWrap}>
                {ASSISTANT_STARTER_PROMPTS.map((prompt) => (
                  <GlassChip key={prompt} label={prompt} selected={false} onPress={() => setDraft(prompt)} />
                ))}
              </View>
            </View>
          ) : null}

          {messages.map((message) => (
            <AssistantMessageBubble
              key={message.id}
              message={message}
              text={message.text}
              streaming={false}
              thinking={false}
              proposalStatus="pending"
              proposalAuto={false}
              onFollowUp={(followUp) => setDraft(followUp)}
              interactionsDisabled={sending}
            />
          ))}

          {sending ? (
            <AssistantMessageBubble
              key="sending"
              message={{ id: 'sending', role: 'assistant', text: '', timestampLabel: '' }}
              text=""
              streaming={false}
              thinking={true}
              interactionsDisabled={true}
            />
          ) : null}
        </ScrollView>

        <LiquidGlassCard padding={spacing.sm} radius={radii.extraLarge} style={styles.composerCard}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={backendMode ? 'Message your assistant?' : 'Sign in to backend mode'}
            placeholderTextColor={colors.mutedText}
            multiline
            editable={backendMode && !sending}
            style={[styles.input, { color: colors.onSurface }, webInputFocusReset]}
            accessibilityLabel="Assistant message"
          />
          <View style={styles.composerActions}>
            <Text style={[type.labelSmall, { color: colors.mutedText }]}>{backendMode ? 'Backend persisted' : 'Unavailable'}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={!canSend}
              onPress={onComposerSend}
              style={[styles.sendButton, { backgroundColor: canSend ? colors.primary : withAlpha(colors.mutedText, 0.18) }]}
            >
              <SendHorizontal size={18} color={canSend ? colors.onPrimary : colors.mutedText} strokeWidth={2} />
            </Pressable>
          </View>
        </LiquidGlassCard>
      </KeyboardAvoidingView>

      <ThreadDrawer
        visible={drawerOpen}
        threads={threads.map((t) => ({ id: t.id, title: t.title, updatedLabel: t.updatedLabel, messages: messages.filter(m => activeThreadId===t.id).map(m=>({id:m.id, role:m.role, text:m.text, timestampLabel:m.timestampLabel})) } as any))}
        activeThreadId={activeThreadId ?? ''}
        onClose={() => setDrawerOpen(false)}
        onSelectThread={(id) => { setActiveThreadId(id); setDrawerOpen(false); }}
        onNewThread={() => { void onNewThread(); }}
        onDeleteThread={(id) => { void onDeleteThread(id); }}
      />

      <AssistantPreferencesSheet
        visible={prefsOpen}
        tone={assistantTone}
        autoConfirmLowRisk={false}
        onClose={() => setPrefsOpen(false)}
        onToneChange={(id) => setAssistantTone(id)}
        onAutoConfirmChange={() => {}}
      />

      <QuickCommandSheet visible={quickOpen} onClose={() => setQuickOpen(false)} onSelectPrompt={(p) => { setDraft(p); setQuickOpen(false); }} onOpenAssistant={() => setQuickOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: { flex: 1, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  eyebrow: { ...type.labelSmall, letterSpacing: 1 },
  heroCard: {},
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  metaRow: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 },
  messagesContent: { paddingVertical: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg },
  promptWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  composerCard: { gap: spacing.sm },
  input: { minHeight: 52, maxHeight: 140, ...type.bodyMedium, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  composerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  sendButton: { width: 42, height: 42, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
});
