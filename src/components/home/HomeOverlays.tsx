import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import Bell from 'lucide-react-native/dist/esm/icons/bell.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';
import Search from 'lucide-react-native/dist/esm/icons/search.mjs';
import ShieldCheck from 'lucide-react-native/dist/esm/icons/shield-check.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  GlassChip,
  GlassIconButton,
  GlassOutlinedButton,
  GlassSearchField,
  LiquidGlassCard,
  SkeletonGlassBlock,
} from '@/components/glass';
import { getErrorMessage } from '@/api/errors';
import { MODULE_BY_ID, MODULE_ORDER, MODULES } from '@/data/mock-data';
import { useGlobalSearch } from '@/hooks/use-global-search';
import { SEARCH_MODULE_FILTERS, type SearchModuleFilter } from '@/lib/search';
import {
  getActiveNotificationRecords,
  getUnreadNotificationCount,
  getUnreadNotificationRecords,
  summarizeMarkReadBatch,
  type NotificationRecord,
} from '@/repositories/activity-repository';
import {
  useNotificationActions,
  useNotificationsQuery,
} from '@/hooks/use-activity-data';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface HomeOverlayProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Global cross-module search overlay opened from the Home header.
 * Queries the backend `/search` endpoint with debounce, module filters,
 * pagination, cancellation, and stale-response isolation. No local workspace
 * data is used as a fallback.
 */
