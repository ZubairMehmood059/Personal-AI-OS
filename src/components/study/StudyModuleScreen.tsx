import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Pencil from 'lucide-react-native/dist/esm/icons/pencil.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import ChevronDown from 'lucide-react-native/dist/esm/icons/chevron-down.mjs';
import ChevronUp from 'lucide-react-native/dist/esm/icons/chevron-up.mjs';
import BookOpen from 'lucide-react-native/dist/esm/icons/book-open.mjs';
import Clock from 'lucide-react-native/dist/esm/icons/clock.mjs';
import Pause from 'lucide-react-native/dist/esm/icons/pause.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';

import { CircularProgressRing } from '@/components/charts';
import { GlassChip, GlassIconButton, GlassPillBadge, GlassProgressBar, GlassSegmentedControl, GlassTextField, LiquidGlassCard, GlassPrimaryButton, GlassOutlinedButton, SkeletonGlassBlock } from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { type AssignmentItem, type CourseItem, type ExamItem, type StudyBlockItem } from '@/data/mock-data';
import { getSessionMode } from '@/services/session';
import { refreshBackendWorkspace } from '@/repositories/sync-engine';
import { useSyncStore } from '@/state/sync-store';
import { useWorkspaceStore } from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'overview' | 'courses' | 'tasks' | 'planner';
const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'courses', label: 'Courses' },
  { value: 'tasks', label: 'Tasks/HW' },
  { value: 'planner', label: 'Planner' },
];

const GRADE_POINTS: Record<string, number> = { 'A+':4,'A':4,'A-':3.7,'B+':3.3,'B':3,'B-':2.7,'C+':2.3,'C':2,'C-':1.7,'D':1,'F':0 };

function computeGpa(courses: CourseItem[]): number {
  let points = 0; let credits = 0;
  for (const c of courses) { const gp = GRADE_POINTS[c.grade.trim().toUpperCase()]; if (gp === undefined) continue; points += gp * c.credits; credits += c.credits; }
  return credits > 0 ? Math.round((points / credits) * 100) / 100 : 0;
}
function fmtTime(ms: number) { const total = Math.max(0, Math.ceil(ms / 1000)); const m = Math.floor(total / 60); const s = total % 60; return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; }

