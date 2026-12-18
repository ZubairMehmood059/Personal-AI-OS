import type { AssignmentItem, CourseItem, ExamItem, StudyBlockItem } from '@/data/mock-data';

const GRADE_POINTS: Record<string, number> = {
  'A+': 4,
  A: 4,
  'A-': 3.7,
  'B+': 3.3,
  B: 3,
  'B-': 2.7,
  'C+': 2.3,
  C: 2,
  'C-': 1.7,
  D: 1,
  F: 0,
};

export function computeGpa(courses: CourseItem[]): number {
  let points = 0;
  let credits = 0;
  for (const course of courses) {
    const gp = GRADE_POINTS[course.grade.trim().toUpperCase()];
    if (gp === undefined) continue;
    points += gp * course.credits;
    credits += course.credits;
  }
  return credits > 0 ? Math.round((points / credits) * 100) / 100 : 0;
}

export function getStudySummary(input: {
  courses: CourseItem[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  studyBlocks: StudyBlockItem[];
  gpaOverride: number | null;
}) {
  const gpa = input.gpaOverride ?? computeGpa(input.courses);
  const assignmentsDue = input.assignments.filter((assignment) => assignment.progress < 1).length;
  const studyBlocksQueued = input.studyBlocks.filter((block) => block.status === 'queued').length;
  const academicPulse =
    input.assignments.length > 0
      ? input.assignments.reduce((sum, assignment) => sum + Math.max(0, Math.min(1, assignment.progress)), 0) /
        input.assignments.length
      : 0;
  const nextExam = [...input.exams].sort((a, b) => a.daysAway - b.daysAway)[0] ?? null;
  return {
    gpa,
    assignmentsDue,
    studyBlocksQueued,
    academicPulse,
    nextExam,
  };
}

export function getTodaysClasses(courses: CourseItem[], now: Date = new Date()) {
  const day = now.toLocaleDateString('en-US', { weekday: 'short' }); // Mon, Tue...
  return courses.filter((course) => course.schedule.includes(day));
}
