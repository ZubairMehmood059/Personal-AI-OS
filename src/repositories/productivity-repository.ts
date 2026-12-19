import {
  createSimpleEntry,
  createTask,
  deleteSimpleEntry,
  deleteTask,
  fetchProductivitySnapshot,
  updateSimpleEntry,
  updateTask,
  type SimpleListSlug,
} from '@/api/productivity';
import type { SimpleEntryDto, TaskDto } from '@/api/contracts';
import type { SimpleEntry, TaskItem, TaskPriority } from '@/data/mock-data';
import type { SyncCollection, SyncModule } from '@/repositories/sync-engine';
import { asString } from '@/repositories/helpers';

const PRIORITIES: TaskPriority[] = ['HIGH', 'MEDIUM', 'LOW'];

function mapTask(dto: TaskDto): TaskItem {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    dueLabel: asString(dto.dueLabel, 'Today'),
    time: asString(dto.time, '09:00'),
    priority: PRIORITIES.includes(dto.priority as TaskPriority)
      ? (dto.priority as TaskPriority)
      : 'MEDIUM',
    completed: Boolean(dto.completed),
    courseCode: dto.courseCode ?? undefined,
  };
}

function mapSimple(dto: SimpleEntryDto): SimpleEntry {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    meta: asString(dto.meta),
  };
}

const tasks: SyncCollection = {
  key: 'productivity.tasks',
  stateKey: 'productivityTasks',
  select: (snapshot) => snapshot.tasks ?? [],
  mapServer: (dto: TaskDto) => mapTask(dto),
  create: (item: TaskItem) =>
    createTask({
      title: item.title,
      dueLabel: item.dueLabel,
      time: item.time,
      priority: item.priority,
      completed: item.completed,
      courseCode: item.courseCode ?? null,
    }),
  update: (id, item: TaskItem) =>
    updateTask(id, {
      title: item.title,
      dueLabel: item.dueLabel,
      time: item.time,
      priority: item.priority,
      completed: item.completed,
      courseCode: item.courseCode ?? null,
    }),
  remove: (id) => deleteTask(id),
};

function simpleCollection(
  key: string,
  stateKey: string,
  slug: SimpleListSlug,
  selectKey: string,
): SyncCollection {
  return {
    key,
    stateKey,
    select: (snapshot) => snapshot[selectKey] ?? [],
    mapServer: (dto: SimpleEntryDto) => mapSimple(dto),
    create: (item: SimpleEntry) =>
      createSimpleEntry(slug, { title: item.title, meta: item.meta }),
    update: (id, item: SimpleEntry) =>
      updateSimpleEntry(slug, id, { title: item.title, meta: item.meta }),
    remove: (id) => deleteSimpleEntry(slug, id),
  };
}

export const productivitySyncModule: SyncModule = {
  id: 'productivity',
  fetchSnapshot: fetchProductivitySnapshot,
  collections: [
    tasks,
    simpleCollection(
      'productivity.reminders',
      'productivityReminders',
      'reminders',
      'reminders',
    ),
    simpleCollection('productivity.routines', 'productivityRoutines', 'routines', 'routines'),
    simpleCollection('productivity.notes', 'productivityNotes', 'notes', 'notes'),
    simpleCollection('productivity.goals', 'productivityGoals', 'goals', 'goals'),
  ],
  extraHydratePatch: () => ({
    // Server task completion is authoritative once hydrated.
    taskOverrides: {},
  }),
};
