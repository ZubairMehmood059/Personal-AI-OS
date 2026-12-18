import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Bell, Trash2, Undo2 } from 'lucide-react-native';

import {
  GlassChip,
  GlassPillBadge,
  GlassSegmentedControl,
  LiquidGlassCard,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { MODULES, type ModuleId } from '@/data/mock-data';
import { formatRelativeTime } from '@/lib/activity';
import {
  getActiveNotifications,
  getUnreadNotificationCount,
  isNotificationUnread,
  useWorkspaceStore,
} from '@/state/workspace-store';
import { fontFamily, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type TimelineView = 'log' | 'notifications';
type ModuleFilter = 'all' | ModuleId;

const FILTER_OPTIONS: readonly { value: ModuleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...MODULES.map((module) => ({ value: module.id as ModuleFilter, label: module.code })),
];

const FILTER_MODULE_NAME: Record<ModuleFilter, string> = {
  all: 'all modules',
  assistant: 'AI Assistant',
  finance: 'Personal Finance',
  productivity: 'Life & Productivity',
  study: 'Study & Education',
  career: 'Career & Growth',
  workspace: 'Digital Workspace',
  automation: 'Automation Engine',
};

function resolveInitialView(viewParam: string | undefined): TimelineView {
  return viewParam === 'notifications' ? 'notifications' : 'log';
}

export default function ActivityScreen() {
  const { colors, glass, isDark } = useTheme();
  const params = useLocalSearchParams<{ view?: string }>();
  const viewParam = Array.isArray(params.view) ? params.view[0] : params.view;

  const activityLog = useWorkspaceStore((state) => state.activityLog);
  const undoActivity = useWorkspaceStore((state) => state.undoActivity);
  const readIds = useWorkspaceStore((state) => state.readNotificationIds);
  const dismissedIds = useWorkspaceStore((state) => state.dismissedNotificationIds);
  const markNotificationRead = useWorkspaceStore((state) => state.markNotificationRead);
  const markAllNotificationsRead = useWorkspaceStore((state) => state.markAllNotificationsRead);
  const dismissNotification = useWorkspaceStore((state) => state.dismissNotification);
  const restoreNotification = useWorkspaceStore((state) => state.restoreNotification);

  const [view, setView] = useState<TimelineView>(() => resolveInitialView(viewParam));
  const [filter, setFilter] = useState<ModuleFilter>('all');
  const [now, setNow] = useState(() => Date.now());
  const [dismissedNotice, setDismissedNotice] = useState<{ id: string; title: string } | null>(
    null,
  );
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (viewParam === 'notifications' || viewParam === 'log') {
      setView(viewParam);
    }
  }, [viewParam]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(
    () => () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    },
    [],
  );

  const activeNotifications = useMemo(
    () => getActiveNotifications(dismissedIds),
    [dismissedIds],
  );
  const unreadCount = useMemo(
    () => getUnreadNotificationCount(readIds, dismissedIds),
    [readIds, dismissedIds],
  );

  const segmentOptions = useMemo(
    () => [
      { value: 'log' as const, label: 'Activity Log' },
      { value: 'notifications' as const, label: `Notifications (${unreadCount})` },
    ],
    [unreadCount],
  );

  const entries = useMemo(
    () =>
      filter === 'all'
        ? activityLog
        : activityLog.filter((entry) => entry.module === filter),
    [activityLog, filter],
  );

  const handleUndoActivity = useCallback(
    (entryId: string) => {
      undoActivity(entryId);
    },
    [undoActivity],
  );

  const handleDismissNotification = useCallback(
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

  const openNotification = useCallback(
    (id: string, route: string) => {
      markNotificationRead(id);
      router.push(route);
    },
    [markNotificationRead],
  );

  const isLogView = view === 'log';

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.header}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>SYSTEM TIMELINE</Text>
          <Text style={[type.displaySmall, { color: colors.onSurface }]}>
            {isLogView ? 'Activity History' : 'Notifications'}
          </Text>
        </View>
        {!isLogView ? (
          <Pressable
            onPress={markAllNotificationsRead}
            disabled={unreadCount === 0}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications read"
            accessibilityState={{ disabled: unreadCount === 0 }}
            hitSlop={10}
            style={({ pressed }) => [
              styles.markAllButton,
              pressed && { opacity: 0.65 },
              unreadCount === 0 && { opacity: 0.4 },
            ]}
          >
            <Text style={[type.labelLarge, { color: colors.primary }]}>Mark All Read</Text>
          </Pressable>
        ) : null}
      </View>

      <GlassSegmentedControl
        options={segmentOptions}
        value={view}
        onChange={setView}
        style={styles.segment}
      />

      {dismissedNotice ? (
        <LiquidGlassCard
          padding={spacing.sm}
          radius={radii.medium}
          elevated
          style={[styles.undoToast, { borderColor: withAlpha(colors.primary, 0.4) }]}
        >
          <View style={styles.undoToastRow} accessibilityLiveRegion="polite">
            <Text
              style={[type.bodySmall, styles.undoToastText, { color: colors.onSurface }]}
              numberOfLines={2}
            >
              Dismissed “{dismissedNotice.title}”
            </Text>
            <Pressable
              onPress={handleUndoDismiss}
              accessibilityRole="button"
              accessibilityLabel="Undo dismiss notification"
              hitSlop={8}
              style={({ pressed }) => [styles.inlineUndo, pressed && { opacity: 0.6 }]}
            >
              <Undo2 size={13} color={colors.primary} strokeWidth={2.2} />
              <Text style={[type.labelMedium, { color: colors.primary }]}>Undo</Text>
            </Pressable>
          </View>
        </LiquidGlassCard>
      ) : null}

      {isLogView ? (
        <ActivityLogView
          entries={entries}
          filter={filter}
          onFilterChange={setFilter}
          now={now}
          onUndo={handleUndoActivity}
        />
      ) : (
        <NotificationsView
          notifications={activeNotifications}
          readIds={readIds}
          unreadCount={unreadCount}
          onOpen={openNotification}
          onDismiss={handleDismissNotification}
        />
      )}
    </Screen>
  );
}

