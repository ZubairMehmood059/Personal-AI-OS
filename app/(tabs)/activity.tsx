import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bell, CheckCheck, Clock3, ExternalLink, RefreshCw, Trash2, Undo2 } from 'lucide-react-native';

import { GlassChip, GlassIconButton, GlassPillBadge, LiquidGlassCard } from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { useAuthStore } from '@/state/auth-store';
import { dismissNotificationApi, fetchActivity, fetchNotifications, setNotificationRead } from '@/api/activity';
import { getErrorMessage } from '@/api/errors';
import { fontFamily, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type TimelineView = 'log' | 'notifications';

type ActivityItem = {
  id: string;
  moduleCode: string;
  moduleLabel: string;
  title: string;
  detail: string;
  createdAt: string;
};

type NotificationItem = {
  id: string;
  code: string;
  title: string;
  body: string;
  moduleCode: string;
  route: string;
  timeLabel: string;
  read: boolean;
  dismissed: boolean;
};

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
    case 'M6': return 'default' as const;
    case 'M7': return 'warning' as const;
    default: return 'accent' as const;
  }
}

export default function ActivityScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.status === 'authenticated');
  const params = useLocalSearchParams<{ view?: string }>();
  const viewParam = Array.isArray(params.view) ? params.view[0] : params.view;
  const [view, setView] = useState<TimelineView>(viewParam === 'notifications' ? 'notifications' : 'log');
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { if (viewParam === 'notifications' || viewParam === 'log') setView(viewParam); }, [viewParam]);

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (!isAuthenticated) {
      setActivity([]); setNotifications([]); setError(null); return;
    }
    if (mode === 'refresh') setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const [a, n] = await Promise.all([fetchActivity(), fetchNotifications()]);
      if (!mounted.current) return;
      setActivity((a as any[]).map((x) => ({ id: String(x.id), moduleCode: String(x.moduleCode || ''), moduleLabel: String(x.moduleLabel || MODULE_LABELS[String(x.moduleCode)] || x.moduleCode || 'Module'), title: String(x.title || ''), detail: String(x.detail || ''), createdAt: String(x.createdAt || '') })));
      setNotifications((n as any[]).map((x) => ({ id: String(x.id), code: String(x.code || ''), title: String(x.title || ''), body: String(x.body || ''), moduleCode: String(x.moduleCode || ''), route: String(x.route || ''), timeLabel: String(x.timeLabel || ''), read: Boolean(x.read), dismissed: Boolean(x.dismissed) })));
    } catch (e) {
      if (!mounted.current) return;
      setError(getErrorMessage(e, 'Unable to load activity right now.'));
    } finally {
      if (mounted.current) { setLoading(false); setRefreshing(false); }
    }
  }, [isAuthenticated]);

  useEffect(() => { void load('initial'); }, [load]);

  const activeNotifications = useMemo(() => notifications.filter((n) => !n.dismissed), [notifications]);
  const unreadCount = useMemo(() => activeNotifications.filter((n) => !n.read).length, [activeNotifications]);

  const onMarkRead = async (id: string, read: boolean) => {
    setBusyId(id);
    try {
      const updated = await setNotificationRead(id, read);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: Boolean((updated as any).read), dismissed: Boolean((updated as any).dismissed) } : n));
    } catch (e) { setError(getErrorMessage(e, 'Unable to update notification.')); }
    finally { setBusyId(null); }
  };

  const onMarkAllRead = async () => {
    const unread = activeNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    setBusyId('all');
    try {
      await Promise.all(unread.map((n) => setNotificationRead(n.id, true)));
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (e) { setError(getErrorMessage(e, 'Unable to mark all notifications as read.')); }
    finally { setBusyId(null); }
  };

  const onDismiss = async (id: string) => {
    setBusyId(id);
    try {
      await dismissNotificationApi(id);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, dismissed: true } : n));
    } catch (e) { setError(getErrorMessage(e, 'Unable to dismiss notification.')); }
    finally { setBusyId(null); }
  };

  const onOpenRoute = (route: string) => {
    if (!route) return;
    router.push(route as any);
  };

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[type.headlineMedium, { color: colors.onSurface }]}>Activity</Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]}>Backend-synced history and notifications for your account.</Text>
        </View>
        <GlassIconButton accessibilityLabel="Refresh activity" onPress={() => { void load('refresh'); }} icon={<RefreshCw size={18} color={colors.onSurface} strokeWidth={2} />} />
      </View>

      <View style={styles.tabs}>
        <GlassChip label="Activity Log" selected={view === 'log'} onPress={() => setView('log')} />
        <GlassChip label={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`} selected={view === 'notifications'} onPress={() => setView('notifications')} />
      </View>

      {error ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium} style={{ marginBottom: spacing.sm }}>
          <Text style={[type.bodySmall, { color: colors.error }]}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => { void load('initial'); }} style={{ marginTop: 8 }}><Text style={[type.labelMedium, { color: colors.primary }]}>Retry</Text></Pressable>
        </LiquidGlassCard>
      ) : null}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: spacing.xl, gap: spacing.sm }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void load('refresh'); }} tintColor={colors.primary} />}
      >
        {loading ? (
          <LiquidGlassCard padding={spacing.lg} radius={radii.medium}><Text style={[type.bodyMedium, { color: colors.mutedText }]}>Loading…</Text></LiquidGlassCard>
        ) : null}

        {!loading && view === 'log' ? (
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

        {!loading && view === 'notifications' ? (
          <>
            <View style={styles.notifActions}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>{activeNotifications.length} notification{activeNotifications.length === 1 ? '' : 's'}{unreadCount > 0 ? `, ${unreadCount} unread` : ''}</Text>
              <Pressable accessibilityRole="button" disabled={busyId === 'all' || unreadCount === 0} onPress={() => { void onMarkAllRead(); }}>
                <Text style={[type.labelMedium, { color: unreadCount === 0 ? colors.mutedText : colors.primary }]}>Mark all read</Text>
              </Pressable>
            </View>
            {activeNotifications.length === 0 ? (
              <LiquidGlassCard padding={spacing.lg} radius={radii.medium}>
                <View style={{ alignItems: 'flex-start', gap: 8 }}>
                  <Bell size={20} color={colors.mutedText} />
                  <Text style={[type.titleSmall, { color: colors.onSurface }]}>No notifications</Text>
                  <Text style={[type.bodySmall, { color: colors.mutedText }]}>You’re all caught up. Backend notifications will appear here.</Text>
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
                      <Pressable accessibilityRole="button" disabled={busyId === n.id} onPress={() => { void onMarkRead(n.id, !n.read); }} style={styles.iconAction}>
                        {n.read ? <Undo2 size={15} color={colors.mutedText} /> : <CheckCheck size={15} color={colors.primary} />}
                        <Text style={[type.labelSmall, { color: n.read ? colors.mutedText : colors.primary }]}>{n.read ? 'Mark unread' : 'Mark read'}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" disabled={busyId === n.id} onPress={() => { void onDismiss(n.id); }} style={styles.iconAction}>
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
  unreadDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
});
