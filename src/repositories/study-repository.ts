import {
  createAssignment,
  createBlock,
  createCourse,
  createExam,
  deleteAssignment,
  deleteBlock,
  deleteCourse,
  deleteExam,
  fetchStudySnapshot,
  updateAssignment,
  updateBlock,
  updateCourse,
  updateExam,
} from '@/api/study';
import type {
  AssignmentDto,
  BlockDto,
  CourseDto,
  ExamDto,
} from '@/api/contracts';
import type {
  AssignmentChecklistItem,
  AssignmentItem,
  CourseItem,
  ExamItem,
  StudyBlockItem,
} from '@/data/mock-data';
import type { SyncCollection, SyncModule } from '@/repositories/sync-engine';
import { asNumber, asString, parseJsonArray } from '@/repositories/helpers';

function mapChecklist(raw: unknown): AssignmentChecklistItem[] {
  const items = parseJsonArray<any>(raw);
  return items
    .map((item, index) => {
      if (!item || typeof item !== 'object') return null;
      const label = asString((item as any).label ?? (item as any).title);
      if (!label) return null;
      return {
        id: asString((item as any).id, `check-${index}`),
        label,
        done: Boolean((item as any).done),
      };
    })
    .filter((item): item is AssignmentChecklistItem => item !== null);
}

function mapCourse(dto: CourseDto): CourseItem {
  return {
    code: asString(dto.code),
    title: asString(dto.title),
    credits: asNumber(dto.credits),
    grade: asString(dto.grade, 'N/A'),
    professor: asString(dto.professor, 'TBA') || 'TBA',
    schedule: asString(dto.schedule, 'TBA') || 'TBA',
    room: asString(dto.room, 'TBA') || 'TBA',
  };
}

function mapAssignment(dto: AssignmentDto): AssignmentItem {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    courseCode: asString(dto.courseCode),
    dueLabel: asString(dto.dueLabel, 'TBD') || 'TBD',
    weight: asString(dto.weight, '—') || '—',
    progress: Math.max(0, Math.min(1, asNumber(dto.progress))),
    checklist: mapChecklist(dto.checklistJson),
  };
}

function mapExam(dto: ExamDto): ExamItem {
  return {
    id: asString(dto.id),
    courseCode: asString(dto.courseCode),
    title: asString(dto.title),
    daysAway: Math.max(0, Math.round(asNumber(dto.daysAway))),
    dateLabel: asString(dto.dateLabel, 'TBD') || 'TBD',
    room: asString(dto.room, 'TBA') || 'TBA',
    readiness: Math.max(0, Math.min(100, Math.round(asNumber(dto.readiness)))),
  };
}

function mapBlock(dto: BlockDto): StudyBlockItem {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    courseCode: asString(dto.courseCode),
    day: asString(dto.day),
    time: asString(dto.time),
    durationMin: Math.max(5, asNumber(dto.durationMin, 25)),
    status: dto.status === 'completed' ? 'completed' : 'queued',
  };
}

const courses: SyncCollection = {
  key: 'study.courses',
  stateKey: 'studyCourses',
  keyOf: (item: CourseItem) => item.code,
  serverKeyOf: (dto: CourseDto) => asString(dto.id),
  select: (snapshot) => snapshot.courses ?? [],
  mapServer: (dto: CourseDto) => mapCourse(dto),
  create: (item: CourseItem) =>
    createCourse({
      code: item.code,
      title: item.title,
      credits: item.credits,
      grade: item.grade,
      professor: item.professor,
      schedule: item.schedule,
      room: item.room,
    }),
  update: (_id, item: CourseItem) =>
    updateCourse(_id, {
      code: item.code,
      title: item.title,
      credits: item.credits,
      grade: item.grade,
      professor: item.professor,
      schedule: item.schedule,
      room: item.room,
    }),
  remove: (id) => deleteCourse(id),
};

const assignments: SyncCollection = {
  key: 'study.assignments',
  stateKey: 'studyAssignments',
  select: (snapshot) => snapshot.assignments ?? [],
  mapServer: (dto: AssignmentDto) => mapAssignment(dto),
  create: (item: AssignmentItem) =>
    createAssignment({
      title: item.title,
      courseCode: item.courseCode,
      dueLabel: item.dueLabel,
      weight: item.weight,
      progress: item.progress,
      checklistJson: JSON.stringify(item.checklist ?? []),
    }),
  update: (id, item: AssignmentItem) =>
    updateAssignment(id, {
      title: item.title,
      courseCode: item.courseCode,
      dueLabel: item.dueLabel,
      weight: item.weight,
      progress: item.progress,
      checklistJson: JSON.stringify(item.checklist ?? []),
    }),
  remove: (id) => deleteAssignment(id),
};

const exams: SyncCollection = {
  key: 'study.exams',
  stateKey: 'studyExams',
  select: (snapshot) => snapshot.exams ?? [],
  mapServer: (dto: ExamDto) => mapExam(dto),
  create: (item: ExamItem) =>
    createExam({
      courseCode: item.courseCode,
      title: item.title,
      daysAway: item.daysAway,
      dateLabel: item.dateLabel,
      room: item.room,
      readiness: item.readiness ?? 0,
    }),
  update: (id, item: ExamItem) =>
    updateExam(id, {
      courseCode: item.courseCode,
      title: item.title,
      daysAway: item.daysAway,
      dateLabel: item.dateLabel,
      room: item.room,
      readiness: item.readiness ?? 0,
    }),
  remove: (id) => deleteExam(id),
};

const blocks: SyncCollection = {
  key: 'study.blocks',
  stateKey: 'studyStudyBlocks',
  select: (snapshot) => snapshot.blocks ?? [],
  mapServer: (dto: BlockDto) => mapBlock(dto),
  create: (item: StudyBlockItem) =>
    createBlock({
      title: item.title,
      courseCode: item.courseCode,
      day: item.day,
      time: item.time,
      durationMin: item.durationMin,
      status: item.status,
    }),
  update: (id, item: StudyBlockItem) =>
    updateBlock(id, {
      title: item.title,
      courseCode: item.courseCode,
      day: item.day,
      time: item.time,
      durationMin: item.durationMin,
      status: item.status,
    }),
  remove: (id) => deleteBlock(id),
};

export const studySyncModule: SyncModule = {
  id: 'study',
  fetchSnapshot: fetchStudySnapshot,
  collections: [courses, assignments, exams, blocks],
  extraHydratePatch: () => ({
    studyGpaOverride: null,
  }),
};
