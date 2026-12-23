import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Bell from 'lucide-react-native/dist/esm/icons/bell.mjs';
import CheckCheck from 'lucide-react-native/dist/esm/icons/check-check.mjs';
import ExternalLink from 'lucide-react-native/dist/esm/icons/external-link.mjs';
import RefreshCw from 'lucide-react-native/dist/esm/icons/refresh-cw.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import Undo2 from 'lucide-react-native/dist/esm/icons/undo-2.mjs';

import { GlassChip, GlassIconButton, GlassPillBadge, LiquidGlassCard } from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { getErrorMessage } from '@/api/errors';
import {
  getActiveNotificationRecords,
  getUnreadNotificationCount,
  getUnreadNotificationRecords,
  summarizeMarkReadBatch,
  type ActivityRecord,
  type NotificationRecord,
} from '@/repositories/activity-repository';
import {
  useActivityHistoryQuery,
  useNotificationActions,
  useNotificationsQuery,
} from '@/hooks/use-activity-data';
import { radii, spacing, type } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type TimelineView = 'log' | 'notifications';

const EMPTY_ACTIVITY: ActivityRecord[] = [];
const EMPTY_NOTIFICATIONS: NotificationRecord[] = [];

const MODULE_LABELS: Record<string, string> = {
  M1: 'AI Assistant',
  M2: 'Finance',
  M3: 'Productivity',
  M4: 'Study',
  M5: 'Career',
  M6: 'Workspace',
  M7: 'Automation',
};