export function StudyModuleScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{ quick?: string; focus?: string; course?: string }>();
  const quick = Array.isArray(params.quick) ? params.quick[0] : params.quick;
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const courseParam = Array.isArray(params.course) ? params.course[0] : params.course;

  const courses = useWorkspaceStore((s) => s.studyCourses);
  const assignments = useWorkspaceStore((s) => s.studyAssignments);
  const exams = useWorkspaceStore((s) => s.studyExams);
  const blocks = useWorkspaceStore((s) => s.studyStudyBlocks);
  const gpaOverride = useWorkspaceStore((s) => s.studyGpaOverride);
  const pomodoroEndMs = useWorkspaceStore((s) => s.studyPomodoroEndMs);
  const pomodoroDurationMin = useWorkspaceStore((s) => s.studyPomodoroDurationMin);
  const pomodoroRunning = useWorkspaceStore((s) => s.studyPomodoroRunning);
  const addStudyCourse = useWorkspaceStore((s) => s.addStudyCourse);
  const updateStudyCourse = useWorkspaceStore((s) => s.updateStudyCourse);
  const deleteStudyCourse = useWorkspaceStore((s) => s.deleteStudyCourse);
  const addStudyAssignment = useWorkspaceStore((s) => s.addStudyAssignment);
  const updateStudyAssignment = useWorkspaceStore((s) => s.updateStudyAssignment);
  const deleteStudyAssignment = useWorkspaceStore((s) => s.deleteStudyAssignment);
  const toggleAssignmentChecklist = useWorkspaceStore((s) => s.toggleAssignmentChecklist);
  const addStudyExam = useWorkspaceStore((s) => s.addStudyExam);
  const updateStudyExam = useWorkspaceStore((s) => s.updateStudyExam);
  const deleteStudyExam = useWorkspaceStore((s) => s.deleteStudyExam);
  const addStudyBlock = useWorkspaceStore((s) => s.addStudyBlock);
  const deleteStudyBlock = useWorkspaceStore((s) => s.deleteStudyBlock);
  const setStudyGpaOverride = useWorkspaceStore((s) => s.setStudyGpaOverride);
  const startPomodoro = useWorkspaceStore((s) => s.startPomodoro);
  const pausePomodoro = useWorkspaceStore((s) => s.pausePomodoro);
  const resetPomodoro = useWorkspaceStore((s) => s.resetPomodoro);

  const [tab, setTab] = useState<Tab>(
    focus === 'planner' ? 'planner' : courseParam ? 'courses' : 'overview',
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(Date.now());
  const [gpaEdit, setGpaEdit] = useState(false);
  const [gpaValue, setGpaValue] = useState('');
  const [gpaError, setGpaError] = useState<string | null>(null);
  const [blockSheet, setBlockSheet] = useState(false);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockCourse, setBlockCourse] = useState('SE-302');
  const [blockDay, setBlockDay] = useState('Today');
  const [blockTime, setBlockTime] = useState('18:00');
  const [blockDuration, setBlockDuration] = useState('50');
  const [blockError, setBlockError] = useState<string | null>(null);
  const [timerNotice, setTimerNotice] = useState<string | null>(null);
  const [courseSheetOpen, setCourseSheetOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCredits, setCourseCredits] = useState('3');
  const [courseGrade, setCourseGrade] = useState('A');
  const [courseProfessor, setCourseProfessor] = useState('');
  const [courseSchedule, setCourseSchedule] = useState('');
  const [courseRoom, setCourseRoom] = useState('');
  const [courseError, setCourseError] = useState<string | null>(null);

  const [assignmentSheetOpen, setAssignmentSheetOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<AssignmentItem | null>(null);
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentCourse, setAssignmentCourse] = useState('');
  const [assignmentDue, setAssignmentDue] = useState('');
  const [assignmentWeight, setAssignmentWeight] = useState('');
  const [assignmentProgress, setAssignmentProgress] = useState('0');
  const [assignmentError, setAssignmentError] = useState<string | null>(null);

  const [examSheetOpen, setExamSheetOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamItem | null>(null);
  const [examCourse, setExamCourse] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDaysAway, setExamDaysAway] = useState('');
  const [examDateLabel, setExamDateLabel] = useState('');
  const [examRoom, setExamRoom] = useState('');
  const [examReadiness, setExamReadiness] = useState('50');
  const [examError, setExamError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind:'course'|'assignment'|'exam'|'block'; id:string; label:string } | null>(null);

  useEffect(() => { if (courseParam && focus !== 'planner' && quick !== 'new-study-block') setTab('courses'); }, [courseParam, focus, quick]);
  useEffect(() => { if (quick === 'new-study-block') { setTab('planner'); setBlockSheet(true); } }, [quick]);
  useEffect(() => { if (!pomodoroRunning) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [pomodoroRunning]);

  const computedGpa = useMemo(() => computeGpa(courses), [courses]);
  const gpa = gpaOverride ?? computedGpa;
  const remainingMs = pomodoroRunning && pomodoroEndMs ? Math.max(0, pomodoroEndMs - now) : pomodoroDurationMin * 60 * 1000;
  useEffect(() => { if (pomodoroRunning && pomodoroEndMs && pomodoroEndMs <= now) { resetPomodoro(25); setTimerNotice('Focus session complete. Take a short break, then start your next block.'); } }, [pomodoroEndMs, pomodoroRunning, now, resetPomodoro]);

  const backendMode = getSessionMode() === 'backend';
  const syncStatus = useSyncStore((s) => s.status);
  const syncError = useSyncStore((s) => s.error);
  const syncHydrated = useSyncStore((s) => s.hydrated);
  const studyLoading = backendMode && !syncHydrated && syncStatus === 'loading';
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationMessage, setMutationMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const runMutation = (label: string, work: () => void) => {
    if (mutationBusy) return;
    setMutationBusy(true); setMutationMessage(null);
    try { work(); setMutationMessage({ tone: 'success', text: label }); }
    catch (error) { setMutationMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The change could not be completed.' }); }
    finally { setMutationBusy(false); }
  };
  const openAddBlock = () => { setBlockTitle(''); setBlockCourse(courseParam ?? 'SE-302'); setBlockDay('Today'); setBlockTime('18:00'); setBlockDuration('50'); setBlockError(null); setBlockSheet(true); };
  const saveBlock = () => {
    if (!blockTitle.trim()) { setBlockError('Title is required.'); return; }
    runMutation('Study block saved and queued for sync.', () => {
      addStudyBlock({ title: blockTitle, courseCode: blockCourse || 'SE-302', day: blockDay || 'Today', time: blockTime || '18:00', durationMin: Number(blockDuration) || 50, status: 'queued' });
    });
    setBlockSheet(false);
  };

  const openNewCourse = () => { setEditingCourse(null); setCourseCode(''); setCourseTitle(''); setCourseCredits('3'); setCourseGrade('A'); setCourseProfessor(''); setCourseSchedule(''); setCourseRoom(''); setCourseError(null); setCourseSheetOpen(true); };
  const openEditCourse = (c: CourseItem) => { setEditingCourse(c); setCourseCode(c.code); setCourseTitle(c.title); setCourseCredits(String(c.credits)); setCourseGrade(c.grade); setCourseProfessor(c.professor); setCourseSchedule(c.schedule); setCourseRoom(c.room); setCourseError(null); setCourseSheetOpen(true); };
  const saveCourse = () => {
    if (!courseCode.trim()) { setCourseError('Course code is required.'); return; }
    if (!courseTitle.trim()) { setCourseError('Course title is required.'); return; }
    const credits = Number(courseCredits); if (!Number.isFinite(credits) || credits <= 0) { setCourseError('Credits must be greater than 0.'); return; }
    const payload = { code: courseCode, title: courseTitle, credits, grade: courseGrade || 'N/A', professor: courseProfessor || 'TBA', schedule: courseSchedule || 'TBA', room: courseRoom || 'TBA' };
    runMutation(editingCourse ? 'Course updated and queued for sync.' : 'Course saved and queued for sync.', () => {
      if (editingCourse) updateStudyCourse(editingCourse.code, { title: payload.title, credits: payload.credits, grade: payload.grade.trim().toUpperCase(), professor: payload.professor, schedule: payload.schedule, room: payload.room });
      else addStudyCourse(payload);
    });
    setCourseSheetOpen(false);
  };

  const openNewAssignment = () => { setEditingAssignment(null); setAssignmentTitle(''); setAssignmentCourse(courses[0]?.code ?? ''); setAssignmentDue('Today'); setAssignmentWeight('10%'); setAssignmentProgress('0'); setAssignmentError(null); setAssignmentSheetOpen(true); };
  const openEditAssignment = (a: AssignmentItem) => { setEditingAssignment(a); setAssignmentTitle(a.title); setAssignmentCourse(a.courseCode); setAssignmentDue(a.dueLabel); setAssignmentWeight(a.weight); setAssignmentProgress(String(Math.round(a.progress*100))); setAssignmentError(null); setAssignmentSheetOpen(true); };
  const saveAssignment = () => {
    if (!assignmentTitle.trim()) { setAssignmentError('Title is required.'); return; }
    const progress = Math.max(0, Math.min(100, Number(assignmentProgress))) / 100;
    const payload = { title: assignmentTitle, courseCode: assignmentCourse || 'COURSE', dueLabel: assignmentDue || 'TBD', weight: assignmentWeight || 'Ã¢â‚¬â€', progress };
    runMutation(editingAssignment ? 'Assignment updated and queued for sync.' : 'Assignment saved and queued for sync.', () => {
      if (editingAssignment) updateStudyAssignment(editingAssignment.id, payload); else addStudyAssignment(payload);
    });
    setAssignmentSheetOpen(false);
  };

  const openNewExam = () => { setEditingExam(null); setExamCourse(courses[0]?.code ?? ''); setExamTitle(''); setExamDaysAway('7'); setExamDateLabel('TBD'); setExamRoom(''); setExamReadiness('50'); setExamError(null); setExamSheetOpen(true); };
  const openEditExam = (e: ExamItem) => { setEditingExam(e); setExamCourse(e.courseCode); setExamTitle(e.title); setExamDaysAway(String(e.daysAway)); setExamDateLabel(e.dateLabel); setExamRoom(e.room); setExamReadiness(String(e.readiness ?? 50)); setExamError(null); setExamSheetOpen(true); };
  const saveExam = () => {
    if (!examTitle.trim()) { setExamError('Exam title is required.'); return; }
    const payload = { courseCode: examCourse || 'COURSE', title: examTitle, daysAway: Number(examDaysAway)||0, dateLabel: examDateLabel || 'TBD', room: examRoom || 'TBA', readiness: Number(examReadiness)||0 };
    runMutation(editingExam ? 'Exam updated and queued for sync.' : 'Exam saved and queued for sync.', () => {
      if (editingExam) updateStudyExam(editingExam.id, payload); else addStudyExam(payload);
    });
    setExamSheetOpen(false);
  };


  const confirmDeleteNow = () => {
    if (!confirmDelete) return;
    runMutation('Deleted and queued for sync.', () => {
      if (confirmDelete.kind === 'course') deleteStudyCourse(confirmDelete.id);
      if (confirmDelete.kind === 'assignment') deleteStudyAssignment(confirmDelete.id);
      if (confirmDelete.kind === 'exam') deleteStudyExam(confirmDelete.id);
      if (confirmDelete.kind === 'block') deleteStudyBlock(confirmDelete.id);
    });
    setConfirmDelete(null);
  };

  const askAi = (prompt: string) => router.navigate({ pathname: '/assistant', params: { prompt } });
  const nextExam = exams[0];

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.header}>
        <GlassIconButton accessibilityLabel="Go back" onPress={() => safeBack('/(tabs)/modules')} icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>M4 Ã‚Â· STUDY & EDUCATION</Text>
          <Text style={[type.headlineLarge, { color: colors.onSurface }]} numberOfLines={1}>Study</Text>
        </View>
        <GlassIconButton accessibilityLabel="Ask AI about study" onPress={() => askAi('Help me plan my study week around exams')} icon={<Sparkles size={18} color={colors.primary} strokeWidth={2} />} />
      </View>

      {(quick || focus || courseParam) ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium} style={{ borderColor: withAlpha(colors.primary, 0.3), backgroundColor: withAlpha(colors.primary, isDark ? 0.12 : 0.05) }}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>SHORTCUT RECEIVED</Text>
          <Text style={[type.bodySmall, { color: colors.onSurface, marginTop: 4 }]}>{[quick ? `Quick action Ã‚Â· ${quick === 'new-study-block' ? 'New study block' : quick}` : null, focus ? `Focus Ã‚Â· ${focus}` : null, courseParam ? `Course Ã‚Â· ${courseParam}` : null].filter(Boolean).join('  Ã‚Â·  ')}</Text>
        </LiquidGlassCard>
      ) : null}

      <GlassSegmentedControl options={TABS} value={tab} onChange={setTab} />
      {backendMode ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>{studyLoading ? 'Loading Study?' : syncStatus === 'syncing' ? 'Syncing Study?' : syncStatus === 'error' ? 'Study sync issue' : 'Backend synced'}</Text>
              <Text style={[type.bodySmall, { color: syncStatus === 'error' ? colors.error : colors.mutedText }]} numberOfLines={3}>{syncError ?? (syncHydrated ? 'Study data is loaded from the backend.' : 'Fetching your study data from the server.')}</Text>
            </View>
            {syncStatus === 'error' ? <GlassOutlinedButton label="Retry" onPress={() => { void refreshBackendWorkspace(); }} /> : null}
          </View>
          {studyLoading ? (<View style={{ gap: 8, marginTop: spacing.sm }}><SkeletonGlassBlock height={14} width="92%" /><SkeletonGlassBlock height={14} width="72%" /></View>) : null}
        </LiquidGlassCard>
      ) : null}
      {mutationMessage ? (<LiquidGlassCard padding={spacing.sm} radius={radii.medium}><Text style={[type.bodySmall, { color: mutationMessage.tone === 'error' ? colors.error : colors.success }]}>{mutationMessage.text}</Text></LiquidGlassCard>) : null}

      {tab === 'overview' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.gpaRow}>
              <CircularProgressRing value={Math.min(gpa / 4, 1)} size={104} strokeWidth={9}>
                <Text style={[type.monoMedium, { color: colors.onSurface }]}>{gpa.toFixed(2)}</Text>
                <Text style={[type.labelSmall, { color: colors.mutedText }]}>GPA</Text>
              </CircularProgressRing>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Term GPA</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{gpaOverride !== null ? 'Manual override active' : `Calculated from ${courses.length} courses`}</Text>
                <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                  <GlassChip label="Edit GPA" selected={gpaEdit} onPress={() => { setGpaValue(String(gpa)); setGpaError(null); setGpaEdit((v) => !v); }} />
                  {gpaOverride !== null ? <GlassChip label="Use calculated" selected={false} onPress={() => setStudyGpaOverride(null)} /> : null}
                </View>
              </View>
            </View>
            {gpaEdit ? (
              <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
                <GlassTextField label="GPA override (0.0 - 4.0)" value={gpaValue} onChangeText={(v) => { setGpaValue(v); setGpaError(null); }} placeholder="3.87" keyboardType="decimal-pad" />
                {gpaError ? <Text style={[type.bodySmall, { color: colors.error }]}>{gpaError}</Text> : null}
                <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' }}>
                  <GlassOutlinedButton label="Cancel" onPress={() => { setGpaError(null); setGpaEdit(false); }} />
                  <GlassPrimaryButton label="Save" onPress={() => { const n = Number(gpaValue); if (!Number.isFinite(n) || n < 0 || n > 4) { setGpaError('Enter a GPA between 0.0 and 4.0.'); return; } setStudyGpaOverride(Math.round(n*100)/100); setGpaError(null); setGpaEdit(false); }} />
                </View>
              </View>
            ) : null}
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Exam countdown</Text>
              <GlassPillBadge label={nextExam ? `${nextExam.daysAway}d next` : 'No exams'} tone="accent" />
              <GlassPrimaryButton label="Add" onPress={openNewExam} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {exams.map((exam) => (
                <View key={exam.id} style={[styles.examRow, { borderColor: colors.borderSubtle }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{exam.courseCode} Ã‚Â· {exam.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>{exam.dateLabel} Ã‚Â· {exam.room}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.days, { color: colors.primary }]}>{exam.daysAway}d</Text>
                    <Text style={[type.labelSmall, { color: colors.mutedText }]}>{exam.readiness ?? 0}% ready</Text>
                  </View>
                </View>
              ))}
            </View>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Course roster</Text>
              <GlassChip label="See all" selected={false} onPress={() => setTab('courses')} />
            </View>
            <View style={{ gap: spacing.xs }}>
              {courses.slice(0,2).map((c) => (
                <Text key={c.code} style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{c.code} Ã‚Â· {c.title} Ã‚Â· {c.grade}</Text>
              ))}
            </View>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Quick actions</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <GlassChip label="Ask AI" selected={false} onPress={() => askAi('What should I focus on for my next exam?')} />
              <GlassChip label="Plan study week" selected={false} onPress={() => askAi('Plan my study week around exams')} />
              <GlassChip label="New study block" selected={false} onPress={() => { setTab('planner'); openAddBlock(); }} />
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'courses' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Course roster</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>GPA {gpa.toFixed(2)}</Text>
              <GlassPrimaryButton label="Add" onPress={openNewCourse} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {courses.map((c) => (
                <LiquidGlassCard key={c.code} padding={spacing.md} radius={radii.medium}>
                  <View style={styles.courseRow}>
                    <View style={[styles.courseIcon, { backgroundColor: withAlpha(colors.primary, isDark ? 0.18 : 0.1) }]}><BookOpen size={16} color={colors.primary} strokeWidth={2} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{c.code} Ã‚Â· {c.title}</Text>
                      <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{c.credits} credits Ã‚Â· {c.schedule} Ã‚Â· {c.room}</Text>
                      <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{c.professor}</Text>
                    </View>
                    <GlassPillBadge label={c.grade} tone={c.grade.startsWith('A') ? 'success' : 'warning'} />
                  </View>
                  <View style={styles.courseActions}>
                    <GlassIconButton accessibilityLabel={`Edit ${c.code}`} size={40} onPress={() => openEditCourse(c)} icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />} />
                    <GlassIconButton accessibilityLabel={`Delete ${c.code}`} size={40} onPress={() => setConfirmDelete({ kind:'course', id:c.code, label:c.code })} icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />} />
                  </View>
                </LiquidGlassCard>
              ))}
              {courses.length === 0 ? <Text style={[type.bodyMedium, { color: colors.mutedText }]}>No courses yet. Add one to track GPA and schedule.</Text> : null}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'tasks' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Assignments & homework</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>{assignments.length} items</Text>
              <GlassPrimaryButton label="Add" onPress={openNewAssignment} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {assignments.map((a) => {
                const open = !!expanded[a.id];
                return (
                  <LiquidGlassCard key={a.id} padding={spacing.md} radius={radii.medium}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Toggle ${a.title}`} onPress={() => setExpanded((p) => ({ ...p, [a.id]: !p[a.id] }))} style={styles.assignmentHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{a.title}</Text>
                        <Text style={[type.bodySmall, { color: colors.mutedText }]}>{a.courseCode} Ã‚Â· {a.dueLabel} Ã‚Â· {a.weight}</Text>
                      </View>
                      <View style={{ alignItems: 'center', gap: 6 }}>
                        <Text style={[type.labelSmall, { color: colors.primary }]}>{Math.round(a.progress * 100)}%</Text>
                        {open ? <ChevronUp size={16} color={colors.mutedText} /> : <ChevronDown size={16} color={colors.mutedText} />}
                      </View>
                    </Pressable>
                    <View style={{ marginTop: spacing.sm }}>
                      <GlassProgressBar value={a.progress} height={8} />
                    </View>
                    {open && a.checklist?.length ? (
                      <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
                        {a.checklist.map((item) => (
                          <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked: item.done }} accessibilityLabel={item.label} onPress={() => toggleAssignmentChecklist(a.id, item.id)} style={styles.checkRow}>
                            <View style={[styles.checkBox, { borderColor: item.done ? colors.success : colors.borderSubtle, backgroundColor: item.done ? withAlpha(colors.success, 0.18) : 'transparent' }]}>
                              {item.done ? <Text style={{ color: colors.success, fontFamily: fontFamily.semibold, fontSize: fontSizes.xs, lineHeight: lineHeights.xs }}>Ã¢Å“â€œ</Text> : null}
                            </View>
                            <Text style={[type.bodyMedium, { color: colors.onSurface, textDecorationLine: item.done ? 'line-through' : 'none', opacity: item.done ? 0.65 : 1, flex: 1 }]}>{item.label}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </LiquidGlassCard>
                );
              })}
              {assignments.length === 0 ? <Text style={[type.bodyMedium, { color: colors.mutedText }]}>No assignments yet. Add one to track homework and checklist progress.</Text> : null}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'planner' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Pomodoro timer</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{pomodoroRunning ? 'Focus session running' : 'Ready when you are'}</Text>
              </View>
              <GlassPillBadge label={`${pomodoroDurationMin || 25}:00`} tone="accent" />
            </View>
            <View style={{ alignItems: 'center', gap: spacing.md }}>
              {timerNotice ? (
                <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.medium, backgroundColor: withAlpha(colors.success, 0.14) }}>
                  <Text style={[type.bodySmall, { color: colors.success, textAlign:'center' }]}>{timerNotice}</Text>
                </View>
              ) : null}
              <Text style={[styles.timer, { color: colors.onSurface }]}>{fmtTime(remainingMs)}</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                {!pomodoroRunning ? (
                  <GlassPrimaryButton label="Start" onPress={() => { setTimerNotice(null); startPomodoro(pomodoroDurationMin || 25); }} />
                ) : (
                  <GlassOutlinedButton label="Pause" onPress={() => pausePomodoro(remainingMs)} />
                )}
                <GlassOutlinedButton label="Reset" onPress={() => { resetPomodoro(25); setNow(Date.now()); setTimerNotice(null); }} />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                {[25, 45, 60].map((m) => (
                  <GlassChip key={m} label={`${m}m`} selected={pomodoroDurationMin === m && !pomodoroRunning} onPress={() => { resetPomodoro(m); setNow(Date.now()); }} />
                ))}
              </View>
            </View>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Study plan blocks</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{blocks.length} blocks</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={openAddBlock} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {blocks.map((b) => (
                <View key={b.id} style={[styles.blockRow, { borderColor: colors.borderSubtle }]}>
                  <Clock size={16} color={colors.primary} strokeWidth={2} />
                  <View style={{ flex: 1 }}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{b.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>{b.courseCode} Ã‚Â· {b.day} {b.time} Ã‚Â· {b.durationMin} min</Text>
                  </View>
                  <GlassPillBadge label={b.status} tone={b.status === 'completed' ? 'success' : 'default'} />
                  <GlassIconButton accessibilityLabel={`Delete ${b.title}`} size={32} onPress={() => setConfirmDelete({ kind:'block', id:b.id, label:b.title })} icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />} />
                </View>
              ))}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      <FormSheet visible={courseSheetOpen} title={editingCourse ? `Edit ${editingCourse.code}` : 'Add course'} onClose={() => setCourseSheetOpen(false)} onSave={saveCourse} saveLabel={editingCourse ? 'Save' : 'Add'}>
        <GlassTextField label="Course code" value={courseCode} onChangeText={setCourseCode} placeholder="SE-302" />
        <GlassTextField label="Title" value={courseTitle} onChangeText={setCourseTitle} placeholder="Software Architecture & Design" />
        <GlassTextField label="Credits" value={courseCredits} onChangeText={setCourseCredits} placeholder="3" keyboardType="decimal-pad" />
        <GlassTextField label="Grade (A, A-, B+...)" value={courseGrade} onChangeText={setCourseGrade} placeholder="A" />
        <GlassTextField label="Professor" value={courseProfessor} onChangeText={setCourseProfessor} placeholder="Dr. Name" />
        <GlassTextField label="Schedule" value={courseSchedule} onChangeText={setCourseSchedule} placeholder="Mon/Wed Ã¢â‚¬Â¢ 10:00 AM" />
        <GlassTextField label="Room" value={courseRoom} onChangeText={setCourseRoom} placeholder="Eng-204" />
        {courseError ? <Text style={[type.bodySmall, { color: colors.error }]}>{courseError}</Text> : null}
      </FormSheet>

      <FormSheet visible={assignmentSheetOpen} title={editingAssignment ? 'Edit assignment' : 'Add assignment'} onClose={() => setAssignmentSheetOpen(false)} onSave={saveAssignment} saveLabel={editingAssignment ? 'Save' : 'Add'}>
        <GlassTextField label="Title" value={assignmentTitle} onChangeText={setAssignmentTitle} placeholder="Assignment title" />
        <GlassTextField label="Course code" value={assignmentCourse} onChangeText={setAssignmentCourse} placeholder="SE-302" />
        <GlassTextField label="Due label" value={assignmentDue} onChangeText={setAssignmentDue} placeholder="Today Ã¢â‚¬Â¢ 14:00" />
        <GlassTextField label="Weight" value={assignmentWeight} onChangeText={setAssignmentWeight} placeholder="15%" />
        <GlassTextField label="Progress (0-100)" value={assignmentProgress} onChangeText={setAssignmentProgress} placeholder="0" keyboardType="decimal-pad" />
        {assignmentError ? <Text style={[type.bodySmall, { color: colors.error }]}>{assignmentError}</Text> : null}
      </FormSheet>

      <FormSheet visible={examSheetOpen} title={editingExam ? 'Edit exam' : 'Add exam'} onClose={() => setExamSheetOpen(false)} onSave={saveExam} saveLabel={editingExam ? 'Save' : 'Add'}>
        <GlassTextField label="Course code" value={examCourse} onChangeText={setExamCourse} placeholder="CS-401" />
        <GlassTextField label="Exam title" value={examTitle} onChangeText={setExamTitle} placeholder="Applied Machine Learning Final" />
        <GlassTextField label="Days away" value={examDaysAway} onChangeText={setExamDaysAway} placeholder="13" keyboardType="decimal-pad" />
        <GlassTextField label="Date label" value={examDateLabel} onChangeText={setExamDateLabel} placeholder="Dec 28 Ã¢â‚¬Â¢ 09:00" />
        <GlassTextField label="Room" value={examRoom} onChangeText={setExamRoom} placeholder="CS-108" />
        <GlassTextField label="Readiness (0-100)" value={examReadiness} onChangeText={setExamReadiness} placeholder="72" keyboardType="decimal-pad" />
        {examError ? <Text style={[type.bodySmall, { color: colors.error }]}>{examError}</Text> : null}
      </FormSheet>

      <FormSheet visible={blockSheet} title="Add study block" onClose={() => setBlockSheet(false)} onSave={saveBlock} saveLabel="Add">
        <GlassTextField label="Title" value={blockTitle} onChangeText={setBlockTitle} placeholder="CS-401 revision" />
        <GlassTextField label="Course code" value={blockCourse} onChangeText={setBlockCourse} placeholder="CS-401" />
        <GlassTextField label="Day" value={blockDay} onChangeText={setBlockDay} placeholder="Today" />
        <GlassTextField label="Time" value={blockTime} onChangeText={setBlockTime} placeholder="18:00" />
        <GlassTextField label="Duration (minutes)" value={blockDuration} onChangeText={setBlockDuration} placeholder="50" keyboardType="decimal-pad" />
        {blockError ? <Text style={[type.bodySmall, { color: colors.error }]}>{blockError}</Text> : null}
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
  gpaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  examRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  days: { fontFamily: fontFamily.semibold, fontSize: fontSizes.xl, lineHeight: lineHeights.xl },
  courseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  courseActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 0, marginTop: spacing.xs, marginRight: -4 },
  courseIcon: { width: 34, height: 34, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  assignmentHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkBox: { width: 22, height: 22, borderRadius: radii.extraSmall, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  timer: { fontFamily: fontFamily.semibold, fontSize: fontSizes.timer, lineHeight: lineHeights.timer, letterSpacing: 1 },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { maxHeight: '88%', paddingBottom: spacing.lg },
  sheetHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: radii.pill, backgroundColor: 'rgba(128,128,128,0.35)', marginTop: spacing.sm, marginBottom: spacing.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  sheetContent: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
});
