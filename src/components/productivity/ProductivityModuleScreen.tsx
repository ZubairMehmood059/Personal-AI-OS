import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';
import Pencil from 'lucide-react-native/dist/esm/icons/pencil.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import CheckCircle2 from 'lucide-react-native/dist/esm/icons/check-circle-2.mjs';
import Circle from 'lucide-react-native/dist/esm/icons/circle.mjs';
import CalendarDays from 'lucide-react-native/dist/esm/icons/calendar-days.mjs';
import Clock from 'lucide-react-native/dist/esm/icons/clock.mjs';
import Flame from 'lucide-react-native/dist/esm/icons/flame.mjs';
import StickyNote from 'lucide-react-native/dist/esm/icons/sticky-note.mjs';
import Target from 'lucide-react-native/dist/esm/icons/target.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';
import ChevronLeft from 'lucide-react-native/dist/esm/icons/chevron-left.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';

import { CircularProgressRing } from '@/components/charts';
import {
  GlassChip, GlassIconButton, GlassPillBadge, GlassProgressBar, GlassSegmentedControl, GlassTextField,
  LiquidGlassCard, GlassPrimaryButton, GlassOutlinedButton, SkeletonGlassBlock,
} from '@/components/glass';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Screen } from '@/components/layout/Screen';
import { type SimpleEntry, type TaskItem, type TaskPriority } from '@/data/mock-data';
import { getTodaysClasses } from '@/lib/study';
import { getSessionMode } from '@/services/session';
import { refreshBackendWorkspace } from '@/repositories/sync-engine';
import { useSyncStore } from '@/state/sync-store';
import { useWorkspaceStore, type SimpleListName } from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'tasks' | 'calendar' | 'routines' | 'notes';
type CalView = 'month' | 'week' | 'day';
const TABS: { value: Tab; label: string }[] = [
  { value: 'tasks', label: 'Tasks' },
  { value: 'calendar', label: 'Calendar' },
  { value: 'routines', label: 'Routines' },
  { value: 'notes', label: 'Notes' },
];
const CAL_VIEWS: { value: CalView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
];
const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function sameDay(a: Date, b: Date) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate()+n); return x; }
function startOfWeek(d: Date) { const day = d.getDay(); const diff = (day === 0 ? -6 : 1 - day); return addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), diff); }
function monthLabel(d: Date) { return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }
function dayLabel(d: Date) { return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }
function isoDate(d: Date) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }

function dueToDate(dueLabel: string, base: Date): Date | null {
  const l = dueLabel.toLowerCase();
  const b = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (l === 'today') return b;
  if (l === 'tomorrow') return addDays(b, 1);
  if (l === 'yesterday') return addDays(b, -1);
  const weekdays = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const idx = weekdays.indexOf(l);
  if (idx >= 0) {
    const cur = b.getDay();
    let delta = idx - cur;
    if (delta <= 0) delta += 7;
    return addDays(b, delta);
  }
  return null;
}

function priorityTone(p: TaskPriority) { return p === 'HIGH' ? 'error' : p === 'MEDIUM' ? 'warning' : 'default'; }