interface ActivityLogViewProps {
  entries: ReturnType<typeof useWorkspaceStore.getState>['activityLog'];
  filter: ModuleFilter;
  onFilterChange: (value: ModuleFilter) => void;
  now: number;
  onUndo: (entryId: string) => void;
}

function ActivityLogView({
  entries,
  filter,
  onFilterChange,
  now,
  onUndo,
}: ActivityLogViewProps) {
  const { colors, isDark } = useTheme();

  return (
    <View style={styles.section}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        accessibilityLabel="Filter activity by module"
      >
        {FILTER_OPTIONS.map((option) => (
          <GlassChip
            key={option.value}
            label={option.label}
            compact
            tone="accent"
            selected={filter === option.value}
            onPress={() => onFilterChange(option.value)}
          />
        ))}
      </ScrollView>

      <View style={styles.list}>
        {entries.map((entry) => {
          const undone = Boolean(entry.undoneAt);
          return (
            <LiquidGlassCard
              key={entry.id}
              padding={spacing.md}
              radius={radii.large}
              contentStyle={styles.activityContent}
            >
              <Pressable
                onPress={() => router.push(entry.route)}
                accessibilityRole="button"
                accessibilityLabel={`${entry.title}. ${entry.detail}. ${FILTER_MODULE_NAME[entry.module]}`}
                style={({ pressed }) => [styles.activityMain, pressed && { opacity: 0.75 }]}
              >
                <View
                  style={[
                    styles.codeCircle,
                    {
                      backgroundColor: colors.primaryContainer,
                      borderColor: withAlpha(colors.primary, 0.28),
                    },
                    undone && { opacity: 0.6 },
                  ]}
                >
                  <Text style={[styles.codeText, { color: colors.primary }]}>{entry.code}</Text>
                </View>
                <View style={styles.activityCopy}>
                  <Text
                    style={[
                      type.titleMedium,
                      { color: colors.onSurface },
                      undone && { textDecorationLine: 'line-through', opacity: 0.7 },
                    ]}
                  >
                    {entry.title}
                  </Text>
                  <Text
                    style={[type.bodySmall, { color: colors.mutedText }, undone && { opacity: 0.7 }]}
                  >
                    {entry.detail}
                  </Text>
                </View>
              </Pressable>

              <View style={styles.activityMeta}>
                <Text
                  style={[type.labelSmall, { color: colors.mutedText }]}
                  numberOfLines={1}
                  accessibilityLabel={`Occurred ${formatRelativeTime(entry.createdAt, now)}`}
                >
                  {formatRelativeTime(entry.createdAt, now)}
                </Text>
                {entry.undo && !undone ? (
                  <Pressable
                    onPress={() => onUndo(entry.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Undo ${entry.title}`}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.undoButton,
                      {
                        borderColor: withAlpha(colors.primary, 0.4),
                        backgroundColor: withAlpha(colors.primary, isDark ? 0.16 : 0.08),
                      },
                      pressed && { opacity: 0.65 },
                    ]}
                  >
                    <Undo2 size={12} color={colors.primary} strokeWidth={2.2} />
                    <Text style={[type.labelSmall, { color: colors.primary }]}>Undo</Text>
                  </Pressable>
                ) : undone ? (
                  <GlassPillBadge label="UNDONE" tone="default" />
                ) : null}
              </View>
            </LiquidGlassCard>
          );
        })}

        {entries.length === 0 ? (
          <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
            <View style={styles.emptyState}>
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
                ]}
              >
                <Bell size={20} color={colors.primary} strokeWidth={2} />
              </View>
              <Text style={[type.titleSmall, { color: colors.onSurface, textAlign: 'center' }]}>
                No activity for this module yet
              </Text>
              <Text style={[type.bodySmall, { color: colors.mutedText, textAlign: 'center' }]}>
                {filter === 'all'
                  ? 'Activity appears as soon as a task, transaction, study item or other change lands.'
                  : `Actions you take in ${FILTER_MODULE_NAME[filter]} will appear here.`}
              </Text>
            </View>
          </LiquidGlassCard>
        ) : null}
      </View>
    </View>
  );
}

interface NotificationsViewProps {
  notifications: ReturnType<typeof getActiveNotifications>;
  readIds: string[];
  unreadCount: number;
  onOpen: (id: string, route: string) => void;
  onDismiss: (notification: { id: string; title: string }) => void;
}

function NotificationsView({
  notifications,
  readIds,
  unreadCount,
  onOpen,
  onDismiss,
}: NotificationsViewProps) {
  const { colors, isDark } = useTheme();

  return (
    <View style={styles.section}>
      <View style={styles.notificationsMetaRow}>
        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
          {unreadCount > 0
            ? `${unreadCount} unread of ${notifications.length}`
            : `${notifications.length} notification${notifications.length === 1 ? '' : 's'} · all caught up`}
        </Text>
        <GlassPillBadge label="LOCAL PREVIEW" tone="accent" />
      </View>

      <View style={styles.list}>
        {notifications.map((notification) => {
          const unread = isNotificationUnread(notification.id, readIds);
          return (
            <LiquidGlassCard
              key={notification.id}
              padding={spacing.md}
              radius={radii.large}
              style={
                unread
                  ? { borderColor: withAlpha(colors.primary, isDark ? 0.5 : 0.42) }
                  : undefined
              }
              contentStyle={styles.notificationContent}
            >
              <View style={styles.notificationTopRow}>
                <View style={styles.notificationChips}>
                  <GlassPillBadge label={notification.code} tone="accent" />
                  {unread ? <GlassPillBadge label="NEW" tone="accent" /> : null}
                </View>
                <View style={styles.notificationTopRight}>
                  <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                    {notification.time}
                  </Text>
                  <Pressable
                    onPress={() =>
                      onDismiss({ id: notification.id, title: notification.title })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Dismiss notification: ${notification.title}`}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.trashButton,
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

              <Pressable
                onPress={() => onOpen(notification.id, notification.route)}
                accessibilityRole="button"
                accessibilityLabel={`${unread ? 'Unread: ' : ''}${notification.title}. ${notification.body}`}
                style={({ pressed }) => [styles.notificationBody, pressed && { opacity: 0.72 }]}
              >
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>
                  {notification.title}
                </Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {notification.body}
                </Text>
              </Pressable>
            </LiquidGlassCard>
          );
        })}

        {notifications.length === 0 ? (
          <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
            <View style={styles.emptyState}>
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
                ]}
              >
                <Bell size={20} color={colors.primary} strokeWidth={2} />
              </View>
              <Text style={[type.titleSmall, { color: colors.onSurface, textAlign: 'center' }]}>
                No notifications
              </Text>
              <Text style={[type.bodySmall, { color: colors.mutedText, textAlign: 'center' }]}>
                You're all caught up. Dismissed alerts stay hidden across restarts unless you undo
                them.
              </Text>
            </View>
          </LiquidGlassCard>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  header: { gap: 4, marginTop: spacing.xs, flex: 1 },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 11.5,
    lineHeight: 14,
    letterSpacing: 1.4,
  },
  markAllButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segment: {
    marginTop: spacing.md,
  },
  undoToast: {
    marginTop: spacing.sm,
  },
  undoToastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  undoToastText: {
    flex: 1,
  },
  inlineUndo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 6,
    flexShrink: 0,
  },
  section: {
    marginTop: spacing.md,
  },
  filterRow: {
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  list: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  activityContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  activityMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 0,
  },
  codeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 16,
  },
  activityCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  activityMeta: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    minWidth: 66,
  },
  undoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 44,
  },
  notificationsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notificationContent: {
    gap: spacing.sm,
  },
  notificationTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notificationChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notificationTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  trashButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBody: {
    gap: 3,
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