export function HomeSearchOverlay({ visible, onClose }: HomeOverlayProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchModuleFilter>('all');
  const search = useGlobalSearch(query, filter, visible);
  const trimmedQuery = query.trim();

  useEffect(() => {
    if (visible) {
      setQuery('');
      setFilter('all');
    }
  }, [visible]);

  const groups = useMemo(
    () =>
      MODULE_ORDER.map((moduleId) => ({
        module: MODULE_BY_ID[moduleId],
        entries: search.results.filter((entry) => entry.module === moduleId),
      })).filter((group) => group.entries.length > 0),
    [search.results],
  );

  const openResult = (route: string) => {
    onClose();
    router.push(route as any);
  };

  const listMaxHeight = Math.max(220, Math.min(height * 0.52, 460));
  const hasQuery = trimmedQuery.length > 0;
  const showLoading = hasQuery && (search.isDebouncing || search.isLoading);
  const showError =
    hasQuery && !showLoading && Boolean(search.error) && search.results.length === 0;
  const errorMessage = search.error
    ? getErrorMessage(search.error, 'Unable to search right now.')
    : null;
  const remaining = Math.max(0, search.total - search.results.length);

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
                {!hasQuery ? (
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
                ) : search.isUnavailable ? (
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
                      Global search requires a backend session
                    </Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                      Sign in to search your synced modules across M1–M7.
                    </Text>
                  </View>
                ) : showLoading ? (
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
                      Searching your OS…
                    </Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                      Loading matches from your account.
                    </Text>
                    <View style={styles.searchSkeleton}>
                      <SkeletonGlassBlock height={12} width="92%" />
                      <SkeletonGlassBlock height={12} width="76%" />
                    </View>
                  </View>
                ) : showError ? (
                  <View
                    style={[
                      styles.emptyState,
                      {
                        borderColor: withAlpha(colors.error, 0.4),
                        backgroundColor: withAlpha(colors.error, isDark ? 0.14 : 0.07),
                      },
                    ]}
                  >
                    <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                      Search failed
                    </Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                      {errorMessage ?? 'Unable to search right now.'}
                    </Text>
                    <GlassOutlinedButton
                      label="Try again"
                      onPress={() => {
                        void search.refetch();
                      }}
                      fullWidth
                      style={styles.searchActionButton}
                    />
                  </View>
                ) : search.results.length === 0 ? (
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
                      No matches for “{trimmedQuery}”
                    </Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                      Try a different keyword, or switch the module filter to “All”.
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.searchMetaRow}>
                      <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                        SHOWING {search.results.length} OF {search.total} RESULT
                        {search.total === 1 ? '' : 'S'}
                      </Text>
                      {search.isFetching && !search.isFetchingNextPage ? (
                        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                          UPDATING…
                        </Text>
                      ) : null}
                    </View>
                    {groups.map((group) => (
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
                              key={`${entry.module}-${entry.type}-${entry.id}`}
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
                                  {entry.description}
                                </Text>
                              </View>
                              <ChevronRight
                                size={16}
                                color={colors.mutedText}
                                strokeWidth={2}
                              />
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    ))}
                    {search.isFetchNextPageError ? (
                      <View
                        style={[
                          styles.emptyState,
                          {
                            borderColor: withAlpha(colors.error, 0.4),
                            backgroundColor: withAlpha(colors.error, isDark ? 0.14 : 0.07),
                          },
                        ]}
                      >
                        <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                          Could not load more results
                        </Text>
                        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                          Check your connection and retry the next page.
                        </Text>
                        <GlassOutlinedButton
                          label="Retry load more"
                          onPress={() => {
                            void search.fetchNextPage();
                          }}
                          fullWidth
                          style={styles.searchActionButton}
                        />
                      </View>
                    ) : search.hasNextPage ? (
                      <GlassOutlinedButton
                        label={
                          search.isFetchingNextPage
                            ? 'Loading more…'
                            : remaining > 0
                              ? `Load more (${remaining} remaining)`
                              : 'Load more'
                        }
                        onPress={() => {
                          void search.fetchNextPage();
                        }}
                        disabled={search.isFetchingNextPage}
                        fullWidth
                      />
                    ) : null}
                  </>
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
 * Notifications sheet opened from the Home bell. Reads backend notifications
 * through the shared React Query cache and writes read/dismiss changes back to
 * the backend. No local notification source is used.
 */
export function HomeNotificationsOverlay({ visible, onClose }: HomeOverlayProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const notificationsQuery = useNotificationsQuery();
  const notificationActions = useNotificationActions();
  const notifications = useMemo(
    () => notificationsQuery.data ?? [],
    [notificationsQuery.data],
  );
  const activeNotifications = useMemo(
    () => getActiveNotificationRecords(notifications),
    [notifications],
  );
  const unreadCount = useMemo(() => getUnreadNotificationCount(notifications), [notifications]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'partial' | 'error';
    message: string;
    retryUnread: boolean;
  } | null>(null);
  const mutationInFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (visible) return;
    setFeedback(null);
  }, [visible]);

  const loadErrorMessage = notificationsQuery.error
    ? getErrorMessage(notificationsQuery.error, 'Unable to load notifications.')
    : null;

  const openNotification = async (notification: NotificationRecord) => {
    if (mutationInFlight.current) return;
    if (!notification.read) {
      mutationInFlight.current = true;
      setBusyId(notification.id);
      setFeedback(null);
      try {
        await notificationActions.markRead(notification.id, true);
      } catch (e) {
        if (mounted.current) {
          setFeedback({
            kind: 'error',
            message: getErrorMessage(e, 'Unable to update notification.'),
            retryUnread: false,
          });
        }
        mutationInFlight.current = false;
        if (mounted.current) setBusyId(null);
        return;
      }
      mutationInFlight.current = false;
      if (mounted.current) setBusyId(null);
    }
    onClose();
    router.push((notification.route || '/activity') as any);
  };

  const handleDismiss = async (notification: NotificationRecord) => {
    if (mutationInFlight.current) return;
    mutationInFlight.current = true;
    setBusyId(notification.id);
    setFeedback(null);
    try {
      await notificationActions.dismiss(notification.id);
      if (mounted.current) setFeedback(null);
    } catch (e) {
      if (mounted.current) {
        setFeedback({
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

  const handleMarkAllRead = async () => {
    if (mutationInFlight.current) return;
    const unreadIds = getUnreadNotificationRecords(notificationsQuery.data ?? []).map(
      (notification) => notification.id,
    );
    if (unreadIds.length === 0) {
      setFeedback(null);
      return;
    }
    mutationInFlight.current = true;
    setBusyId('all');
    setFeedback(null);
    try {
      const outcome = await notificationActions.markAllRead(unreadIds);
      const summary = summarizeMarkReadBatch(outcome);
      if (mounted.current) {
        if (summary.kind === 'success') {
          setFeedback(null);
        } else {
          setFeedback({
            kind: summary.kind === 'partial' ? 'partial' : 'error',
            message: summary.message ?? 'Unable to mark notifications as read.',
            retryUnread: true,
          });
        }
      }
    } catch (e) {
      if (mounted.current) {
        setFeedback({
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

  const feedbackMessage = feedback?.message ?? loadErrorMessage;
  const feedbackKind = feedback?.kind ?? 'error';
  const retryUnread = Boolean(feedback?.retryUnread && unreadCount > 0);
  const showLoadRetry = Boolean(loadErrorMessage && !feedback);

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
                    {notificationsQuery.isLoading
                      ? 'Loading notifications'
                      : unreadCount > 0
                        ? `${unreadCount} new alert${unreadCount === 1 ? '' : 's'}`
                        : 'All caught up'}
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
                  {activeNotifications.length} alert{activeNotifications.length === 1 ? '' : 's'} ·
                  backend notifications
                </Text>
                <Pressable
                  onPress={() => { void handleMarkAllRead(); }}
                  disabled={busyId !== null || unreadCount === 0}
                  accessibilityRole="button"
                  accessibilityLabel={
                    retryUnread ? 'Retry remaining unread notifications' : 'Mark all notifications read'
                  }
                  accessibilityState={{ disabled: busyId !== null || unreadCount === 0 }}
                  style={({ pressed }) => [
                    styles.notifTextButton,
                    pressed && { opacity: 0.65 },
                    (unreadCount === 0 || busyId !== null) && { opacity: 0.4 },
                  ]}
                >
                  <Text style={[type.labelMedium, { color: colors.primary }]}>
                    {busyId === 'all'
                      ? 'Marking read…'
                      : retryUnread
                        ? `Retry remaining (${unreadCount})`
                        : 'Mark all read'}
                  </Text>
                </Pressable>
              </View>

              {feedbackMessage ? (
                <View
                  style={[
                    styles.notifUndoRow,
                    {
                      borderColor: withAlpha(
                        feedbackKind === 'partial' ? colors.warning : colors.error,
                        0.4,
                      ),
                      backgroundColor: withAlpha(
                        feedbackKind === 'partial' ? colors.warning : colors.error,
                        isDark ? 0.14 : 0.07,
                      ),
                    },
                  ]}
                  accessibilityLiveRegion="polite"
                >
                  <Text
                    style={[type.bodySmall, styles.notifUndoText, { color: colors.onSurface }]}
                  >
                    {feedbackMessage}
                  </Text>
                  {retryUnread ? (
                    <Pressable
                      onPress={() => { void handleMarkAllRead(); }}
                      disabled={busyId !== null}
                      accessibilityRole="button"
                      accessibilityLabel="Retry remaining unread notifications"
                      style={({ pressed }) => [
                        styles.notifUndoButton,
                        pressed && { opacity: 0.6 },
                      ]}
                    >
                      <Text style={[type.labelMedium, { color: colors.primary }]}>Retry</Text>
                    </Pressable>
                  ) : showLoadRetry ? (
                    <Pressable
                      onPress={() => { void notificationsQuery.refetch(); }}
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading notifications"
                      style={({ pressed }) => [
                        styles.notifUndoButton,
                        pressed && { opacity: 0.6 },
                      ]}
                    >
                      <Text style={[type.labelMedium, { color: colors.primary }]}>Retry</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <ScrollView
                style={styles.notifList}
                contentContainerStyle={styles.notifListContent}
                showsVerticalScrollIndicator={false}
              >
                {notificationsQuery.isLoading ? (
                  <Text style={[type.bodySmall, styles.notifEmpty, { color: colors.mutedText }]}>
                    Loading notifications…
                  </Text>
                ) : notificationsQuery.isError ? null : activeNotifications.length === 0 ? (
                  <Text style={[type.bodySmall, styles.notifEmpty, { color: colors.mutedText }]}>
                    No notifications. Backend notifications will appear here.
                  </Text>
                ) : (
                  activeNotifications.map((notification) => {
                    const unread = !notification.read;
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
                          onPress={() => { void openNotification(notification); }}
                          disabled={busyId !== null}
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
                                {notification.code || '•'}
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
                            {notification.body ? (
                              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                                {notification.body}
                              </Text>
                            ) : null}
                          </View>
                        </Pressable>
                        <View style={styles.notifRight}>
                          <Text style={[type.labelSmall, { color: colors.mutedText }]}>
                            {notification.timeLabel}
                          </Text>
                          <Pressable
                            onPress={() => { void handleDismiss(notification); }}
                            disabled={busyId !== null}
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
                  })
                )}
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
                <Text style={[type.labelSmall, { color: colors.mutedText }]}>Backend synced</Text>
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
    borderRadius: radii.small,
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
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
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
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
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
  searchMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  searchSkeleton: {
    gap: 6,
    marginTop: spacing.xs,
  },
  searchActionButton: {
    marginTop: spacing.xs,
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
    borderRadius: radii.small,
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
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
  },
  unreadDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: radii.pill,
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
