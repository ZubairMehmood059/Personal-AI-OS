import {
  createNotification,
  dismissNotificationApi,
  fetchActivity,
  fetchNotifications,
  setNotificationRead,
} from '@/api/activity';
import type { ActivityDto, NotificationDto } from '@/api/contracts';
import { getErrorMessage } from '@/api/errors';

export const ACTIVITY_MODULE_LABELS: Record<string, string> = {
  M1: 'AI Assistant',
  M2: 'Finance',
  M3: 'Productivity',
  M4: 'Study',
  M5: 'Career',
  M6: 'Workspace',
  M7: 'Automation',
};

export const ACTIVITY_MODULE_ROUTES: Record<string, string> = {
  M1: '/assistant',
  M2: '/module/finance',
  M3: '/module/productivity',
  M4: '/module/study',
  M5: '/module/career',
  M6: '/module/workspace',
  M7: '/module/automation',
};

export interface ActivityRecord {
  id: string;
  moduleCode: string;
  moduleLabel: string;
  title: string;
  detail: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  code: string;
  title: string;
  body: string;
  moduleCode: string;
  route: string;
  timeLabel: string;
  read: boolean;
  dismissed: boolean;
}

export function mapActivityDto(dto: ActivityDto): ActivityRecord {
  const moduleCode = String(dto.moduleCode ?? '');
  return {
    id: String(dto.id ?? ''),
    moduleCode,
    moduleLabel: String(
      dto.moduleLabel || ACTIVITY_MODULE_LABELS[moduleCode] || moduleCode || 'Module',
    ),
    title: String(dto.title ?? ''),
    detail: String(dto.detail ?? ''),
    createdAt: String(dto.createdAt ?? ''),
  };
}

export function mapActivityDtos(dtos: ActivityDto[]): ActivityRecord[] {
  return (dtos ?? []).map(mapActivityDto);
}

export function mapNotificationDto(dto: NotificationDto): NotificationRecord {
  return {
    id: String(dto.id ?? ''),
    code: String(dto.code ?? ''),
    title: String(dto.title ?? ''),
    body: String(dto.body ?? ''),
    moduleCode: String(dto.moduleCode ?? ''),
    route: String(dto.route ?? ''),
    timeLabel: String(dto.timeLabel ?? ''),
    read: Boolean(dto.read),
    dismissed: Boolean(dto.dismissed),
  };
}

export function mapNotificationDtos(dtos: NotificationDto[]): NotificationRecord[] {
  return (dtos ?? []).map(mapNotificationDto);
}

export function getActiveNotificationRecords(
  notifications: NotificationRecord[],
): NotificationRecord[] {
  return notifications.filter((notification) => !notification.dismissed);
}

export function getUnreadNotificationRecords(
  notifications: NotificationRecord[],
): NotificationRecord[] {
  return notifications.filter((notification) => !notification.dismissed && !notification.read);
}

export function getUnreadNotificationCount(notifications: NotificationRecord[]): number {
  return notifications.reduce(
    (count, notification) =>
      count + (!notification.dismissed && !notification.read ? 1 : 0),
    0,
  );
}

export function routeForActivityModule(moduleCode: string): string {
  return ACTIVITY_MODULE_ROUTES[moduleCode] ?? '/activity';
}

export const activityQueryKeys = {
  activity: (userId: string) => ['activity', 'history', userId] as const,
  notifications: (userId: string) => ['notifications', userId] as const,
};

export async function fetchActivityRecords(): Promise<ActivityRecord[]> {
  return mapActivityDtos(await fetchActivity());
}

export async function fetchNotificationRecords(): Promise<NotificationRecord[]> {
  return mapNotificationDtos(await fetchNotifications());
}

export async function markNotificationReadRecord(
  id: string,
  read: boolean,
): Promise<NotificationRecord> {
  return mapNotificationDto(await setNotificationRead(id, read));
}

export async function dismissNotificationRecord(id: string): Promise<void> {
  await dismissNotificationApi(id);
}

export async function createNotificationRecord(
  input: Parameters<typeof createNotification>[0],
): Promise<NotificationRecord> {
  return mapNotificationDto(await createNotification(input));
}

export type NotificationReadBatchItem =
  | { id: string; ok: true; notification: NotificationRecord }
  | { id: string; ok: false; error: string };

/**
 * Executes per-notification mark-read PATCH requests and reports each result
 * independently so one failed notification never discards other successes.
 */
export async function markNotificationsReadBatch(
  ids: string[],
  update: (id: string, read: boolean) => Promise<NotificationRecord> = markNotificationReadRecord,
): Promise<NotificationReadBatchItem[]> {
  const settled = await Promise.allSettled(
    ids.map(async (id) => ({ id, notification: await update(id, true) })),
  );
  return settled.map((outcome, index) => {
    const id = ids[index] ?? '';
    if (outcome.status === 'fulfilled') {
      return { id, ok: true, notification: outcome.value.notification };
    }
    return {
      id,
      ok: false,
      error: getErrorMessage(outcome.reason, 'Unable to update notification.'),
    };
  });
}

export interface MarkReadBatchUpdate {
  notifications: NotificationRecord[];
  succeededIds: string[];
  failedIds: string[];
  remainingUnread: number;
}

/**
 * Merges server-confirmed mark-read responses into the current notification
 * list. Failed items keep their previous state (normally unread), keeping
 * retries limited to notifications that are still unread.
 */
export function applyMarkReadBatchResults(
  current: NotificationRecord[],
  results: NotificationReadBatchItem[],
): MarkReadBatchUpdate {
  const confirmed = new Map<string, NotificationRecord>();
  for (const result of results) {
    if (result.ok) confirmed.set(result.id, result.notification);
  }
  const notifications = current.map((notification) => {
    const updated = confirmed.get(notification.id);
    if (!updated) return notification;
    return {
      ...notification,
      read: Boolean(updated.read),
      dismissed: Boolean(updated.dismissed),
    };
  });
  return {
    notifications,
    succeededIds: results.filter((result) => result.ok).map((result) => result.id),
    failedIds: results.filter((result) => !result.ok).map((result) => result.id),
    remainingUnread: getUnreadNotificationCount(notifications),
  };
}

export type MarkReadBatchSummaryKind = 'success' | 'partial' | 'failure';

export interface MarkReadBatchSummary {
  kind: MarkReadBatchSummaryKind;
  message: string | null;
  succeeded: number;
  failed: number;
  remainingUnread: number;
}

export function summarizeMarkReadBatch(update: MarkReadBatchUpdate): MarkReadBatchSummary {
  const succeeded = update.succeededIds.length;
  const failed = update.failedIds.length;
  if (failed === 0) {
    return {
      kind: 'success',
      message: null,
      succeeded,
      failed,
      remainingUnread: update.remainingUnread,
    };
  }
  if (succeeded > 0) {
    return {
      kind: 'partial',
      message: `Marked ${succeeded} of ${succeeded + failed} notifications as read. ${failed} could not be updated; ${update.remainingUnread} still unread.`,
      succeeded,
      failed,
      remainingUnread: update.remainingUnread,
    };
  }
  return {
    kind: 'failure',
    message: `Could not update ${failed} notification${failed === 1 ? '' : 's'}. ${update.remainingUnread} still unread.`,
    succeeded,
    failed,
    remainingUnread: update.remainingUnread,
  };
}