function formatWhen(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

function moduleTone(moduleCode: string) {
  switch (moduleCode) {
    case 'M2': return 'success' as const;
    case 'M3': return 'warning' as const;
    case 'M4': return 'accent' as const;
    case 'M5': return 'default' as const;
    case 'M7': return 'warning' as const;
    default: return 'accent' as const;
  }
}

interface ActionFeedback {
  kind: 'partial' | 'error';
  message: string;
  retryUnread: boolean;
}

export default function ActivityScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const viewParam = Array.isArray(params.view) ? params.view[0] : params.view;
  const [view, setView] = useState<TimelineView>(viewParam === 'notifications' ? 'notifications' : 'log');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<ActionFeedback | null>(null);
  const mounted = useRef(true);
  const mutationInFlight = useRef(false);

  const activityQuery = useActivityHistoryQuery();
  const notificationsQuery = useNotificationsQuery();
  const notificationActions = useNotificationActions();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (viewParam === 'notifications' || viewParam === 'log') setView(viewParam);
  }, [viewParam]);

  const activity = activityQuery.data ?? EMPTY_ACTIVITY;
  const notifications = notificationsQuery.data ?? EMPTY_NOTIFICATIONS;
  const activeNotifications = useMemo(
    () => getActiveNotificationRecords(notifications),
    [notifications],
  );
  const unreadCount = useMemo(
    () => getUnreadNotificationCount(notifications),
    [notifications],
  );

  const loading = view === 'log' ? activityQuery.isLoading : notificationsQuery.isLoading;
  const refreshing = activityQuery.isRefetching || notificationsQuery.isRefetching;
  const currentViewError = view === 'log' ? activityQuery.error : notificationsQuery.error;
  const loadErrorMessage = currentViewError
    ? getErrorMessage(
        currentViewError,
        view === 'log'
          ? 'Unable to load activity right now.'
          : 'Unable to load notifications right now.',
      )
    : null;
  const currentViewHasError = Boolean(currentViewError);

  const retryFailedLoads = () => {
    if (activityQuery.isError) void activityQuery.refetch();
    if (notificationsQuery.isError) void notificationsQuery.refetch();
  };

  const refreshAll = () => {
    if (mutationInFlight.current) return;
    setActionFeedback(null);
    void Promise.all([activityQuery.refetch(), notificationsQuery.refetch()]);
  };

  const onMarkRead = async (id: string, read: boolean) => {
    if (mutationInFlight.current) return;
    mutationInFlight.current = true;
    setBusyId(id);
    try {
      await notificationActions.markRead(id, read);
      if (mounted.current) setActionFeedback(null);
    } catch (e) {
      if (mounted.current) {
        setActionFeedback({
          kind: 'error',
          message: getErrorMessage(e, 'Unable to update notification.'),
          retryUnread: false,
        });
      }
    } finally {
      mutationInFlight.current = false;
      if (mounted.current) setBusyId(null);
    }
  };

  const onMarkAllRead = async () => {
    if (mutationInFlight.current) return;
    const unreadIds = getUnreadNotificationRecords(notificationsQuery.data ?? []).map(
      (notification) => notification.id,
    );
    if (unreadIds.length === 0) {
      setActionFeedback(null);
      return;
    }
    mutationInFlight.current = true;
    setBusyId('all');
    setActionFeedback(null);
    try {
      const outcome = await notificationActions.markAllRead(unreadIds);
      const summary = summarizeMarkReadBatch(outcome);
      if (mounted.current) {
        if (summary.kind === 'success') {
          setActionFeedback(null);
        } else {
          setActionFeedback({
            kind: summary.kind === 'partial' ? 'partial' : 'error',
            message: summary.message ?? 'Unable to mark notifications as read.',
            retryUnread: true,
          });
        }
      }
    } catch (e) {
      if (mounted.current) {
        setActionFeedback({
          kind: 'error',
          message: getErrorMessage(e, 'Unable to mark notifications as read.'),
          retryUnread: true,
        });
      }
    } finally {
      mutationInFlight.current = false;
      if (mounted.current) setBusyId(null);
    }
  };

  const onDismiss = async (id: string) => {
    if (mutationInFlight.current) return;
    mutationInFlight.current = true;
    setBusyId(id);
    try {
      await notificationActions.dismiss(id);
      if (mounted.current) setActionFeedback(null);
    } catch (e) {
      if (mounted.current) {
        setActionFeedback({
          kind: 'error',
          message: getErrorMessage(e, 'Unable to dismiss notification.'),
          retryUnread: false,
        });
      }
    } finally {
      mutationInFlight.current = false;
      if (mounted.current) setBusyId(null);
    }
  };

  const onOpenRoute = (route: string) => {
    if (!route) return;
    router.push(route as any);
  };

  const banner: ActionFeedback | null =
    actionFeedback ??
    (loadErrorMessage
      ? { kind: 'error', message: loadErrorMessage, retryUnread: false }
      : null);

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[type.headlineMedium, { color: colors.onSurface }]}>Activity</Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]}>Backend-synced history and notifications for your account.</Text>
        </View>
        <GlassIconButton accessibilityLabel="Refresh activity" onPress={refreshAll} icon={<RefreshCw size={18} color={colors.onSurface} strokeWidth={2} />} />
      </View>

      <View style={styles.tabs}>
        <GlassChip label="Activity Log" selected={view === 'log'} onPress={() => setView('log')} />
        <GlassChip label={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`} selected={view === 'notifications'} onPress={() => setView('notifications')} />
      </View>

      {banner ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium} style={{ marginBottom: spacing.sm }}>
          <Text style={[type.bodySmall, { color: banner.kind === 'partial' ? colors.warning : colors.error }]}>
            {banner.message}
          </Text>
          {banner.retryUnread && unreadCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              disabled={busyId !== null}
              onPress={() => { void onMarkAllRead(); }}
              style={{ marginTop: 8 }}
            >
              <Text style={[type.labelMedium, { color: colors.primary }]}>
                Retry remaining ({unreadCount})
              </Text>
            </Pressable>
          ) : !banner.retryUnread && loadErrorMessage ? (
            <Pressable accessibilityRole="button" onPress={retryFailedLoads} style={{ marginTop: 8 }}>
              <Text style={[type.labelMedium, { color: colors.primary }]}>Retry</Text>
            </Pressable>
          ) : null}
        </LiquidGlassCard>
      ) : null}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: spacing.xl, gap: spacing.sm }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshAll} tintColor={colors.primary} />}
      >
        {loading ? (
          <LiquidGlassCard padding={spacing.lg} radius={radii.medium}><Text style={[type.bodyMedium, { color: colors.mutedText }]}>Loadingâ€¦</Text></LiquidGlassCard>
        ) : null}

        {!loading && !currentViewHasError && view === 'log' ? (
          activity.length === 0 ? (
            <LiquidGlassCard padding={spacing.lg} radius={radii.medium}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>No activity yet</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: 4 }]}>Activity appears here when backend operations are recorded.</Text>
            </LiquidGlassCard>
          ) : (
            activity.map((item) => (
              <LiquidGlassCard key={item.id} padding={spacing.md} radius={radii.medium}>
                <View style={styles.rowTop}>
                  <GlassPillBadge label={item.moduleLabel || MODULE_LABELS[item.moduleCode] || item.moduleCode || 'Module'} tone={moduleTone(item.moduleCode)} />
                  <Text style={[type.labelSmall, { color: colors.mutedText }]}>{formatWhen(item.createdAt)}</Text>
                </View>
                <Text style={[type.titleSmall, { color: colors.onSurface, marginTop: 6 }]}>{item.title}</Text>
                {item.detail ? <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: 4 }]}>{item.detail}</Text> : null}
              </LiquidGlassCard>
            ))
          )
        ) : null}

        {!loading && !currentViewHasError && view === 'notifications' ? (
          <>
            <View style={styles.notifActions}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>{activeNotifications.length} notification{activeNotifications.length === 1 ? '' : 's'}{unreadCount > 0 ? `, ${unreadCount} unread` : ''}</Text>
              <Pressable accessibilityRole="button" disabled={busyId !== null || unreadCount === 0} onPress={() => { void onMarkAllRead(); }}>
                <Text style={[type.labelMedium, { color: unreadCount === 0 || busyId !== null ? colors.mutedText : colors.primary }]}>
                  {busyId === 'all'
                    ? 'Marking readâ€¦'
                    : actionFeedback?.kind === 'partial' && unreadCount > 0
                      ? `Retry remaining (${unreadCount})`
                      : 'Mark all read'}
                </Text>
              </Pressable>
            </View>
            {activeNotifications.length === 0 ? (
              <LiquidGlassCard padding={spacing.lg} radius={radii.medium}>
                <View style={{ alignItems: 'flex-start', gap: 8 }}>
                  <Bell size={20} color={colors.mutedText} />
                  <Text style={[type.titleSmall, { color: colors.onSurface }]}>No notifications</Text>
                  <Text style={[type.bodySmall, { color: colors.mutedText }]}>Youâ€™re all caught up. Backend notifications will appear here.</Text>
                </View>
              </LiquidGlassCard>
            ) : (
              activeNotifications.map((n) => (
                <LiquidGlassCard key={n.id} padding={spacing.md} radius={radii.medium} style={{ opacity: n.read ? 0.88 : 1 }}>
                  <View style={styles.rowTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      {!n.read ? <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} /> : null}
                      <Text style={[type.titleSmall, { color: colors.onSurface, flex: 1 }]} numberOfLines={2}>{n.title}</Text>
                    </View>
                    <Text style={[type.labelSmall, { color: colors.mutedText }]}>{n.timeLabel || ''}</Text>
                  </View>
                  {n.body ? <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: 6 }]}>{n.body}</Text> : null}
                  <View style={styles.notifFooter}>
                    <GlassPillBadge label={MODULE_LABELS[n.moduleCode] || n.moduleCode || 'Module'} tone={moduleTone(n.moduleCode)} />
                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                      {n.route ? (
                        <Pressable accessibilityRole="button" onPress={() => onOpenRoute(n.route)} style={styles.iconAction}>
                          <ExternalLink size={15} color={colors.primary} />
                          <Text style={[type.labelSmall, { color: colors.primary }]}>Open</Text>
                        </Pressable>
                      ) : null}
                      <Pressable accessibilityRole="button" disabled={busyId !== null} onPress={() => { void onMarkRead(n.id, !n.read); }} style={styles.iconAction}>
                        {n.read ? <Undo2 size={15} color={colors.mutedText} /> : <CheckCheck size={15} color={colors.primary} />}
                        <Text style={[type.labelSmall, { color: n.read ? colors.mutedText : colors.primary }]}>{n.read ? 'Mark unread' : 'Mark read'}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" disabled={busyId !== null} onPress={() => { void onDismiss(n.id); }} style={styles.iconAction}>
                        <Trash2 size={15} color={colors.error} />
                        <Text style={[type.labelSmall, { color: colors.error }]}>Dismiss</Text>
                      </Pressable>
                    </View>
                  </View>
                </LiquidGlassCard>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.md },
  tabs: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, flexWrap: 'wrap' },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  notifActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  notifFooter: { marginTop: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unreadDot: { width: 8, height: 8, borderRadius: radii.pill, marginTop: 6 },
});
