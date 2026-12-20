import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getSessionMode } from '@/services/session';
import { useAuthStore } from '@/state/auth-store';
import {
  activityQueryKeys,
  applyMarkReadBatchResults,
  dismissNotificationRecord,
  fetchActivityRecords,
  fetchNotificationRecords,
  getUnreadNotificationCount,
  getUnreadNotificationRecords,
  markNotificationReadRecord,
  markNotificationsReadBatch,
  type MarkReadBatchUpdate,
  type NotificationRecord,
} from '@/repositories/activity-repository';

export function useActivitySession() {
  const backendMode = getSessionMode() === 'backend';
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.user?.id ?? '');
  return {
    backendMode,
    userId,
    enabled: backendMode && status === 'authenticated' && Boolean(userId),
  };
}

export function useActivityHistoryQuery() {
  const { enabled, userId } = useActivitySession();
  const queryKey = useMemo(() => activityQueryKeys.activity(userId || 'anonymous'), [userId]);
  return useQuery({
    queryKey,
    queryFn: fetchActivityRecords,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useNotificationsQuery() {
  const { enabled, userId } = useActivitySession();
  const queryKey = useMemo(
    () => activityQueryKeys.notifications(userId || 'anonymous'),
    [userId],
  );
  return useQuery({
    queryKey,
    queryFn: fetchNotificationRecords,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const { userId } = useActivitySession();
  const queryKey = useMemo(
    () => activityQueryKeys.notifications(userId || 'anonymous'),
    [userId],
  );

  const updateCached = useCallback(
    (updater: (current: NotificationRecord[]) => NotificationRecord[]) => {
      queryClient.setQueryData<NotificationRecord[]>(queryKey, (previous) =>
        previous ? updater(previous) : previous,
      );
    },
    [queryClient, queryKey],
  );

  const markRead = useCallback(
    async (id: string, read: boolean): Promise<NotificationRecord> => {
      const updated = await markNotificationReadRecord(id, read);
      updateCached((current) =>
        current.map((notification) =>
          notification.id === updated.id
            ? {
                ...notification,
                read: updated.read,
                dismissed: updated.dismissed,
              }
            : notification,
        ),
      );
      return updated;
    },
    [updateCached],
  );

  const dismiss = useCallback(
    async (id: string): Promise<void> => {
      await dismissNotificationRecord(id);
      updateCached((current) =>
        current.map((notification) =>
          notification.id === id ? { ...notification, dismissed: true } : notification,
        ),
      );
    },
    [updateCached],
  );

  const markAllRead = useCallback(
    async (ids: string[]): Promise<MarkReadBatchUpdate> => {
      const results = ids.length > 0 ? await markNotificationsReadBatch(ids) : [];
      let outcome = applyMarkReadBatchResults(
        queryClient.getQueryData<NotificationRecord[]>(queryKey) ?? [],
        results,
      );
      queryClient.setQueryData<NotificationRecord[]>(queryKey, (previous) => {
        // A logout/account switch may clear the cache while the batch is in
        // flight; never repopulate the previous user's cache entry then.
        if (!previous) return previous;
        outcome = applyMarkReadBatchResults(previous, results);
        return outcome.notifications;
      });
      return outcome;
    },
    [queryClient, queryKey],
  );

  return {
    markRead,
    dismiss,
    markAllRead,
    getCurrentNotifications: () =>
      queryClient.getQueryData<NotificationRecord[]>(queryKey) ?? [],
    getUnreadIds: () =>
      getUnreadNotificationRecords(
        queryClient.getQueryData<NotificationRecord[]>(queryKey) ?? [],
      ).map((notification) => notification.id),
    countUnread: () =>
      getUnreadNotificationCount(
        queryClient.getQueryData<NotificationRecord[]>(queryKey) ?? [],
      ),
  };
}
