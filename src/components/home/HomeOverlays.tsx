import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  ChevronRight,
  Search,
  ShieldCheck,
  Trash2,
  Undo2,
  X,
} from 'lucide-react-native';

import {
  GlassChip,
  GlassIconButton,
  GlassPillBadge,
  GlassSearchField,
  LiquidGlassCard,
} from '@/components/glass';
import { MODULE_BY_ID, MODULE_ORDER, MODULES } from '@/data/mock-data';
import { buildSearchEntries, SEARCH_MODULE_FILTERS, type SearchModuleFilter } from '@/lib/search';
import {
  getActiveNotifications,
  getUnreadNotificationCount,
  isNotificationUnread,
  useWorkspaceStore,
} from '@/state/workspace-store';
import { fontFamily, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { getSessionMode } from '@/services/session';
import { useSyncStore } from '@/state/sync-store';

export interface HomeOverlayProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Compact cross-module search overlay opened from the Home header.
 * Reads live workspace state and deep-links to the matching module.
 */
export function HomeSearchOverlay({ visible, onClose }: HomeOverlayProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const assistantThreads = useWorkspaceStore((state) => state.assistantThreads);
  const productivityTasks = useWorkspaceStore((state) => state.productivityTasks);
  const productivityReminders = useWorkspaceStore((state) => state.productivityReminders);
  const productivityRoutines = useWorkspaceStore((state) => state.productivityRoutines);
  const productivityNotes = useWorkspaceStore((state) => state.productivityNotes);
  const productivityGoals = useWorkspaceStore((state) => state.productivityGoals);
  const studyCourses = useWorkspaceStore((state) => state.studyCourses);
  const studyAssignments = useWorkspaceStore((state) => state.studyAssignments);
  const studyExams = useWorkspaceStore((state) => state.studyExams);
  const studyStudyBlocks = useWorkspaceStore((state) => state.studyStudyBlocks);
  const financeTransactions = useWorkspaceStore((state) => state.financeTransactions);
  const financeBudgets = useWorkspaceStore((state) => state.financeBudgets);
  const financeGoals = useWorkspaceStore((state) => state.financeGoals);
  const careerGoals = useWorkspaceStore((state) => state.careerGoals);
  const careerSkills = useWorkspaceStore((state) => state.careerSkills);
  const careerRoadmap = useWorkspaceStore((state) => state.careerRoadmap);
  const careerProjects = useWorkspaceStore((state) => state.careerProjects);
  const careerApplications = useWorkspaceStore((state) => state.careerApplications);
  const workspaceFolders = useWorkspaceStore((state) => state.workspaceFolders);
  const workspaceDocuments = useWorkspaceStore((state) => state.workspaceDocuments);
  const automationWorkflows = useWorkspaceStore((state) => state.automationWorkflows);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchModuleFilter>('all');
  const backendMode = getSessionMode() === 'backend';
  const searchSyncStatus = useSyncStore((st) => st.status);
  const searchHydrated = useSyncStore((st) => st.hydrated);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setFilter('all');
    }
  }, [visible]);

  const trimmed = query.trim().toLowerCase();

  const searchEntries = useMemo(
    () =>
      buildSearchEntries({
        assistantThreads,
        productivityTasks,
        productivityReminders,
        productivityRoutines,
        productivityNotes,
        productivityGoals,
        studyCourses,
        studyAssignments,
        studyExams,
        studyStudyBlocks,
        financeTransactions,
        financeBudgets,
        financeGoals,
        careerGoals,
        careerSkills,
        careerRoadmap,
        careerProjects,
        careerApplications,
        workspaceDocuments,
        workspaceFolders,
        automationWorkflows,
      }),
    [
      assistantThreads,
      automationWorkflows,
      careerApplications,
      careerGoals,
      careerProjects,
      careerRoadmap,
      careerSkills,
      financeBudgets,
      financeGoals,
      financeTransactions,
      productivityGoals,
      productivityNotes,
      productivityReminders,
      productivityRoutines,
      productivityTasks,
      studyAssignments,
      studyCourses,
      studyExams,
      studyStudyBlocks,
      workspaceDocuments,
      workspaceFolders,
    ],
  );

  const results = useMemo(() => {
    if (!trimmed) return [];
    return searchEntries
      .filter((entry) => (filter === 'all' ? true : entry.module === filter))
      .filter((entry) =>
        `${entry.title} ${entry.subtitle} ${entry.code} ${entry.keywords}`
          .toLowerCase()
          .includes(trimmed),
      )
      .slice(0, 30);
  }, [filter, searchEntries, trimmed]);

  const groups = useMemo(() => {
    return MODULE_ORDER.map((moduleId) => ({
      module: MODULE_BY_ID[moduleId],
      entries: results.filter((entry) => entry.module === moduleId),
    })).filter((group) => group.entries.length > 0);
  }, [results]);

  const openResult = (route: string) => {
    onClose();
    router.push(route);
  };

  const listMaxHeight = Math.max(220, Math.min(height * 0.52, 460));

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
          accessibilityLabel="Dismiss search"
        />
        <View
          style={[styles.searchWrap, { paddingTop: insets.top + spacing.md }]}
          pointerEvents="box-none"
        >
          <View style={styles.panelLimit}>
            <LiquidGlassCard radius={radii.extraLarge} padding={spacing.lg} elevated>
              <View style={styles.overlayHeader}>
                <View
                  style={[
                    styles.overlayIcon,
                    {
                      backgroundColor: colors.primaryContainer,
                      borderColor: glass.border,
                    },
                  ]}
                >
                  <Search size={18} color={colors.primary} strokeWidth={2.1} />
                </View>
                <View style={styles.overlayTitle}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>GLOBAL SEARCH</Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    Find anything in your OS
                  </Text>
                </View>
                <GlassIconButton
                  accessibilityLabel="Close search"
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <View style={styles.searchFieldWrap}>
                <GlassSearchField
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search tasks, courses, files, rules…"
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
                style={styles.filterScroll}
              >
                {SEARCH_MODULE_FILTERS.map((option) => (
                  <GlassChip
                    key={option.value}
                    label={option.label}
                    compact
                    selected={filter === option.value}
                    tone={filter === option.value ? 'accent' : 'default'}
                    onPress={() => setFilter(option.value)}
                  />
                ))}
              </ScrollView>

              <ScrollView
                style={{ maxHeight: listMaxHeight }}
                contentContainerStyle={styles.resultsContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {!trimmed ? (
                  <>
                    <Text style={[styles.groupLabel, { color: colors.mutedText }]}>
                      JUMP TO A MODULE
                    </Text>
                    <View style={styles.shortcutWrap}>
                      {MODULES.map((module) => (
                        <GlassChip
                          key={module.id}
                          label={`${module.code} · ${module.name}`}
                          tone="accent"
                          onPress={() => openResult(module.route)}
                        />
                      ))}
                    </View>
                    <Text style={[type.bodySmall, styles.helperText, { color: colors.mutedText }]}>
                      Search across all seven modules from one place.
                    </Text>
                  </>
                ) : results.length === 0 ? (
                  <View
                    style={[
                      styles.emptyState,
                      {
                        borderColor: glass.border,
                        backgroundColor: withAlpha(colors.primary, isDark ? 0.1 : 0.05),
                      },
                    ]}
                  >
                    <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                      {backendMode && !searchHydrated && (searchSyncStatus === 'loading' || searchSyncStatus === 'syncing')
                        ? 'Syncing your data from the backend. Search will include records as they load.'
                        : `No matches for “${query.trim()}”`}
                    </Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                      Try a different keyword, or switch the module filter to “All”.
                    </Text>
                  </View>
                ) : (
                  groups.map((group) => (
                    <View key={group.module.id} style={styles.group}>
                      <View style={styles.groupHeader}>
                        <Text style={[styles.groupLabel, { color: colors.mutedText }]}>
                          {group.module.code} · {group.module.name.toUpperCase()}
                        </Text>
                        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                          {group.entries.length}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.groupCard,
                          { borderColor: glass.border, backgroundColor: glass.fill },
                        ]}
                      >
                        {group.entries.map((entry, index) => (
                          <Pressable
                            key={entry.id}
                            onPress={() => openResult(entry.route)}
                            accessibilityRole="button"
                            accessibilityLabel={`${entry.title}, ${group.module.fullName}`}
                            style={({ pressed }) => [
                              styles.resultRow,
                              index > 0 && {
                                borderTopWidth: StyleSheet.hairlineWidth,
                                borderTopColor: colors.borderSubtle,
                              },
                              pressed && { opacity: 0.7 },
                            ]}
                          >
                            <View style={styles.resultCopy}>
                              <Text
                                style={[type.titleSmall, { color: colors.onSurface }]}
                                numberOfLines={1}
                              >
                                {entry.title}
                              </Text>
                              <Text
                                style={[type.bodySmall, { color: colors.mutedText }]}
                                numberOfLines={1}
                              >
                                {entry.subtitle}
                              </Text>
                            </View>
                            <ChevronRight size={16} color={colors.mutedText} strokeWidth={2} />
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            </LiquidGlassCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Notifications sheet opened from the Home bell. Unread state and "mark all
 * read" persist locally through the workspace store.
 */
export function HomeNotificationsOverlay({ visible, onClose }: HomeOverlayProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const readIds = useWorkspaceStore((state) => state.readNotificationIds);
  const dismissedIds = useWorkspaceStore((state) => state.dismissedNotificationIds);
  const markNotificationRead = useWorkspaceStore((state) => state.markNotificationRead);
  const markAllNotificationsRead = useWorkspaceStore((state) => state.markAllNotificationsRead);
  const dismissNotification = useWorkspaceStore((state) => state.dismissNotification);
  const restoreNotification = useWorkspaceStore((state) => state.restoreNotification);

  const [dismissedNotice, setDismissedNotice] = useState<{ id: string; title: string } | null>(
    null,
  );
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unreadCount = getUnreadNotificationCount(readIds, dismissedIds);
  const notifications = getActiveNotifications(dismissedIds);

  useEffect(() => {
    if (visible) return;
    setDismissedNotice(null);
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, [visible]);

  useEffect(
    () => () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    },
    [],
  );

  const openNotification = (id: string, route: string) => {
    markNotificationRead(id);
    onClose();
    router.push(route);
  };

  const handleDismiss = useCallback(
    (notification: { id: string; title: string }) => {
      dismissNotification(notification.id);
      setDismissedNotice({ id: notification.id, title: notification.title });
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = setTimeout(() => {
        setDismissedNotice(null);
        dismissTimerRef.current = null;
      }, 5000);
    },
    [dismissNotification],
  );

  const handleUndoDismiss = useCallback(() => {
    if (!dismissedNotice) return;
    restoreNotification(dismissedNotice.id);
    setDismissedNotice(null);
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, [dismissedNotice, restoreNotification]);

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
          accessibilityLabel="Dismiss notifications"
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
              <View style={styles.overlayHeader}>
                <View
                  style={[
                    styles.overlayIcon,
                    {
                      backgroundColor: colors.primaryContainer,
                      borderColor: glass.border,
                    },
                  ]}
                >
                  <Bell size={18} color={colors.primary} strokeWidth={2.1} />
                </View>
                <View style={styles.overlayTitle}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>NOTIFICATIONS</Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    {unreadCount > 0 ? `${unreadCount} new alert${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
                  </Text>
                </View>
                <GlassIconButton
                  accessibilityLabel="Close notifications"
                  onPress={onClose}
                  size={38}
                  icon={<X size={17} color={colors.onSurface} strokeWidth={2} />}
                />
              </View>

              <View style={styles.notifMetaRow}>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {notifications.length} alert{notifications.length === 1 ? '' : 's'} · proactive
                  briefing
                </Text>
                <Pressable
                  onPress={markAllNotificationsRead}
                  disabled={unreadCount === 0}
                  accessibilityRole="button"
                  accessibilityLabel="Mark all notifications read"
                  accessibilityState={{ disabled: unreadCount === 0 }}
                  style={({ pressed }) => [
                    styles.notifTextButton,
                    pressed && { opacity: 0.65 },
                    unreadCount === 0 && { opacity: 0.4 },
                  ]}
                >
                  <Text style={[type.labelMedium, { color: colors.primary }]}>Mark all read</Text>
                </Pressable>
              </View>

              {dismissedNotice ? (
                <View
                  style={[
                    styles.notifUndoRow,
                    {
                      borderColor: withAlpha(colors.primary, 0.4),
                      backgroundColor: withAlpha(colors.primary, isDark ? 0.14 : 0.07),
                    },
                  ]}
                  accessibilityLiveRegion="polite"
                >
                  <Text
                    style={[type.bodySmall, styles.notifUndoText, { color: colors.onSurface }]}
                    numberOfLines={2}
                  >
                    Dismissed “{dismissedNotice.title}”
                  </Text>
                  <Pressable
                    onPress={handleUndoDismiss}
                    accessibilityRole="button"
                    accessibilityLabel="Undo dismiss notification"
                    style={({ pressed }) => [
                      styles.notifUndoButton,
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    <Undo2 size={13} color={colors.primary} strokeWidth={2.2} />
                    <Text style={[type.labelMedium, { color: colors.primary }]}>Undo</Text>
                  </Pressable>
                </View>
              ) : null}

              <ScrollView
                style={styles.notifList}
                contentContainerStyle={styles.notifListContent}
                showsVerticalScrollIndicator={false}
              >
                {notifications.map((notification) => {
                  const unread = isNotificationUnread(notification.id, readIds);
                  return (
                    <View
                      key={notification.id}
                      style={[
                        styles.notifRow,
                        {
                          borderColor: unread
                            ? withAlpha(colors.primary, 0.34)
                            : glass.border,
                          backgroundColor: unread
                            ? withAlpha(colors.primary, isDark ? 0.14 : 0.07)
                            : glass.fill,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => openNotification(notification.id, notification.route)}
                        accessibilityRole="button"
                        accessibilityLabel={`${unread ? 'Unread: ' : ''}${notification.title}`}
                        style={({ pressed }) => [
                          styles.notifMain,
                          pressed && { opacity: 0.75 },
                        ]}
                      >
                        <View style={styles.notifBadgeWrap}>
                          <View
                            style={[
                              styles.codeCircle,
                              {
                                backgroundColor: colors.primaryContainer,
                                borderColor: colors.borderSubtle,
                              },
                            ]}
                          >
                            <Text style={[styles.codeText, { color: colors.primary }]}>
                              {notification.code}
                            </Text>
                          </View>
                          {unread ? (
                            <View
                              style={[
                                styles.unreadDot,
                                { backgroundColor: colors.primary, borderColor: colors.surface },
                              ]}
                            />
                          ) : null}
                        </View>
                        <View style={styles.resultCopy}>
                          <Text
                            style={[type.titleSmall, { color: colors.onSurface }]}
                            numberOfLines={3}
                          >
                            {notification.title}
                          </Text>
                          <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                            {notification.body}
                          </Text>
                        </View>
                      </Pressable>
                      <View style={styles.notifRight}>
                        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                          {notification.time}
                        </Text>
                        <Pressable
                          onPress={() =>
                            handleDismiss({ id: notification.id, title: notification.title })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Dismiss notification: ${notification.title}`}
                          style={({ pressed }) => [
                            styles.notifTrash,
                            {
                              borderColor: withAlpha(colors.error, 0.3),
                              backgroundColor: withAlpha(colors.error, isDark ? 0.16 : 0.08),
                            },
                            pressed && { opacity: 0.6 },
                          ]}
                        >
                          <Trash2 size={15} color={colors.error} strokeWidth={2.1} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
                {notifications.length === 0 ? (
                  <Text style={[type.bodySmall, styles.notifEmpty, { color: colors.mutedText }]}>
                    No notifications left. Dismissed alerts stay hidden across restarts unless you
                    undo them.
                  </Text>
                ) : null}
              </ScrollView>

              <View style={styles.notifFooter}>
                <GlassChip
                  label="View activity"
                  tone="accent"
                  icon={<ShieldCheck size={13} color={colors.primary} strokeWidth={2.1} />}
                  onPress={() => {
                    onClose();
                    router.push('/activity');
                  }}
                />
                <GlassPillBadge label="LOCAL PREVIEW" tone="accent" />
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
    backgroundColor: 'rgba(4, 10, 18, 0.52)',
  },
  searchWrap: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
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
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  overlayIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTitle: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 11.5,
    lineHeight: 13,
    letterSpacing: 1.3,
  },
  searchFieldWrap: {
    marginTop: spacing.md,
  },
  filterScroll: {
    marginTop: spacing.sm,
    flexGrow: 0,
  },
  filterRow: {
    gap: 6,
    paddingRight: spacing.xs,
  },
  resultsContent: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
    gap: spacing.sm,
  },
  shortcutWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  group: {
    gap: 6,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  groupLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 11.5,
    lineHeight: 14,
    letterSpacing: 1.2,
  },
  groupCard: {
    borderRadius: radii.medium,
    borderWidth: 1,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: 50,
  },
  resultCopy: {
    flex: 1,
    gap: 1,
  },
  emptyState: {
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.md,
    gap: 4,
  },
  helperText: {
    paddingTop: 2,
  },
  notifMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  notifList: {
    maxHeight: 360,
  },
  notifListContent: {
    gap: spacing.xs,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs + 2,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: spacing.sm,
  },
  notifMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs + 2,
    minWidth: 0,
  },
  notifRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  notifTrash: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTextButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  notifUndoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  notifUndoText: {
    flex: 1,
  },
  notifUndoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 4,
    flexShrink: 0,
  },
  notifEmpty: {
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  notifBadgeWrap: {
    position: 'relative',
    paddingTop: 1,
  },
  codeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 11.5,
    lineHeight: 14,
  },
  unreadDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  notifFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
});


