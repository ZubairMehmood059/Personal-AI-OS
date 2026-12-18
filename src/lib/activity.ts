import {
  ACTIVITY_LOG,
  MODULE_BY_ID,
  type FinanceTransaction,
  type ModuleCode,
  type ModuleId,
  type SimpleEntry,
  type TaskItem,
  type WorkspaceDocument,
} from '@/data/mock-data';

export type ActivitySource = 'user' | 'assistant' | 'automation' | 'system';

export type SimpleListKey =
  | 'productivityReminders'
  | 'productivityRoutines'
  | 'productivityNotes'
  | 'productivityGoals';

/**
 * Serializable descriptors for mutations that can be reversed from the
 * Activity History timeline. Undo always operates inside the canonical
 * workspace store; descriptors never contain credentials or tokens.
 */
export type ActivityUndoDescriptor =
  | { kind: 'task-completion'; taskId: string; previous: boolean }
  | { kind: 'task-add'; taskId: string }
  | { kind: 'task-delete'; task: TaskItem }
  | { kind: 'simple-add'; list: SimpleListKey; id: string }
  | { kind: 'simple-delete'; list: SimpleListKey; entry: SimpleEntry }
  | { kind: 'finance-transaction-add'; transactionId: string }
  | { kind: 'finance-transaction-delete'; transaction: FinanceTransaction }
  | { kind: 'workspace-document-delete'; document: WorkspaceDocument }
  | { kind: 'workspace-doc-favorite'; documentId: string; previous: boolean }
  | { kind: 'career-milestone-toggle'; milestoneId: string; previous: boolean };

export interface ActivityEntry {
  id: string;
  module: ModuleId;
  code: ModuleCode;
  title: string;
  detail: string;
  route: string;
  createdAt: number;
  source: ActivitySource;
  undo?: ActivityUndoDescriptor;
  undoneAt?: number;
}

export interface ActivityLogInput {
  module: ModuleId;
  title: string;
  detail: string;
  route?: string;
  source?: ActivitySource;
  undo?: ActivityUndoDescriptor;
}

export const ACTIVITY_LOG_LIMIT = 250;

export function createActivityEntry(
  input: ActivityLogInput,
  now: number = Date.now(),
): ActivityEntry {
  const module = MODULE_BY_ID[input.module];
  return {
    id: `activity-${now}-${Math.floor(Math.random() * 1_000_000)}`,
    module: input.module,
    code: module.code,
    title: input.title,
    detail: input.detail,
    route: input.route ?? module.route,
    createdAt: now,
    source: input.source ?? 'user',
    undo: input.undo,
  };
}

const SEED_OFFSETS_MS = [
  42 * 60 * 1000,
  3 * 60 * 60 * 1000,
  26 * 60 * 60 * 1000,
  30 * 60 * 60 * 1000,
  50 * 60 * 60 * 1000,
];

export function createSeedActivityLog(now: number = Date.now()): ActivityEntry[] {
  return ACTIVITY_LOG.map((item, index) => ({
    id: item.id,
    module: item.module,
    code: item.code,
    title: item.title,
    detail: item.detail,
    route: item.route,
    createdAt: now - (SEED_OFFSETS_MS[index] ?? (index + 1) * 60 * 60 * 1000),
    source: item.module === 'automation' ? 'automation' : 'system',
  }));
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(diff / 86_400_000);
  if (days <= 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}