export function ProductivityModuleScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ quick?: string; focus?: string }>();
  const quick = Array.isArray(params.quick) ? params.quick[0] : params.quick;
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;

  const tasks = useWorkspaceStore((s) => s.productivityTasks);
  const reminders = useWorkspaceStore((s) => s.productivityReminders);
  const routines = useWorkspaceStore((s) => s.productivityRoutines);
  const notes = useWorkspaceStore((s) => s.productivityNotes);
  const goals = useWorkspaceStore((s) => s.productivityGoals);
  const studyCourses = useWorkspaceStore((s) => s.studyCourses);
  const studyBlocks = useWorkspaceStore((s) => s.studyStudyBlocks);
  const setTaskCompleted = useWorkspaceStore((s) => s.setTaskCompleted);
  const addProductivityTask = useWorkspaceStore((s) => s.addProductivityTask);
  const updateProductivityTask = useWorkspaceStore((s) => s.updateProductivityTask);
  const deleteProductivityTask = useWorkspaceStore((s) => s.deleteProductivityTask);
  const addSimpleEntry = useWorkspaceStore((s) => s.addSimpleEntry);
  const updateSimpleEntry = useWorkspaceStore((s) => s.updateSimpleEntry);
  const deleteSimpleEntry = useWorkspaceStore((s) => s.deleteSimpleEntry);

  const initialTab: Tab =
    focus === 'calendar' || focus === 'routines' || focus === 'notes' || focus === 'tasks'
      ? focus
      : 'tasks';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [calView, setCalView] = useState<CalView>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const routineProgress = useWorkspaceStore((s) => s.productivityRoutineProgress);
  const markRoutineDoneToday = useWorkspaceStore((s) => s.markRoutineDoneToday);

  // Task sheet
  const [taskSheet, setTaskSheet] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState('Today');
  const [taskTime, setTaskTime] = useState('09:00');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [taskCourse, setTaskCourse] = useState('');
  const [taskError, setTaskError] = useState<string | null>(null);

  // Generic simple entry sheet (reminders/routines/notes/goals)
  const [entrySheet, setEntrySheet] = useState<{ list: SimpleListName; item: SimpleEntry | null } | null>(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryMeta, setEntryMeta] = useState('');
  const [entryError, setEntryError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'task'; id: string; label: string }
    | { kind: 'entry'; list: SimpleListName; id: string; label: string }
    | null
  >(null);
  const backendMode = getSessionMode() === 'backend';
  const syncStatus = useSyncStore((s) => s.status);
  const syncError = useSyncStore((s) => s.error);
  const syncHydrated = useSyncStore((s) => s.hydrated);
  const productivityLoading = backendMode && !syncHydrated && syncStatus === 'loading';
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationMessage, setMutationMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const runMutation = (label: string, work: () => void) => {
    if (mutationBusy) return;
    setMutationBusy(true);
    setMutationMessage(null);
    try {
      work();
      setMutationMessage({ tone: 'success', text: label });
    } catch (error) {
      setMutationMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The change could not be completed.' });
    } finally {
      setMutationBusy(false);
    }
  };

  useEffect(() => {
    if (focus === 'calendar' || focus === 'routines' || focus === 'notes' || focus === 'tasks') {
      setTab(focus);
    }
  }, [focus]);
  useEffect(() => { if (quick === 'new-task') openNewTask(); }, [quick]);

  const confirmDeleteNow = () => {
    if (!confirmDelete) return;
    const label = confirmDelete.kind === 'task' ? 'Task deleted and queued for sync.' : 'Item deleted and queued for sync.';
    runMutation(label, () => {
      if (confirmDelete.kind === 'task') deleteProductivityTask(confirmDelete.id);
      else deleteSimpleEntry(confirmDelete.list, confirmDelete.id);
    });
    setConfirmDelete(null);
  };

  const openNewTask = () => {
    setEditingTask(null); setTaskTitle(''); setTaskDue('Today'); setTaskTime('09:00'); setTaskPriority('MEDIUM'); setTaskCourse(''); setTaskError(null); setTaskSheet(true);
  };
  const openEditTask = (t: TaskItem) => {
    setEditingTask(t); setTaskTitle(t.title); setTaskDue(t.dueLabel); setTaskTime(t.time); setTaskPriority(t.priority); setTaskCourse(t.courseCode ?? ''); setTaskError(null); setTaskSheet(true);
  };
  const saveTask = () => {
    if (!taskTitle.trim()) { setTaskError('Title is required.'); return; }
    const payload = { title: taskTitle.trim(), dueLabel: taskDue || 'Today', time: taskTime || '09:00', priority: taskPriority, completed: editingTask?.completed ?? false, courseCode: taskCourse || undefined };
    runMutation(editingTask ? 'Task updated and queued for sync.' : 'Task saved and queued for sync.', () => {
      if (editingTask) updateProductivityTask(editingTask.id, payload); else addProductivityTask(payload);
    });
    setTaskSheet(false);
  };

  const openEntry = (list: SimpleListName, item: SimpleEntry | null) => {
    setEntrySheet({ list, item }); setEntryTitle(item?.title ?? ''); setEntryMeta(item?.meta ?? ''); setEntryError(null);
  };
  const saveEntry = () => {
    if (!entrySheet) return;
    if (!entryTitle.trim()) { setEntryError('Title is required.'); return; }
    const payload = { title: entryTitle.trim(), meta: entryMeta };
    runMutation(entrySheet.item ? 'Saved and queued for sync.' : 'Created and queued for sync.', () => {
      if (entrySheet.item) updateSimpleEntry(entrySheet.list, entrySheet.item.id, payload); else addSimpleEntry(entrySheet.list, payload);
    });
    setEntrySheet(null);
  };

  const doneCount = tasks.filter((t) => t.completed).length;
  const progress = tasks.length ? doneCount / tasks.length : 0;
  const filteredTasks = useMemo(() => tasks.filter((t) => priorityFilter === 'all' ? true : t.priority === priorityFilter), [tasks, priorityFilter]);

  const today = new Date();
  const calendarDays = useMemo(() => {
    if (calView === 'day') return [selectedDay];
    if (calView === 'week') {
      const start = startOfWeek(selectedDay);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfMonth(cursor);
    const lead = (start.getDay() === 0 ? 6 : start.getDay() - 1); // Monday start
    const gridStart = addDays(start, -lead);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [calView, cursor, selectedDay]);

  const eventsForDay = (day: Date) => {
    const items: { id: string; title: string; meta: string; tone: 'accent' | 'warning' | 'success' | 'default' }[] = [];
    for (const t of tasks) {
      const d = dueToDate(t.dueLabel, today);
      if (d && sameDay(d, day)) items.push({ id: `task-${t.id}`, title: t.title, meta: `${t.time} Ã‚Â· ${t.priority}`, tone: t.completed ? 'success' : t.priority === 'HIGH' ? 'warning' : 'accent' });
    }
    for (const r of reminders) {
      const lower = r.meta.toLowerCase();
      const d = lower.includes('tomorrow') ? addDays(new Date(today.getFullYear(),today.getMonth(),today.getDate()),1) : lower.includes('today') ? new Date(today.getFullYear(),today.getMonth(),today.getDate()) : null;
      if (d && sameDay(d, day)) items.push({ id: `rem-${r.id}`, title: r.title, meta: r.meta, tone: 'default' });
    }
    for (const course of getTodaysClasses(studyCourses, day)) {
      items.push({ id: `class-${course.code}-${isoDate(day)}`, title: `${course.code} ${course.title}`, meta: `${course.schedule} Ã‚Â· ${course.room}`, tone: 'accent' });
    }
    for (const block of studyBlocks) {
      const d = dueToDate(block.day, today);
      if (d && sameDay(d, day)) {
        items.push({ id: `block-${block.id}`, title: `${block.courseCode} Ã‚Â· ${block.title}`, meta: `${block.time} Ã‚Â· ${block.durationMin} min`, tone: block.status === 'completed' ? 'success' : 'accent' });
      }
    }
    return items;
  };

  const selectedEvents = useMemo(() => eventsForDay(selectedDay), [selectedDay, tasks, reminders, studyCourses, studyBlocks]);
  const monthHasEvents = (day: Date) => eventsForDay(day).length > 0;

  const moveMonth = (dir: -1 | 1) => setCursor((d) => new Date(d.getFullYear(), d.getMonth() + dir, 1));
  const moveDay = (dir: -1 | 1) => setSelectedDay((d) => { const n = addDays(d, dir); setCursor(new Date(n.getFullYear(), n.getMonth(), 1)); return n; });

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.header}>
        <GlassIconButton accessibilityLabel="Go back" onPress={() => safeBack('/(tabs)/modules')} icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>M3 Ã‚Â· LIFE & PRODUCTIVITY</Text>
          <Text style={[type.headlineLarge, { color: colors.onSurface }]} numberOfLines={2}>Productivity</Text>
        </View>
        <GlassIconButton accessibilityLabel="Add item" onPress={() => {
          if (tab === 'tasks') openNewTask();
          else if (tab === 'calendar') openNewTask();
          else if (tab === 'routines') openEntry('productivityRoutines', null);
          else openEntry('productivityNotes', null);
        }} icon={<Plus size={19} color={colors.primary} strokeWidth={2.2} />} />
      </View>

      <GlassSegmentedControl options={TABS} value={tab} onChange={setTab} />

      {quick || focus ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium} style={{ borderColor: withAlpha(colors.primary, 0.3), backgroundColor: withAlpha(colors.primary, isDark ? 0.12 : 0.05) }}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>SHORTCUT RECEIVED</Text>
          <Text style={[type.bodySmall, { color: colors.onSurface, marginTop: 4 }]}>
            {quick ? `Quick action Ã‚Â· ${quick === 'new-task' ? 'New task' : quick}` : ''}
            {quick && focus ? '  Ã‚Â·  ' : ''}
            {focus ? `Focus Ã‚Â· ${focus}` : ''}
          </Text>
        </LiquidGlassCard>
      ) : null}

      {backendMode ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                {productivityLoading ? 'Loading productivityâ€¦' : syncStatus === 'syncing' ? 'Syncing productivityâ€¦' : syncStatus === 'error' ? 'Productivity sync issue' : 'Backend synced'}
              </Text>
              <Text style={[type.bodySmall, { color: syncStatus === 'error' ? colors.error : colors.mutedText }]} numberOfLines={3}>
                {syncError ?? (syncHydrated ? 'Tasks, reminders, routines, notes, and goals are loaded from the backend.' : 'Fetching your productivity data from the server.')}
              </Text>
            </View>
            {syncStatus === 'error' ? <GlassOutlinedButton label="Retry" onPress={() => { void refreshBackendWorkspace(); }} /> : null}
          </View>
          {productivityLoading ? (
            <View style={{ gap: 8, marginTop: spacing.sm }}>
              <SkeletonGlassBlock height={14} width="92%" />
              <SkeletonGlassBlock height={14} width="72%" />
            </View>
          ) : null}
        </LiquidGlassCard>
      ) : null}
      {mutationMessage ? (
        <LiquidGlassCard padding={spacing.sm} radius={radii.medium}>
          <Text style={[type.bodySmall, { color: mutationMessage.tone === 'error' ? colors.error : colors.success }]}>{mutationMessage.text}</Text>
        </LiquidGlassCard>
      ) : null}
      {tab === 'tasks' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.progressRow}>
              <CircularProgressRing value={progress} size={92} strokeWidth={9}>
                <Text style={[type.monoMedium, { color: colors.onSurface }]}>{Math.round(progress * 100)}%</Text>
              </CircularProgressRing>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Execution progress</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{doneCount} of {tasks.length} tasks completed</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{tasks.filter(t=>!t.completed).length} still open</Text>
              </View>
            </View>
          </LiquidGlassCard>

          <View style={styles.sectionHead}>
            <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Priority tasks</Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>{filteredTasks.length} shown</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            <GlassChip label="All" selected={priorityFilter === 'all'} onPress={() => setPriorityFilter('all')} />
            {PRIORITIES.map((p) => <GlassChip key={p.value} label={p.label} selected={priorityFilter === p.value} onPress={() => setPriorityFilter(p.value)} />)}
          </ScrollView>

          <View style={{ gap: spacing.sm }}>
            {filteredTasks.map((task) => (
              <LiquidGlassCard key={task.id} padding={spacing.md} radius={radii.medium}>
                <View style={styles.taskRow}>
                  <Pressable accessibilityRole="button" accessibilityLabel={task.completed ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`} onPress={() => setTaskCompleted(task.id, !task.completed)} hitSlop={4} style={styles.taskCheckHit}>
                    {task.completed ? <CheckCircle2 size={22} color={colors.success} strokeWidth={2} /> : <Circle size={22} color={colors.mutedText} strokeWidth={2} />}
                  </Pressable>
                  <Pressable style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel={`Edit ${task.title}`} onPress={() => openEditTask(task)}>
                    <Text style={[type.titleSmall, { color: colors.onSurface, textDecorationLine: task.completed ? 'line-through' : 'none', opacity: task.completed ? 0.6 : 1 }]} numberOfLines={2}>{task.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{task.dueLabel} Ã‚Â· {task.time}{task.courseCode ? ` Ã‚Â· ${task.courseCode}` : ''}</Text>
                  </Pressable>
                  <GlassPillBadge label={task.priority} tone={priorityTone(task.priority) as any} />
                </View>
                <View style={styles.taskActionsRow}>
                  <GlassIconButton accessibilityLabel={`Edit ${task.title}`} size={40} onPress={() => openEditTask(task)} icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />} />
                  <GlassIconButton accessibilityLabel={`Delete ${task.title}`} size={40} onPress={() => setConfirmDelete({ kind: 'task', id: task.id, label: task.title })} icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />} />
                </View>
              </LiquidGlassCard>
            ))}
            {filteredTasks.length === 0 ? <LiquidGlassCard padding={spacing.lg}><Text style={[type.bodyMedium, { color: colors.mutedText }]}>{tasks.length === 0 ? 'No tasks yet. Add your first task to get started.' : 'No tasks in this filter.'}</Text></LiquidGlassCard> : null}
          </View>
        </View>
      ) : null}

      {tab === 'calendar' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.calHeader}>
              <GlassIconButton accessibilityLabel="Previous" onPress={() => calView === 'month' ? moveMonth(-1) : moveDay(-1)} icon={<ChevronLeft size={18} color={colors.onSurface} strokeWidth={2} />} />
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>{calView === 'month' ? monthLabel(cursor) : dayLabel(selectedDay)}</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>Real ISO calendar</Text>
              </View>
              <GlassIconButton accessibilityLabel="Next" onPress={() => calView === 'month' ? moveMonth(1) : moveDay(1)} icon={<ChevronRight size={18} color={colors.onSurface} strokeWidth={2} />} />
            </View>
            <View style={{ marginTop: spacing.md }}>
              <GlassSegmentedControl options={CAL_VIEWS} value={calView} onChange={setCalView} />
            </View>
          </LiquidGlassCard>

          {calView !== 'day' ? (
            <LiquidGlassCard padding={spacing.md}>
              <View style={styles.weekRow}>
                {WEEKDAYS.map((d) => <Text key={d} style={[styles.weekday, { color: colors.mutedText }]}>{d}</Text>)}
              </View>
              <View style={styles.grid}>
                {calendarDays.map((day) => {
                  const inMonth = day.getMonth() === cursor.getMonth();
                  const selected = sameDay(day, selectedDay);
                  const isToday = sameDay(day, today);
                  const hasEvents = monthHasEvents(day);
                  return (
                    <Pressable key={isoDate(day)} accessibilityRole="button" accessibilityLabel={`Select ${dayLabel(day)}`} onPress={() => { setSelectedDay(day); setCursor(new Date(day.getFullYear(), day.getMonth(), 1)); }} style={styles.dayCell}>
                      <View style={[styles.dayBubble, selected && { backgroundColor: colors.primary }, !selected && isToday && { borderWidth: 1, borderColor: colors.primary }]}>
                        <Text style={[styles.dayNum, { color: selected ? colors.onPrimary : inMonth ? colors.onSurface : withAlpha(colors.mutedText, 0.45) }]}>{day.getDate()}</Text>
                      </View>
                      <View style={[styles.dot, { backgroundColor: hasEvents ? colors.primary : 'transparent' }]} />
                    </Pressable>
                  );
                })}
              </View>
            </LiquidGlassCard>
          ) : null}

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>{dayLabel(selectedDay)}</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{selectedEvents.length} item{selectedEvents.length === 1 ? '' : 's'}</Text>
              </View>
              <GlassChip label="Today" selected={sameDay(selectedDay, today)} onPress={() => { const n = new Date(); setSelectedDay(n); setCursor(new Date(n.getFullYear(), n.getMonth(), 1)); }} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {selectedEvents.map((ev) => (
                <View key={ev.id} style={[styles.eventRow, { borderColor: colors.borderSubtle, backgroundColor: withAlpha(colors.surface, isDark ? 0.35 : 0.7) }]}>
                  <View style={[styles.eventDot, { backgroundColor: ev.tone === 'success' ? colors.success : ev.tone === 'warning' ? colors.warning : ev.tone === 'accent' ? colors.primary : colors.mutedText }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{ev.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{ev.meta}</Text>
                  </View>
                </View>
              ))}
              {selectedEvents.length === 0 ? <Text style={[type.bodyMedium, { color: colors.mutedText }]}>No items scheduled for this day.</Text> : null}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'routines' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Routine streaks</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>Mark a routine done for today.</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={() => openEntry('productivityRoutines', null)} />
            </View>
            <View style={{ gap: spacing.sm }}>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>Routine completion streaks are stored on this device and are not synced by the backend.</Text>
              {routines.length === 0 ? <Text style={[type.bodySmall, { color: colors.mutedText }]}>No routines yet.</Text> : null}
              {routines.map((r) => {
                const prog = routineProgress[r.id];
                const doneToday = prog?.lastDoneDate === isoDate(today);
                const streak = prog?.streak ?? 0;
                const meta = streak > 0 ? `${streak} day streak` : r.meta;
                return (
                  <LiquidGlassCard key={r.id} padding={spacing.md} radius={radii.medium}>
                    <View style={styles.taskRow}>
                      <View style={[styles.routineIcon, { backgroundColor: withAlpha(colors.primary, isDark ? 0.18 : 0.1) }]}><Flame size={16} color={colors.primary} strokeWidth={2} /></View>
                      <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${r.title}`} onPress={() => openEntry('productivityRoutines', r)}>
                        <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{r.title}</Text>
                        <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{meta}{doneToday ? ' Ã¢â‚¬Â¢ done today' : ''}</Text>
                      </Pressable>
                      <GlassChip label={doneToday ? 'Done' : 'Mark done'} selected={doneToday} onPress={() => { if (!doneToday) markRoutineDoneToday(r.id, isoDate(today)); }} />
                      <GlassIconButton accessibilityLabel={`Delete ${r.title}`} size={34} onPress={() => setConfirmDelete({ kind: 'entry', list: 'productivityRoutines', id: r.id, label: r.title })} icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />} />
                    </View>
                  </LiquidGlassCard>
                );
              })}            </View>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Reminders</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{reminders.length} upcoming</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={() => openEntry('productivityReminders', null)} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {reminders.length === 0 ? <Text style={[type.bodySmall, { color: colors.mutedText }]}>No reminders yet.</Text> : null}
              {reminders.map((r) => (
                <View key={r.id} style={styles.simpleRow}>
                  <Clock size={16} color={colors.mutedText} strokeWidth={2} />
                  <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${r.title}`} onPress={() => openEntry('productivityReminders', r)}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{r.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{r.meta}</Text>
                  </Pressable>
                  <GlassIconButton accessibilityLabel={`Delete ${r.title}`} size={34} onPress={() => setConfirmDelete({ kind: 'entry', list: 'productivityReminders', id: r.id, label: r.title })} icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />} />
                </View>
              ))}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'notes' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Notes</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{notes.length} notes</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={() => openEntry('productivityNotes', null)} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {notes.length === 0 ? <Text style={[type.bodySmall, { color: colors.mutedText }]}>No notes yet. Notes sync as title + meta fields.</Text> : null}
              {notes.map((n) => (
                <LiquidGlassCard key={n.id} padding={spacing.md} radius={radii.medium}>
                  <View style={styles.taskRow}>
                    <View style={[styles.routineIcon, { backgroundColor: withAlpha(colors.chartWarmGold, isDark ? 0.18 : 0.1) }]}><StickyNote size={16} color={colors.chartWarmGold} strokeWidth={2} /></View>
                    <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${n.title}`} onPress={() => openEntry('productivityNotes', n)}>
                      <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{n.title}</Text>
                      <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{n.meta}</Text>
                    </Pressable>
                    <GlassIconButton accessibilityLabel={`Delete ${n.title}`} size={34} onPress={() => setConfirmDelete({ kind: 'entry', list: 'productivityNotes', id: n.id, label: n.title })} icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />} />
                  </View>
                </LiquidGlassCard>
              ))}
            </View>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Personal goals</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{goals.length} goals</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={() => openEntry('productivityGoals', null)} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {goals.length === 0 ? <Text style={[type.bodySmall, { color: colors.mutedText }]}>No personal goals yet.</Text> : null}
              {goals.map((g) => (
                <View key={g.id} style={styles.simpleRow}>
                  <Target size={16} color={colors.primary} strokeWidth={2} />
                  <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${g.title}`} onPress={() => openEntry('productivityGoals', g)}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{g.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{g.meta}</Text>
                  </Pressable>
                  <GlassIconButton accessibilityLabel={`Delete ${g.title}`} size={34} onPress={() => setConfirmDelete({ kind: 'entry', list: 'productivityGoals', id: g.id, label: g.title })} icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />} />
                </View>
              ))}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      <FormSheet visible={taskSheet} title={editingTask ? 'Edit task' : 'Add task'} onClose={() => setTaskSheet(false)} onSave={saveTask} saveLabel={editingTask ? 'Save' : 'Add'}>
        <GlassTextField label="Title" value={taskTitle} onChangeText={setTaskTitle} placeholder="Task title" />
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>PRIORITY</Text>
        <View style={styles.filterRow}>
          {PRIORITIES.map((p) => <GlassChip key={p.value} label={p.label} selected={taskPriority === p.value} onPress={() => setTaskPriority(p.value)} />)}
        </View>
        <GlassTextField label="Due label" value={taskDue} onChangeText={setTaskDue} placeholder="Today / Tomorrow / Friday" />
        <GlassTextField label="Time" value={taskTime} onChangeText={setTaskTime} placeholder="09:00" />
        <GlassTextField label="Course code (optional)" value={taskCourse} onChangeText={setTaskCourse} placeholder="SE-302" />
        {taskError ? <Text style={[type.bodySmall, { color: colors.error }]}>{taskError}</Text> : null}
        {editingTask ? <GlassOutlinedButton label="Delete task" onPress={() => { setConfirmDelete({ kind: 'task', id: editingTask.id, label: editingTask.title }); setTaskSheet(false); }} /> : null}
      </FormSheet>

      <FormSheet visible={!!entrySheet} title={entrySheet?.item ? 'Edit item' : 'Add item'} onClose={() => setEntrySheet(null)} onSave={saveEntry} saveLabel={entrySheet?.item ? 'Save' : 'Add'}>
        <GlassTextField label="Title" value={entryTitle} onChangeText={setEntryTitle} placeholder="Title" />
        <GlassTextField label="Details" value={entryMeta} onChangeText={setEntryMeta} placeholder="Details / streak / due" />
        {entryError ? <Text style={[type.bodySmall, { color: colors.error }]}>{entryError}</Text> : null}
        {entrySheet?.item ? <GlassOutlinedButton label="Delete item" onPress={() => { if (entrySheet?.item) setConfirmDelete({ kind: 'entry', list: entrySheet.list, id: entrySheet.item.id, label: entrySheet.item.title }); setEntrySheet(null); }} /> : null}
      </FormSheet>

      <Modal visible={!!confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setConfirmDelete(null)} />
          <View style={[styles.sheet, { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: colors.surface, borderWidth: 1, borderTopLeftRadius: radii.extraLarge, borderTopRightRadius: radii.extraLarge, paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>Confirm delete</Text>
            </View>
            <View style={styles.sheetContent}>
              <Text style={[type.bodyMedium, { color: colors.mutedText }]}>Delete Ã¢â‚¬Å“{confirmDelete?.label}Ã¢â‚¬Â? This action canÃ¢â‚¬â„¢t be undone.</Text>
              <View style={styles.sheetActions}>
                <GlassOutlinedButton label="Cancel" onPress={() => setConfirmDelete(null)} />
                <GlassPrimaryButton label="Delete" onPress={confirmDeleteNow} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function SwipeTaskRow({ children, onComplete, onDelete, completed }: { children: React.ReactNode; onComplete: () => void; onDelete: () => void; completed: boolean; }) {
  const { colors } = useTheme();
  const x = useSharedValue(0);
  const pan = Gesture.Pan().activeOffsetX([-18, 18]).failOffsetY([-12, 12]).onUpdate((e) => { x.value = Math.max(-110, Math.min(110, e.translationX)); }).onEnd((e) => { if (e.translationX > 80) runOnJS(onComplete)(); if (e.translationX < -80) runOnJS(onDelete)(); x.value = withTiming(0); });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={{ position:'relative' }}>
      <View style={{ position:'absolute', left:0, top:0, bottom:0, width:96, justifyContent:'center', alignItems:'center', borderRadius: radii.medium, backgroundColor: 'rgba(46,204,113,0.12)' }}>
        <Text style={{ color: colors.success, fontSize: fontSizes.xs, lineHeight: lineHeights.xs, fontFamily: fontFamily.medium }}>{completed ? 'Undo' : 'Done'}</Text>
      </View>
      <View style={{ position:'absolute', right:0, top:0, bottom:0, width:96, justifyContent:'center', alignItems:'center', borderRadius: radii.medium, backgroundColor: 'rgba(232,93,93,0.12)' }}>
        <Text style={{ color: colors.error, fontSize: fontSizes.xs, lineHeight: lineHeights.xs, fontFamily: fontFamily.medium }}>Delete</Text>
      </View>
      <GestureDetector gesture={pan}><Animated.View style={style}>{children}</Animated.View></GestureDetector>
    </View>
  );
}

function FormSheet({ visible, title, onClose, onSave, saveLabel, children }: { visible: boolean; title: string; onClose: () => void; onSave: () => void; saveLabel: string; children: React.ReactNode; }) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { borderColor: glass.border, backgroundColor: colors.surface, borderWidth: 1, borderTopLeftRadius: radii.extraLarge, borderTopRightRadius: radii.extraLarge, paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>{title}</Text>
            <GlassIconButton accessibilityLabel="Close" onPress={onClose} icon={<X size={18} color={colors.onSurface} strokeWidth={2} />} />
          </View>
          <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            {children}
            <View style={styles.sheetActions}>
              <GlassOutlinedButton label="Cancel" onPress={onClose} />
              <GlassPrimaryButton label={saveLabel} onPress={onSave} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  eyebrow: { fontFamily: fontFamily.semibold, fontSize: fontSizes.xs, lineHeight: lineHeights.xs, letterSpacing: 1.1 },
  section: { gap: spacing.md },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  filterRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 2 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  taskCheckHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -11,
    marginRight: -8,
    flexShrink: 0,
  },
  taskActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 0,
    marginTop: spacing.xs,
    marginRight: -4,
  },
  swipeAction: { justifyContent:'center', alignItems:'center', paddingHorizontal: spacing.lg, borderRadius: radii.medium, minWidth: 84, gap: 4 },
  taskRight: { alignItems: 'flex-end', gap: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  calHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  weekRow: { flexDirection: 'row', marginBottom: spacing.xs },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fontFamily.medium, fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 6 },
  dayBubble: { width: 34, height: 34, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: fontFamily.medium, fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
  dot: { width: 4, height: 4, borderRadius: radii.pill, marginTop: 4 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radii.small, borderWidth: 1 },
  eventDot: { width: 8, height: 8, borderRadius: radii.pill },
  routineIcon: { width: 34, height: 34, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  simpleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { maxHeight: '88%', paddingBottom: spacing.lg },
  sheetHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: radii.pill, backgroundColor: 'rgba(128,128,128,0.35)', marginTop: spacing.sm, marginBottom: spacing.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  sheetContent: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
});
