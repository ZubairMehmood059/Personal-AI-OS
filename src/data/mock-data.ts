/**
 * Canonical seed data for the Personal AI OS UI.
 *
 * Values follow `design.md` §2.5 (`MockData.kt` seed profile and counts) and
 * the approved dashboard reference screenshots. Every surface (Home, Modules
 * Hub, global search, module previews) reads from this single source so the
 * numbers stay consistent until the backend endpoints are wired in.
 */

import { getWorkspaceDocumentPreview } from '@/lib/workspace';

export type ModuleId =
  | 'assistant'
  | 'finance'
  | 'productivity'
  | 'study'
  | 'career'
  | 'workspace'
  | 'automation';

export type ModuleCode = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7';

export interface ModuleMeta {
  id: ModuleId;
  code: ModuleCode;
  /** Compact name used in navigation and grids. */
  name: string;
  /** Full module title used in the hub and module shell. */
  fullName: string;
  description: string;
  route: string;
}

export const MODULES: ModuleMeta[] = [
  {
    id: 'assistant',
    code: 'M1',
    name: 'Assistant',
    fullName: 'AI Assistant',
    description: 'Conversations, proposals and quick commands',
    route: '/assistant',
  },
  {
    id: 'finance',
    code: 'M2',
    name: 'Finance',
    fullName: 'Personal Finance',
    description: 'Balances, budgets and savings goals',
    route: '/module/finance',
  },
  {
    id: 'productivity',
    code: 'M3',
    name: 'Productivity',
    fullName: 'Life & Productivity',
    description: 'Tasks, calendar, routines and notes',
    route: '/module/productivity',
  },
  {
    id: 'study',
    code: 'M4',
    name: 'Study',
    fullName: 'Study & Education',
    description: 'Courses, assignments and focus blocks',
    route: '/module/study',
  },
  {
    id: 'career',
    code: 'M5',
    name: 'Career',
    fullName: 'Career & Growth',
    description: 'Skills, roadmap and applications',
    route: '/module/career',
  },
  {
    id: 'workspace',
    code: 'M6',
    name: 'Workspace',
    fullName: 'Digital Workspace',
    description: 'Documents, folders and AI summaries',
    route: '/module/workspace',
  },
  {
    id: 'automation',
    code: 'M7',
    name: 'Automation',
    fullName: 'Automation Engine',
    description: 'Permissioned rules, templates and logs',
    route: '/module/automation',
  },
];

export const MODULE_ORDER: ModuleId[] = MODULES.map((module) => module.id);

export const MODULE_BY_ID: Record<ModuleId, ModuleMeta> = MODULES.reduce(
  (accumulator, module) => {
    accumulator[module.id] = module;
    return accumulator;
  },
  {} as Record<ModuleId, ModuleMeta>,
);

export function isModuleId(value: string | undefined): value is ModuleId {
  return Boolean(value && value in MODULE_BY_ID);
}

/* ------------------------------------------------------------------------- */
/* Identity                                                                   */
/* ------------------------------------------------------------------------- */

export const CANONICAL_PROFILE = {
  fullName: 'Zain Alam',
  firstName: 'Zain',
  email: 'zain.alam@university.edu',
  university: 'National University of Sciences',
  major: 'B.S. Software Engineering',
  semester: 'Semester 7 · Senior Year',
  focusAreas: ['Academic Excellence', 'Budget Discipline', 'Deep Focus'],
  assistantTone: 'Concise & Analytical',
} as const;

/* ------------------------------------------------------------------------- */
/* M2 — Personal Finance                                                      */
/* ------------------------------------------------------------------------- */

export type TransactionType = 'income' | 'expense' | 'savings' | 'transfer';

export interface FinanceBudget {
  id: string;
  category: string;
  spent: number;
  limit: number;
}

export interface FinanceGoal {
  id: string;
  name: string;
  saved: number;
  target: number;
}

export interface FinanceAccount {
  id: string;
  name: string;
  kind: 'checking' | 'savings';
  balance: number;
}

export interface FinanceTransaction {
  id: string;
  title: string;
  category: string;
  amount: number;
  type: TransactionType;
  dateLabel: string;
}

export const FINANCE = {
  totalBalance: 3550.5,
  monthlyIncome: 2130,
  monthlyExpenses: 1059,
  budgetSpent: 1211,
  budgetTotal: 1470,
  accounts: [
    { id: 'acc-checking', name: 'Base Checking', kind: 'checking', balance: 2480 },
    { id: 'acc-savings', name: 'High-Yield Savings', kind: 'savings', balance: 1070.5 },
  ] as FinanceAccount[],
  budgets: [
    { id: 'bud-food', category: 'Food & Dining', spent: 482, limit: 520 },
    { id: 'bud-software', category: 'Software & Tools', spent: 138, limit: 160 },
    { id: 'bud-books', category: 'Books & Supplies', spent: 226, limit: 260 },
    { id: 'bud-transit', category: 'Transit', spent: 96, limit: 140 },
    { id: 'bud-leisure', category: 'Leisure', spent: 269, limit: 390 },
  ] as FinanceBudget[],
  goals: [
    { id: 'goal-emergency', name: 'Emergency Fund', saved: 1800, target: 3000 },
    { id: 'goal-macbook', name: 'MacBook Upgrade', saved: 920, target: 2200 },
    { id: 'goal-summit', name: 'Summer Summit', saved: 450, target: 1200 },
  ] as FinanceGoal[],
  transactions: [
    {
      id: 'tx-allowance',
      title: 'Monthly Allowance',
      category: 'Income',
      amount: 1500,
      type: 'income',
      dateLabel: 'Nov 01',
    },
    {
      id: 'tx-freelance',
      title: 'Freelance UI Project',
      category: 'Income',
      amount: 630,
      type: 'income',
      dateLabel: 'Nov 12',
    },
    {
      id: 'tx-rent',
      title: 'Monthly Rent',
      category: 'Housing',
      amount: 650,
      type: 'expense',
      dateLabel: 'Nov 03',
    },
    {
      id: 'tx-grocery',
      title: 'Organic Market & Grocery',
      category: 'Food & Dining',
      amount: 142.8,
      type: 'expense',
      dateLabel: 'Yesterday',
    },
    {
      id: 'tx-ide',
      title: 'IDE Pro Subscription',
      category: 'Software & Tools',
      amount: 24.99,
      type: 'expense',
      dateLabel: 'Nov 14',
    },
    {
      id: 'tx-transit',
      title: 'Metro & Ride Share',
      category: 'Transit',
      amount: 49,
      type: 'expense',
      dateLabel: 'Nov 18',
    },
    {
      id: 'tx-books',
      title: 'Reference Textbooks',
      category: 'Books & Supplies',
      amount: 68.71,
      type: 'expense',
      dateLabel: 'Nov 20',
    },
    {
      id: 'tx-leisure',
      title: 'Weekend Leisure',
      category: 'Leisure',
      amount: 123.5,
      type: 'expense',
      dateLabel: 'Nov 24',
    },
  ] as FinanceTransaction[],
};

/* ------------------------------------------------------------------------- */
/* M3 — Life & Productivity                                                   */
/* ------------------------------------------------------------------------- */

export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface TaskItem {
  id: string;
  title: string;
  dueLabel: string;
  time: string;
  priority: TaskPriority;
  completed: boolean;
  courseCode?: string;
}

/** True when the task belongs to today's plan (used for briefing counts). */
export const TASKS: TaskItem[] = [
  {
    id: 'task-1',
    title: 'Finalize SE-302 Architecture Diagram',
    dueLabel: 'Today',
    time: '14:00',
    priority: 'HIGH',
    completed: false,
    courseCode: 'SE-302',
  },
  {
    id: 'task-2',
    title: 'Review CS-401 Attention Paper',
    dueLabel: 'Today',
    time: '17:30',
    priority: 'HIGH',
    completed: false,
    courseCode: 'CS-401',
  },
  {
    id: 'task-3',
    title: 'Submit Monthly Rent Receipt',
    dueLabel: 'Today',
    time: '19:00',
    priority: 'MEDIUM',
    completed: true,
  },
  {
    id: 'task-4',
    title: 'Prepare MATH-210 Problem Set',
    dueLabel: 'Today',
    time: '21:00',
    priority: 'HIGH',
    completed: false,
    courseCode: 'MATH-210',
  },
  {
    id: 'task-5',
    title: 'Update Portfolio Case Study',
    dueLabel: 'Tomorrow',
    time: '10:00',
    priority: 'MEDIUM',
    completed: false,
  },
  {
    id: 'task-6',
    title: 'Book Career Centre Mock Interview',
    dueLabel: 'Tomorrow',
    time: '15:30',
    priority: 'LOW',
    completed: false,
  },
  {
    id: 'task-7',
    title: 'Backup Workspace Notes',
    dueLabel: 'Friday',
    time: '18:00',
    priority: 'LOW',
    completed: false,
  },
];

/** The three pinned rows shown in the Home Priority Tasks card. */
export const HOME_PRIORITY_TASK_IDS = ['task-1', 'task-2', 'task-3'];

export interface ClassItem {
  code: string;
  title: string;
  days: string;
  time: string;
  room: string;
}

export const TODAYS_CLASSES: ClassItem[] = [
  {
    code: 'SE-302',
    title: 'Software Architecture & Design',
    days: 'Mon/Wed',
    time: '10:00 AM',
    room: 'Eng-204',
  },
  {
    code: 'CS-401',
    title: 'Applied Machine Learning',
    days: 'Tue/Thu',
    time: '11:30 AM',
    room: 'CS-108',
  },
];

export interface SimpleEntry {
  id: string;
  title: string;
  meta: string;
}

export const PRODUCTIVITY = {
  tasks: TASKS,
  reminders: [
    { id: 'rem-1', title: 'SE-302 diagram review', meta: 'Today · 13:30' },
    { id: 'rem-2', title: 'CS-401 exam revision plan', meta: 'Today · 20:00' },
    { id: 'rem-3', title: 'Rent receipt follow-up', meta: 'Tomorrow · 09:00' },
  ] as SimpleEntry[],
  routines: [
    { id: 'routine-1', title: 'Morning deep work', meta: '12 day streak' },
    { id: 'routine-2', title: 'Inbox zero', meta: '5 day streak' },
    { id: 'routine-3', title: 'Evening walk', meta: '8 day streak' },
    { id: 'routine-4', title: 'Weekly review', meta: '3 week streak' },
  ] as SimpleEntry[],
  notes: [
    { id: 'note-1', title: 'SE-302 architecture decisions', meta: 'Updated 2h ago' },
    { id: 'note-2', title: 'Internship application log', meta: 'Updated yesterday' },
    { id: 'note-3', title: 'November spending reflections', meta: 'Updated 2d ago' },
  ] as SimpleEntry[],
  goals: [
    { id: 'pgoal-1', title: 'Finish semester with 3.9+ GPA', meta: '75% complete' },
    { id: 'pgoal-2', title: 'Build a consistent 6am routine', meta: '60% complete' },
    { id: 'pgoal-3', title: 'Save $1,200 this semester', meta: '68% complete' },
  ] as SimpleEntry[],
};

/* ------------------------------------------------------------------------- */
/* M4 — Study & Education                                                     */
/* ------------------------------------------------------------------------- */

export interface CourseItem {
  code: string;
  title: string;
  credits: number;
  grade: string;
  professor: string;
  schedule: string;
  room: string;
}

export interface AssignmentChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface AssignmentItem {
  id: string;
  title: string;
  courseCode: string;
  dueLabel: string;
  weight: string;
  progress: number;
  checklist?: AssignmentChecklistItem[];
}

export interface ExamItem {
  id: string;
  courseCode: string;
  title: string;
  daysAway: number;
  dateLabel: string;
  room: string;
  /** Current preparation readiness percentage (0–100). */
  readiness?: number;
}

export interface StudyBlockItem {
  id: string;
  title: string;
  courseCode: string;
  day: string;
  time: string;
  durationMin: number;
  status: 'queued' | 'completed';
}

export const STUDY_COURSES: CourseItem[] = [
  {
    code: 'SE-302',
    title: 'Software Architecture & Design',
    credits: 3,
    grade: 'A',
    professor: 'Dr. S. Khan',
    schedule: 'Mon/Wed · 10:00 AM',
    room: 'Eng-204',
  },
  {
    code: 'CS-401',
    title: 'Applied Machine Learning',
    credits: 3,
    grade: 'A-',
    professor: 'Dr. M. Raza',
    schedule: 'Tue/Thu · 11:30 AM',
    room: 'CS-108',
  },
  {
    code: 'CS-412',
    title: 'Computer Networks',
    credits: 3,
    grade: 'A',
    professor: 'Dr. A. Malik',
    schedule: 'Mon/Wed · 1:00 PM',
    room: 'CS-203',
  },
  {
    code: 'MATH-210',
    title: 'Linear Algebra & Applications',
    credits: 3,
    grade: 'B+',
    professor: 'Dr. N. Ahmed',
    schedule: 'Fri · 9:00 AM',
    room: 'Math-105',
  },
];

export const STUDY = {
  gpa: 3.87,
  gpaProgress: 0.76,
  academicPulse: 0.75,
  assignmentsDue: 2,
  studyBlocksQueued: 2,
  courses: STUDY_COURSES,
  assignments: [
    {
      id: 'asg-1',
      title: 'SE-302 Architecture Diagram',
      courseCode: 'SE-302',
      dueLabel: 'Today · 14:00',
      weight: '15%',
      progress: 0.7,
      checklist: [
        { id: 'asg-1-c1', label: 'Component diagram drafted', done: true },
        { id: 'asg-1-c2', label: 'Sequence flow annotated', done: true },
        { id: 'asg-1-c3', label: 'Export final PDF', done: false },
      ],
    },
    {
      id: 'asg-2',
      title: 'CS-401 Attention Paper Review',
      courseCode: 'CS-401',
      dueLabel: 'Today · 17:30',
      weight: '10%',
      progress: 0.35,
      checklist: [
        { id: 'asg-2-c1', label: 'Read abstract + method', done: true },
        { id: 'asg-2-c2', label: 'Summarize key findings', done: false },
        { id: 'asg-2-c3', label: 'Write critique notes', done: false },
      ],
    },
    {
      id: 'asg-3',
      title: 'MATH-210 Problem Set 5',
      courseCode: 'MATH-210',
      dueLabel: 'Monday · 09:00',
      weight: '8%',
      progress: 0.2,
      checklist: [
        { id: 'asg-3-c1', label: 'Solve Q1-Q4', done: true },
        { id: 'asg-3-c2', label: 'Solve Q5-Q8', done: false },
        { id: 'asg-3-c3', label: 'Review proofs', done: false },
      ],
    },
  ] as AssignmentItem[],
  exams: [
    {
      id: 'exam-1',
      courseCode: 'CS-401',
      title: 'Applied Machine Learning Final',
      daysAway: 13,
      dateLabel: 'Dec 28 · 09:00',
      room: 'CS-108',
      readiness: 72,
    },
    {
      id: 'exam-2',
      courseCode: 'SE-302',
      title: 'Software Architecture Final',
      daysAway: 16,
      dateLabel: 'Dec 31 · 14:00',
      room: 'Eng-204',
      readiness: 68,
    },
    {
      id: 'exam-3',
      courseCode: 'MATH-210',
      title: 'Linear Algebra Final',
      daysAway: 19,
      dateLabel: 'Jan 03 · 09:00',
      room: 'Math-105',
      readiness: 61,
    },
  ] as ExamItem[],
  studyBlocks: [
    {
      id: 'block-1',
      title: 'CS-401 Attention Review',
      courseCode: 'CS-401',
      day: 'Today',
      time: '17:30',
      durationMin: 45,
      status: 'queued',
    },
    {
      id: 'block-2',
      title: 'SE-302 Diagram Polish',
      courseCode: 'SE-302',
      day: 'Today',
      time: '20:00',
      durationMin: 50,
      status: 'queued',
    },
    {
      id: 'block-3',
      title: 'MATH-210 Practice Set',
      courseCode: 'MATH-210',
      day: 'Yesterday',
      time: '18:00',
      durationMin: 45,
      status: 'completed',
    },
  ] as StudyBlockItem[],
};

/* ------------------------------------------------------------------------- */
/* M5 — Career & Growth                                                       */
/* ------------------------------------------------------------------------- */

export type ApplicationStatus = 'SAVED' | 'APPLIED' | 'INTERVIEWING' | 'OFFER';

export interface CareerGoal {
  id: string;
  title: string;
  focus: string;
  horizon: string;
  /** Progress as a 0–1 fraction (rendered as 0–100%). */
  progress: number;
}

export interface SkillItem {
  id: string;
  name: string;
  /** Proficiency as a 0–1 fraction (rendered as 0–100%). */
  proficiency: number;
}

export interface RoadmapItem {
  id: string;
  title: string;
  done: boolean;
}

export interface ProjectItem {
  id: string;
  name: string;
  summary: string;
  stack: string;
}

export interface ApplicationItem {
  id: string;
  role: string;
  company: string;
  status: ApplicationStatus;
  updatedLabel: string;
  nextStep?: string;
  activityDate?: string;
}

export const CAREER = {
  trajectoryTitle: 'Mobile & Distributed Systems Engineer',
  goalProgress: 0.76,
  goalTitle: 'Secure Summer 2027 SWE Internship',
  goalHorizon: 'Q1 2027',
  trackedApplications: 4,
  goals: [
    {
      id: 'goal-1',
      title: 'Secure Summer 2027 SWE Internship',
      focus: 'Mobile / Full-Stack Engineer',
      horizon: 'Q1 2027',
      progress: 0.76,
    },
    {
      id: 'goal-2',
      title: 'Publish Open-Source UI System',
      focus: 'Design Systems Architect',
      horizon: 'Jan 2027',
      progress: 0.62,
    },
  ] as CareerGoal[],
  skills: [
    { id: 'skill-ts', name: 'TypeScript', proficiency: 0.82 },
    { id: 'skill-rn', name: 'React Native', proficiency: 0.74 },
    { id: 'skill-python', name: 'Python', proficiency: 0.7 },
    { id: 'skill-sys', name: 'System Design', proficiency: 0.68 },
    { id: 'skill-sql', name: 'SQL', proficiency: 0.64 },
  ] as SkillItem[],
  roadmap: [
    { id: 'road-1', title: 'Ship two portfolio case studies', done: true },
    { id: 'road-2', title: 'Complete mock interviews', done: false },
    { id: 'road-3', title: 'Apply to 12 target internships', done: false },
  ] as RoadmapItem[],
  projects: [
    {
      id: 'proj-1',
      name: 'Personal AI OS',
      summary: 'Unified glass workspace for finance, study, career and automation.',
      stack: 'React Native · Expo · Spring Boot',
    },
    {
      id: 'proj-2',
      name: 'Campus Route Planner',
      summary: 'Real-time shuttle ETA companion for university commuters.',
      stack: 'TypeScript · Node · PostgreSQL',
    },
  ] as ProjectItem[],
  applications: [
    {
      id: 'app-1',
      role: 'Software Engineering Intern',
      company: 'Systems Ltd',
      status: 'INTERVIEWING',
      updatedLabel: '2d ago',
      nextStep: 'Technical Architecture Round',
      activityDate: 'Dec 4',
    },
    {
      id: 'app-2',
      role: 'Mobile Developer Intern',
      company: 'Nexa Labs',
      status: 'APPLIED',
      updatedLabel: '4d ago',
      nextStep: 'Recruiter Screen',
      activityDate: 'Dec 9',
    },
    {
      id: 'app-3',
      role: 'Platform Engineering Intern',
      company: 'DataForge',
      status: 'SAVED',
      updatedLabel: 'Yesterday',
      nextStep: 'Submit application',
      activityDate: 'Dec 12',
    },
    {
      id: 'app-4',
      role: 'Frontend Engineering Intern',
      company: 'Orbit Studio',
      status: 'OFFER',
      updatedLabel: '1w ago',
      nextStep: 'Offer response due',
      activityDate: 'Dec 15',
    },
  ] as ApplicationItem[],
};

/* ------------------------------------------------------------------------- */
/* M6 — Digital Workspace                                                     */
/* ------------------------------------------------------------------------- */

export type DocumentCategory = 'PDF' | 'NOTES' | 'SLIDES' | 'SHEETS';

export type WorkspaceDocumentContentState = 'seed-preview' | 'metadata-only' | 'stored';

export interface WorkspaceFolder {
  id: string;
  name: string;
}

export interface WorkspaceDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  /** Stable folder relationship; folder names are resolved from the folders collection. */
  folderId: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  sizeLabel: string;
  updatedAt: number;
  lastAccessedAt?: number;
  favorite: boolean;
  /**
   * Seed records may carry a local preview summary. Backend-stored documents
   * have real uploaded bytes (`stored`). Legacy local metadata rows remain
   * `metadata-only`.
   */
  contentState: WorkspaceDocumentContentState;
  summary: string;
  takeaways: string[];
  checksumSha256?: string;
}

const WORKSPACE_SEED_NOW = Date.now();
const WORKSPACE_SEED_MINUTE = 60 * 1000;

export const WORKSPACE = {
  folders: [
    { id: 'folder-university', name: 'University' },
    { id: 'folder-finance', name: 'Finance' },
    { id: 'folder-career', name: 'Career' },
    { id: 'folder-personal', name: 'Personal' },
  ] as WorkspaceFolder[],
  documents: [
    {
      id: 'doc-se302',
      title: 'SE-302 Component Stack',
      category: 'PDF',
      folderId: 'folder-university',
      fileName: 'SE-302 Component Stack.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2_516_582,
      sizeLabel: '2.4 MB',
      updatedAt: WORKSPACE_SEED_NOW - 42 * WORKSPACE_SEED_MINUTE,
      favorite: true,
      contentState: 'seed-preview',
      summary:
        'Reference sheet mapping layered architecture components, boundaries and quality trade-offs for the SE-302 design review.',
      takeaways: [
        'Presentation and domain layers stay isolated through ports.',
        'Cross-cutting observability belongs at the adapter boundary.',
        'Document trade-offs explicitly for the rubric defence.',
      ],
    },
    {
      id: 'doc-attention',
      title: 'CS-401 Attention Paper Notes',
      category: 'NOTES',
      folderId: 'folder-university',
      fileName: 'CS-401 Attention Paper Notes.md',
      mimeType: 'text/markdown',
      sizeBytes: 188_416,
      sizeLabel: '184 KB',
      updatedAt: WORKSPACE_SEED_NOW - 120 * WORKSPACE_SEED_MINUTE,
      favorite: true,
      contentState: 'seed-preview',
      summary:
        'Structured notes on scaled dot-product attention, multi-head projections and positional encoding.',
      takeaways: [
        'Queries and keys scale by sqrt(d_k) before softmax.',
        'Multiple heads capture distinct representation subspaces.',
        'Positional encodings preserve sequence order without recurrence.',
      ],
    },
    {
      id: 'doc-budget',
      title: 'November Budget 2026',
      category: 'SHEETS',
      folderId: 'folder-finance',
      fileName: 'November Budget 2026.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      sizeBytes: 98_304,
      sizeLabel: '96 KB',
      updatedAt: WORKSPACE_SEED_NOW - 26 * 60 * WORKSPACE_SEED_MINUTE,
      favorite: false,
      contentState: 'seed-preview',
      summary:
        'Monthly envelope budget covering five categories with a $1,470 spending cap and savings transfers.',
      takeaways: [
        'Food & Dining is tracking closest to its limit.',
        'Emergency Fund remains the priority savings goal.',
        'Leisure has the largest remaining envelope.',
      ],
    },
    {
      id: 'doc-applications',
      title: 'Internship Application Tracker',
      category: 'SHEETS',
      folderId: 'folder-career',
      fileName: 'Internship Application Tracker.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      sizeBytes: 73_728,
      sizeLabel: '72 KB',
      updatedAt: WORKSPACE_SEED_NOW - 2 * 24 * 60 * WORKSPACE_SEED_MINUTE,
      favorite: false,
      contentState: 'seed-preview',
      summary:
        'Pipeline tracker for four active internship applications with interview dates and follow-up notes.',
      takeaways: [
        'Systems Ltd is the furthest along at interview stage.',
        'Follow up with Nexa Labs after five working days.',
        'Portfolio case study is the shared preparation gap.',
      ],
    },
    {
      id: 'doc-system-design',
      title: 'System Design Cheat Sheet',
      category: 'SLIDES',
      folderId: 'folder-personal',
      fileName: 'System Design Cheat Sheet.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      sizeBytes: 1_153_434,
      sizeLabel: '1.1 MB',
      updatedAt: WORKSPACE_SEED_NOW - 4 * 24 * 60 * WORKSPACE_SEED_MINUTE,
      favorite: false,
      contentState: 'seed-preview',
      summary:
        'Concise revision deck on caching, queues, consistency models and capacity estimation.',
      takeaways: [
        'Start estimates from read/write ratio and QPS.',
        'Name consistency trade-offs before picking a database.',
        'Queue retries need idempotency keys.',
      ],
    },
  ] as WorkspaceDocument[],
};

/* ------------------------------------------------------------------------- */
/* M7 — Automation Engine                                                     */
/* ------------------------------------------------------------------------- */

export interface AutomationWorkflow {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
  permissions: string[];
  lastRun: string;
}

export interface AutomationTemplate {
  id: string;
  name: string;
  description: string;
}

export interface AutomationLog {
  id: string;
  workflowName: string;
  result: 'applied' | 'skipped';
  detail: string;
  time: string;
}

export const AUTOMATION = {
  workflows: [
    {
      id: 'wf-deadline',
      name: 'Deadline Guard',
      trigger: 'Task or exam due within 24h',
      condition: 'Priority is HIGH',
      action: 'Create reminder 2h before deadline',
      enabled: true,
      permissions: ['productivity:write', 'notifications:write'],
      lastRun: '3h ago',
    },
    {
      id: 'wf-allowance',
      name: 'Allowance Split',
      trigger: 'Income transaction recorded',
      condition: 'Amount >= $500',
      action: 'Move 20% to Emergency Fund',
      enabled: true,
      permissions: ['finance:write'],
      lastRun: 'Yesterday',
    },
    {
      id: 'wf-recap',
      name: 'Weekly Study Recap',
      trigger: 'Sunday at 18:00',
      condition: 'Focus minutes > 120',
      action: 'Summarise the week in Assistant',
      enabled: true,
      permissions: ['study:read', 'assistant:write'],
      lastRun: '2d ago',
    },
    {
      id: 'wf-receipt',
      name: 'Rent Receipt Filing',
      trigger: 'Rent transaction recorded',
      condition: 'Category is Housing',
      action: 'Upload receipt to Workspace',
      enabled: false,
      permissions: ['workspace:write', 'finance:read'],
      lastRun: '5d ago',
    },
  ] as AutomationWorkflow[],
  templates: [
    {
      id: 'tpl-1',
      name: 'Exam Countdown',
      description: 'Remind me two days before every exam with a study plan.',
    },
    {
      id: 'tpl-2',
      name: 'Budget Guard',
      description: 'Alert me when a category reaches 90% of its budget.',
    },
    {
      id: 'tpl-3',
      name: 'Weekly Review',
      description: 'Summarise tasks, spending and study time every Sunday.',
    },
    {
      id: 'tpl-4',
      name: 'Application Follow-up',
      description: 'Nudge me after five days on submitted applications.',
    },
  ] as AutomationTemplate[],
  logs: [
    {
      id: 'log-1',
      workflowName: 'Deadline Guard',
      result: 'applied',
      detail: 'Created reminder for SE-302 Architecture Diagram',
      time: '3h ago',
    },
    {
      id: 'log-2',
      workflowName: 'Allowance Split',
      result: 'applied',
      detail: 'Moved $426 to Emergency Fund',
      time: 'Yesterday',
    },
    {
      id: 'log-3',
      workflowName: 'Rent Receipt Filing',
      result: 'skipped',
      detail: 'Missing workspace:write permission',
      time: '2d ago',
    },
  ] as AutomationLog[],
};

export const ACTIVE_WORKFLOW_COUNT = AUTOMATION.workflows.filter(
  (workflow) => workflow.enabled,
).length;

/* ------------------------------------------------------------------------- */
/* M1 — AI Assistant                                                          */
/* ------------------------------------------------------------------------- */

export type AssistantRole = 'user' | 'assistant';
export type AssistantRisk = 'low' | 'high';
export type AssistantDecisionStatus = 'approved' | 'declined';
export type AssistantActionType =
  | 'ADD_STUDY_BLOCK'
  | 'CREATE_REMINDER'
  | 'MOVE_TO_SAVINGS';

export interface AssistantProposal {
  id: string;
  actionType: AssistantActionType;
  module: ModuleId;
  risk: AssistantRisk;
  title: string;
  detail: string;
  impact: Array<{ label: string; value: string }>;
}

export interface AssistantAttachment {
  documentId: string;
  title: string;
  category: DocumentCategory;
}

export interface AssistantMessage {
  id: string;
  role: AssistantRole;
  text: string;
  timestampLabel: string;
  attachment?: AssistantAttachment;
  proposal?: AssistantProposal;
  followUps?: string[];
}

export interface AssistantThread {
  id: string;
  title: string;
  updatedLabel: string;
  messages: AssistantMessage[];
}

export const ASSISTANT_STARTER_PROMPTS = [
  "What tasks do I have today?",
  'Summarise my monthly spending',
  'Build an exam plan for CS-401',
  'Plan my study week around exams',
] as const;

export function getBriefingDateLabel(date = new Date()): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatTaskList(tasks: TaskItem[]): string {
  const entries = tasks.map((task) => `${task.title} (${task.time})`);
  if (entries.length <= 1) return entries.join('');
  if (entries.length === 2) return `${entries[0]} and ${entries[1]}`;
  return `${entries.slice(0, -1).join(', ')} and ${entries[entries.length - 1]}`;
}

function getOpenTodayTasks(taskOverrides: Record<string, boolean> = {}): TaskItem[] {
  return TASKS.filter(
    (task) => task.dueLabel === 'Today' && !(taskOverrides[task.id] ?? task.completed),
  );
}

function getOpenTasks(taskOverrides: Record<string, boolean> = {}): TaskItem[] {
  return TASKS.filter((task) => !(taskOverrides[task.id] ?? task.completed));
}

function examDateLine(exam: ExamItem): string {
  const datePart = exam.dateLabel.split(' · ')[0] ?? exam.dateLabel;
  return `${datePart}, ${exam.room}`;
}

/** Builds the canonical daily briefing from the shared seed data and task overrides. */
export function buildDailyBriefing(taskOverrides: Record<string, boolean> = {}): string {
  const openToday = getOpenTodayTasks(taskOverrides);
  const taskLine =
    openToday.length > 0
      ? `• Tasks (${openToday.length} active): ${formatTaskList(openToday)}.`
      : '• Tasks: Everything due today is complete.';

  const exam = STUDY.exams[0];
  const examLine = exam
    ? `• ${exam.courseCode} Exam Countdown: ${exam.daysAway} days remaining (${examDateLine(exam)}). Current readiness is ${exam.readiness ?? 72}%.`
    : '• Exams: No exams on the horizon.';

  const foodBudget =
    FINANCE.budgets.find((budget) => budget.category === 'Food & Dining') ?? FINANCE.budgets[0];
  const budgetUsage = foodBudget
    ? Math.round((foodBudget.spent / foodBudget.limit) * 100)
    : 0;
  const budgetLine = foodBudget
    ? `• Budget Pulse: ${foodBudget.category} is at ${formatCurrency(foodBudget.spent)} / ${formatCurrency(foodBudget.limit)} (${budgetUsage}% used${budgetUsage >= 90 ? ' — approaching limit' : ''}).`
    : '• Budget Pulse: No budgets configured yet.';

  return [
    `Today's Command Briefing (${getBriefingDateLabel()})`,
    '',
    taskLine,
    examLine,
    budgetLine,
    '',
    `Would you like me to schedule a 50-minute ${exam?.courseCode ?? 'study'} study block for tomorrow morning?`,
  ].join('\n');
}

function buildCashflowAudit(): string {
  const { monthlyIncome, monthlyExpenses, budgetSpent, budgetTotal, goals, budgets } = FINANCE;
  const surplus = monthlyIncome - monthlyExpenses;
  const fixedCost = FINANCE.transactions.find((transaction) => transaction.title === 'Monthly Rent');
  const food = budgets.find((budget) => budget.category === 'Food & Dining') ?? budgets[0];
  const foodUsage = food ? Math.round((food.spent / food.limit) * 100) : 0;
  const emergency = goals[0];

  return [
    'November Cashflow Audit',
    '',
    `• Income: ${formatCurrency(monthlyIncome)} across allowance and freelance work.`,
    `• Expenses: ${formatCurrency(monthlyExpenses)} across ${budgets.length} budget categories${fixedCost ? ` — Housing is the largest fixed cost at ${formatCurrency(fixedCost.amount)}` : ''}.`,
    `• Net surplus: +${formatCurrency(surplus)}. Budget envelopes used: ${formatCurrency(budgetSpent)} / ${formatCurrency(budgetTotal)}.`,
    food
      ? `• Closest envelope: ${food.category} at ${foodUsage}% (${formatCurrency(food.spent)} / ${formatCurrency(food.limit)}).`
      : '• Budget envelopes are on track.',
    emergency
      ? `• Savings: ${emergency.name} is at ${formatCurrency(emergency.saved)} of ${formatCurrency(emergency.target)}.`
      : '• Savings goals are up to date.',
    '',
    'Would you like me to move $100 from Base Checking into your Emergency Fund?',
  ].join('\n');
}

const SAVINGS_PROPOSAL: AssistantProposal = {
  id: 'proposal-savings-100',
  actionType: 'MOVE_TO_SAVINGS',
  module: 'finance',
  risk: 'high',
  title: 'Move $100 to Emergency Fund',
  detail:
    'Transfer $100 from Base Checking into your Emergency Fund to keep momentum toward the $3,000 target.',
  impact: [
    { label: 'From', value: 'Base Checking' },
    { label: 'To', value: 'Emergency Fund' },
    { label: 'Amount', value: '$100.00' },
  ],
};

export function createEmptyAssistantThread(id: string): AssistantThread {
  return {
    id,
    title: 'New Conversation',
    updatedLabel: 'Just now',
    messages: [],
  };
}

export function deriveAssistantThreadTitle(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New Conversation';
  const titled = clean.charAt(0).toUpperCase() + clean.slice(1);
  return titled.length > 34 ? `${titled.slice(0, 33).trimEnd()}…` : titled;
}

export const ASSISTANT_THREADS: AssistantThread[] = [
  {
    id: 'thread-briefing',
    title: 'Daily Briefing & Exam Prep',
    updatedLabel: '2 days ago',
    messages: [
      {
        id: 'msg-briefing',
        role: 'assistant',
        text: buildDailyBriefing(),
        timestampLabel: '2d ago',
        followUps: [
          "What tasks do I have today?",
          'Show my monthly spending',
          'Build an exam plan for CS-401',
        ],
      },
    ],
  },
  {
    id: 'thread-cashflow',
    title: 'November Cashflow Audit',
    updatedLabel: 'Last week',
    messages: [
      {
        id: 'msg-cashflow-user',
        role: 'user',
        text: 'Audit my November spending and tell me where I can save.',
        timestampLabel: '1w ago',
      },
      {
        id: 'msg-cashflow-assistant',
        role: 'assistant',
        text: buildCashflowAudit(),
        timestampLabel: '1w ago',
        proposal: SAVINGS_PROPOSAL,
        followUps: ['Show my budgets', 'Build an exam plan for CS-401'],
      },
    ],
  },
];

export interface AssistantReplyInput {
  prompt: string;
  attachment?: WorkspaceDocument | null;
  workspaceDocuments?: WorkspaceDocument[];
  workspaceFolders?: WorkspaceFolder[];
  taskOverrides?: Record<string, boolean>;
  proposalId: string;
}

export interface AssistantReply {
  text: string;
  followUps: string[];
  proposal?: AssistantProposal;
}

function makeSavingsProposal(id: string): AssistantProposal {
  return {
    id,
    actionType: 'MOVE_TO_SAVINGS',
    module: 'finance',
    risk: 'high',
    title: 'Move $100 to Emergency Fund',
    detail:
      'Transfer $100 from Base Checking into your Emergency Fund to keep momentum toward the $3,000 target.',
    impact: [
      { label: 'From', value: 'Base Checking' },
      { label: 'To', value: 'Emergency Fund' },
      { label: 'Amount', value: '$100.00' },
    ],
  };
}

function makeStudyBlockProposal(
  id: string,
  options: { title: string; detail: string; focus: string; course?: string },
): AssistantProposal {
  return {
    id,
    actionType: 'ADD_STUDY_BLOCK',
    module: 'study',
    risk: 'low',
    title: options.title,
    detail: options.detail,
    impact: [
      { label: 'When', value: 'Tomorrow · 09:00' },
      { label: 'Duration', value: '50 min' },
      { label: options.course ? 'Course' : 'Focus', value: options.course ?? options.focus },
    ],
  };
}

function makeReminderProposal(
  id: string,
  options: { title: string; detail: string; when: string; related: string },
): AssistantProposal {
  return {
    id,
    actionType: 'CREATE_REMINDER',
    module: 'productivity',
    risk: 'low',
    title: options.title,
    detail: options.detail,
    impact: [
      { label: 'When', value: options.when },
      { label: 'Module', value: 'M3 · Productivity' },
      { label: 'Related', value: options.related },
    ],
  };
}

/**
 * Deterministic local reply generator for the UI preview. It reads the
 * canonical seed data so the assistant never contradicts Home, Modules or the
 * module previews. The backend SSE endpoint will replace this later.
 */
export function createAssistantReply(input: AssistantReplyInput): AssistantReply {
  const prompt = input.prompt.trim();
  const lower = prompt.toLowerCase();
  const overrides = input.taskOverrides ?? {};
  const attachment = input.attachment ?? null;
  const fallbackFollowUps = [
    "What tasks do I have today?",
    'Summarise my monthly spending',
    'Build an exam plan for CS-401',
  ];

  if (attachment) {
    const folder =
      (input.workspaceFolders ?? WORKSPACE.folders).find(
        (item) => item.id === attachment.folderId,
      )?.name ?? 'Unfiled';
    const preview = getWorkspaceDocumentPreview(attachment);
    const lines = [
      `Document brief — ${attachment.title}`,
      '',
      preview.summary,
      '',
      ...preview.takeaways.map((takeaway) => `• ${takeaway}`),
    ];
    if (preview.isMetadataOnly) {
      lines.push(
        '',
        'I only have this document’s metadata and any local preview notes, not its file contents, so I cannot claim to have analyzed the file itself.',
      );
      return {
        text: lines.join('\n'),
        followUps: [
          "What tasks do I have today?",
          'What can you do?',
        ],
      };
    }
    if (/(plan|revision|revise|study|exam|quiz|test)/.test(lower)) {
      lines.push(
        '',
        `I can turn these takeaways into a focused 45-minute revision block for “${attachment.title}”.`,
      );
      return {
        text: lines.join('\n'),
        followUps: ['Quiz me on key takeaways', "What tasks do I have today?"],
        proposal: {
          id: input.proposalId,
          actionType: 'ADD_STUDY_BLOCK',
          module: 'study',
          risk: 'low',
          title: `Add 45-minute revision block for ${attachment.title}`,
          detail: `Schedule a focused 45-minute revision block built from the key takeaways in “${attachment.title}”.`,
          impact: [
            { label: 'When', value: 'Tomorrow · 09:00' },
            { label: 'Duration', value: '45 min' },
            { label: 'Source', value: `${attachment.category} · ${folder}` },
          ],
        },
      };
    }
    lines.push('', 'Ask me to turn this into a revision plan or quiz you on the takeaways.');
    return {
      text: lines.join('\n'),
      followUps: [
        'Make a 7-day plan from this',
        'Quiz me on these takeaways',
        "What tasks do I have today?",
      ],
    };
  }

  if (/(briefing|plan my day|daily summary|full daily|today'?s priorities)/.test(lower)) {
    return {
      text: buildDailyBriefing(overrides),
      followUps: fallbackFollowUps,
    };
  }

  if (/(^|\b)(hi|hello|hey|salam|assalam|good (morning|afternoon|evening))\b/.test(lower)) {
    return {
      text: `Hello! I'm your Central Intelligence layer for Personal AI OS.\n\nI can brief you on today's tasks, audit spending, build exam plans, review workspace documents and propose zero-trust actions across all seven modules. What should we tackle first?`,
      followUps: fallbackFollowUps,
    };
  }

  if (/(what can you do|capabilities|how can you help|help me)/.test(lower)) {
    return {
      text: `I connect all seven modules from one thread:\n\n• Tasks & exams — briefings, study plans and reminders.\n• Finance — spending audits, budgets and savings moves.\n• Career — application pipeline and project updates.\n• Workspace — summaries, takeaways and revision plans from your documents.\n• Automation — active workflow status.\n\nTry a prompt or attach a workspace document for context.`,
      followUps: fallbackFollowUps,
    };
  }

  if (/(task|todo|to-do|what should i do|today'?s tasks|show me today)/.test(lower)) {
    const openToday = getOpenTodayTasks(overrides);
    const upcoming = getOpenTasks(overrides).filter((task) => task.dueLabel !== 'Today');
    const lines = ["Today's Tasks", ''];
    if (openToday.length > 0) {
      lines.push(
        ...openToday.map(
          (task) =>
            `• ${task.title} — ${task.time}${task.courseCode ? ` · ${task.courseCode}` : ''} (${task.priority})`,
        ),
      );
    } else {
      lines.push('• Everything due today is complete. Nice work.');
    }
    if (upcoming.length > 0) {
      lines.push(
        '',
        `Up next: ${upcoming
          .slice(0, 2)
          .map((task) => `${task.title} (${task.dueLabel} · ${task.time})`)
          .join('; ')}.`,
      );
    }
    lines.push(
      '',
      openToday.length > 0
        ? 'Want me to create a reminder for the next deadline?'
        : 'Want me to plan your study week around upcoming exams?',
    );
    return {
      text: lines.join('\n'),
      followUps:
        openToday.length > 0
          ? ['Remind me before SE-302', 'Build an exam plan for CS-401', 'Summarise my monthly spending']
          : ['Plan my study week around exams', 'Summarise my monthly spending'],
    };
  }

  if (/(focus|tomorrow)/.test(lower)) {
    const tomorrow = TASKS.filter(
      (task) =>
        task.dueLabel === 'Tomorrow' && !(overrides[task.id] ?? task.completed),
    );
    const exam = STUDY.exams[0];
    return {
      text: [
        'Focus Plan — Tomorrow',
        '',
        ...(tomorrow.length > 0
          ? tomorrow.map(
              (task) =>
                `• ${task.title} — ${task.time} (${task.priority})`,
            )
          : ['• No tasks scheduled yet — a good window for deep work.']),
        exam
          ? `• Study priority: ${exam.courseCode} ${exam.title} is ${exam.daysAway} days away (${exam.readiness ?? 72}% ready).`
          : '• No exams on the horizon.',
        '',
        `Start with a 50-minute ${exam?.courseCode ?? 'study'} block at 09:00 while your focus is fresh.`,
      ].join('\n'),
      followUps: ['Build an exam plan for CS-401', "What tasks do I have today?", 'Plan my study week around exams'],
    };
  }

  if (/(spend|spending|budget|cashflow|finance|money|expense|income|savings|emergency fund)/.test(lower)) {
    if (/(budget|envelope)/.test(lower) && !/(spend|spending|cashflow|move|transfer)/.test(lower)) {
      const lines = ['November Budgets', ''];
      FINANCE.budgets.forEach((budget) => {
        const usage = Math.round((budget.spent / budget.limit) * 100);
        lines.push(
          `• ${budget.category}: ${formatCurrency(budget.spent)} / ${formatCurrency(budget.limit)} (${usage}% used)`,
        );
      });
      const food = FINANCE.budgets.find((budget) => budget.category === 'Food & Dining');
      if (food) {
        lines.push(
          '',
          `${food.category} is the closest envelope at ${Math.round((food.spent / food.limit) * 100)}%. Consider slowing discretionary dining for the rest of the month.`,
        );
      }
      return {
        text: lines.join('\n'),
        followUps: ['Summarise my monthly spending', 'Move $100 to Emergency Fund'],
      };
    }

    if (
      /(move|transfer)/.test(lower) &&
      /(emergency|savings|fund|100|\$)/.test(lower)
    ) {
      const emergency = FINANCE.goals[0];
      return {
        text: [
          'Savings Move',
          '',
          emergency
            ? `Emergency Fund is currently at ${formatCurrency(emergency.saved)} of ${formatCurrency(emergency.target)}.`
            : 'Your savings goals are ready for a top-up.',
          '',
          'I can transfer $100 from Base Checking to speed it up. This is a financial action, so nothing changes until you explicitly approve it.',
        ].join('\n'),
        followUps: ['Summarise my monthly spending', 'Show my budgets'],
        proposal: makeSavingsProposal(input.proposalId),
      };
    }

    const { monthlyIncome, monthlyExpenses, budgetSpent, budgetTotal, goals } = FINANCE;
    const surplus = monthlyIncome - monthlyExpenses;
    const food = FINANCE.budgets.find((budget) => budget.category === 'Food & Dining');
    const emergency = goals[0];
    return {
      text: [
        'Monthly Spending Snapshot',
        '',
        `• Income: ${formatCurrency(monthlyIncome)} · Expenses: ${formatCurrency(monthlyExpenses)} · Net: +${formatCurrency(surplus)}.`,
        `• Budget envelopes used: ${formatCurrency(budgetSpent)} of ${formatCurrency(budgetTotal)} (${Math.round((budgetSpent / budgetTotal) * 100)}%).`,
        ...(food
          ? [
              `• Food & Dining is the closest envelope: ${formatCurrency(food.spent)} / ${formatCurrency(food.limit)} (${Math.round((food.spent / food.limit) * 100)}% used).`,
            ]
          : []),
        ...(emergency
          ? [
              `• ${emergency.name}: ${formatCurrency(emergency.saved)} saved toward ${formatCurrency(emergency.target)}.`,
            ]
          : []),
        '',
        'Want me to move $100 into your Emergency Fund or break down a specific category?',
      ].join('\n'),
      followUps: ['Show my budgets', 'Move $100 to Emergency Fund', "What tasks do I have today?"],
    };
  }

  if (
    /(workspace|document|file|component stack|attention paper notes|budget 2026|cheat sheet|my notes)/.test(
      lower,
    )
  ) {
    const workspaceDocuments = input.workspaceDocuments ?? WORKSPACE.documents;
    if (workspaceDocuments.length === 0) {
      return {
        text: 'Your Digital Workspace has no documents saved right now. Add a document from Workspace and I can reference its stored metadata and local preview here.',
        followUps: fallbackFollowUps,
      };
    }
    const titlesMatch = (title: string) => {
      const normalized = title.toLowerCase();
      return lower.includes(normalized) || normalized.split(/\s+/).some((word) => word.length > 4 && lower.includes(word));
    };
    const doc =
      workspaceDocuments.find((item) => titlesMatch(item.title)) ??
      (lower.includes('attention')
        ? workspaceDocuments[1]
        : lower.includes('se-302') || lower.includes('component')
          ? workspaceDocuments[0]
          : lower.includes('budget')
            ? workspaceDocuments[2]
            : lower.includes('application')
              ? workspaceDocuments[3]
              : undefined) ??
      workspaceDocuments[0]!;
    const preview = getWorkspaceDocumentPreview(doc);
    const lines = [
      `Document Brief — ${doc.title}`,
      '',
      preview.summary,
      '',
      ...preview.takeaways.map((takeaway) => `• ${takeaway}`),
    ];
    if (preview.isMetadataOnly) {
      lines.push(
        '',
        'This reply uses saved metadata only. File contents were not uploaded or analyzed, so I cannot summarize the document itself yet.',
      );
      return {
        text: lines.join('\n'),
        followUps: ["What tasks do I have today?", 'What can you do?'],
      };
    }
    lines.push('', 'Would you like a revision plan or a quiz from this document?');
    return {
      text: lines.join('\n'),
      followUps: ['Make a 7-day plan from this', 'Quiz me on key takeaways', "What tasks do I have today?"],
    };
  }

  if (/(remind|reminder)/.test(lower)) {
    const target =
      getOpenTasks(overrides).find((task) => lower.includes(task.courseCode?.toLowerCase() ?? '§')) ??
      getOpenTasks(overrides)[0] ??
      TASKS[0]!;
    return {
      text: `I can schedule a reminder for “${target.title}” so it lands ahead of the ${target.time} deadline. Approve below and it will be queued in Productivity.`,
      followUps: ["What tasks do I have today?", 'Plan my study week around exams'],
      proposal: makeReminderProposal(input.proposalId, {
        title: `Remind me about ${target.title}`,
        detail: `Create a reminder two hours before ${target.title} is due.`,
        when: `${target.dueLabel} · ${target.time}`,
        related: target.courseCode ?? 'Personal task',
      }),
    };
  }

  if (/(exam|study|quiz|revision|cs-401|se-302|math-210)/.test(lower)) {
    if (/(quiz|test me|flashcard)/.test(lower)) {
      const targetExam = STUDY.exams.find((exam) => lower.includes(exam.courseCode.toLowerCase())) ?? STUDY.exams[0];
      return {
        text: [
          `Quick ${targetExam?.courseCode ?? 'Study'} Check`,
          '',
          '1. Explain the core idea from memory in two sentences.',
          '2. Name one trade-off or edge case you would defend in the exam.',
          '3. Connect the concept to a real example from your notes.',
          '',
          'Answer any question and I will compare it against your workspace notes and rubric.',
        ].join('\n'),
        followUps: [targetExam ? `Build an exam plan for ${targetExam.courseCode}` : 'Build an exam plan for CS-401', "What tasks do I have today?"],
      };
    }

    if (/(week|plan my study|schedule)/.test(lower)) {
      const lines = ['Study Week Plan', ''];
      STUDY.exams.forEach((exam) => {
        lines.push(
          `• ${exam.courseCode} — ${exam.daysAway} days to final (${examDateLine(exam)}) · readiness ${exam.readiness ?? 72}%`,
        );
      });
      const queued = STUDY.studyBlocks.filter((block) => block.status === 'queued');
      if (queued.length > 0) {
        lines.push(
          '',
          `Already queued today: ${queued.map((block) => `${block.courseCode} at ${block.time} (${block.durationMin}m)`).join(', ')}.`,
        );
      }
      lines.push(
        '',
        `Suggested rhythm: start tomorrow at 09:00 with a 50-minute ${STUDY.exams[0]?.courseCode ?? 'study'} block, alternate subjects daily, and protect a timed practice session before each final.`,
      );
      return {
        text: lines.join('\n'),
        followUps: ['Build an exam plan for CS-401', 'Quiz me on attention mechanisms', "What tasks do I have today?"],
        proposal: makeStudyBlockProposal(input.proposalId, {
          title: 'Add 50-minute study block for exam week',
          detail: `Kick off the study week with a focused 50-minute block for ${STUDY.exams[0]?.courseCode ?? 'your next exam'}.`,
          focus: STUDY.exams[0]?.courseCode ?? 'Study',
          course: STUDY.exams[0]?.courseCode,
        }),
      };
    }

    const targetExam =
      STUDY.exams.find((exam) => lower.includes(exam.courseCode.toLowerCase())) ??
      STUDY.exams[0]!;
    const course = STUDY_COURSES.find((item) => item.code === targetExam.courseCode);
    const assignment = STUDY.assignments.find((item) => item.courseCode === targetExam.courseCode);
    const matchingTask = TASKS.find(
      (task) =>
        task.courseCode === targetExam.courseCode &&
        !(overrides[task.id] ?? task.completed),
    );
    const lines = [
      `${targetExam.courseCode} Exam Plan`,
      '',
      `• ${targetExam.title} — ${targetExam.daysAway} days away (${examDateLine(targetExam)}), readiness ${targetExam.readiness ?? 72}%.`,
      ...(assignment
        ? [`• Assignment checkpoint: ${assignment.title} due ${assignment.dueLabel} (${Math.round(assignment.progress * 100)}% done, ${assignment.weight} weight).`]
        : []),
      ...(matchingTask
        ? [`• Today: ${matchingTask.title} at ${matchingTask.time}.`]
        : []),
      '',
      `Plan: review core concepts today, run three 50-minute focused blocks over the next week, then finish with a timed practice set and a one-page formula sheet.`,
      course ? `Course room: ${course.room} · ${course.schedule}.` : '',
      '',
      'I can add the first 50-minute study block for tomorrow morning.',
    ].filter((line, index, array) => line !== '' || array[index - 1] !== '');
    return {
      text: lines.join('\n').replace(/\n{3,}/g, '\n\n'),
      followUps: ['Quiz me on attention mechanisms', 'Plan my study week around exams', "What tasks do I have today?"],
      proposal: makeStudyBlockProposal(input.proposalId, {
        title: `Add 50-minute ${targetExam.courseCode} study block`,
        detail: `Schedule a focused ${targetExam.courseCode} session for tomorrow at 09:00 to start the exam plan.`,
        focus: targetExam.courseCode,
        course: targetExam.courseCode,
      }),
    };
  }

  if (/(career|internship|job|application|interview|portfolio|resume|cv|skill)/.test(lower)) {
    if (/(draft|update|write)/.test(lower)) {
      const project = CAREER.projects[0]!;
      return {
        text: [
          `Project Update Draft — ${project.name}`,
          '',
          `${project.summary}`,
          '',
          `• Stack: ${project.stack}.`,
          `• Roadmap progress: ${CAREER.roadmap.filter((item) => item.done).length} of ${CAREER.roadmap.length} milestones complete (${Math.round(CAREER.goalProgress * 100)}% toward “${CAREER.goalTitle}”).`,
          `• Applications tracked: ${CAREER.applications.length} — ${CAREER.applications[0]?.company ?? 'top role'} is currently ${CAREER.applications[0]?.status ?? 'APPLIED'}.`,
          '',
          'Next step: add one measurable outcome to the case study, then share it with your interview prep notes.',
        ].join('\n'),
        followUps: ['Review my internship applications', 'Create a reminder for next steps', "What tasks do I have today?"],
      };
    }
    const nextStep = CAREER.applications.find((application) => application.status === 'APPLIED');
    return {
      text: [
        'Career Pipeline Snapshot',
        '',
        ...CAREER.applications.map(
          (application) =>
            `• ${application.company} — ${application.role} · ${application.status} (${application.updatedLabel})`,
        ),
        '',
        `Goal: ${CAREER.goalTitle} (${Math.round(CAREER.goalProgress * 100)}% on track).`,
        nextStep
          ? `Next best action: follow up with ${nextStep.company} after five working days.`
          : 'Next best action: keep your portfolio case study current.',
      ].join('\n'),
      followUps: ['Draft a project update for my portfolio', 'Create a reminder for next steps', "What tasks do I have today?"],
      proposal: makeReminderProposal(input.proposalId, {
        title: nextStep ? `Follow up with ${nextStep.company}` : 'Follow up on portfolio case study',
        detail: nextStep
          ? `Create a follow-up reminder for the ${nextStep.role} application at ${nextStep.company}.`
          : 'Create a reminder to polish your portfolio case study.',
        when: 'Tomorrow · 10:00',
        related: nextStep ? `${nextStep.company} · ${nextStep.role}` : 'Career portfolio',
      }),
    };
  }

  if (/(automat|workflow|rule)/.test(lower)) {
    const active = AUTOMATION.workflows.filter((workflow) => workflow.enabled);
    return {
      text: [
        'Automation Engine',
        '',
        `• ${active.length} of ${AUTOMATION.workflows.length} workflows are active.`,
        ...AUTOMATION.workflows.map(
          (workflow) => `• ${workflow.name} — ${workflow.enabled ? 'Active' : 'Paused'} (${workflow.action})`,
        ),
        '',
        'Every rule is zero-trust: required permissions must be granted before it can run.',
      ].join('\n'),
      followUps: ['What tasks do I have today?', 'Summarise my monthly spending'],
    };
  }

  return {
    text: [
      `Here's my read on “${prompt}”`,
      '',
      'I can pull context from all seven modules — tasks, budgets, exams, career pipeline, workspace documents and automations.',
      '',
      'Try asking me to build an exam plan, summarise spending, or attach a workspace document so I can work directly from its contents.',
    ].join('\n'),
    followUps: fallbackFollowUps,
  };
}

/* ------------------------------------------------------------------------- */
/* Shared Activity & Notifications                                            */
/* ------------------------------------------------------------------------- */

export interface ActivityItem {
  id: string;
  module: ModuleId;
  code: ModuleCode;
  title: string;
  detail: string;
  time: string;
  route: string;
}

export const ACTIVITY_LOG: ActivityItem[] = [
  {
    id: 'activity-1',
    module: 'study',
    code: 'M4',
    title: 'Logged 45m Focus Session',
    detail: 'SE-302 Component Stack · deep work block',
    time: '42m ago',
    route: '/module/study',
  },
  {
    id: 'activity-2',
    module: 'automation',
    code: 'M7',
    title: 'Deadline Guard Triggered',
    detail: 'Created reminder for SE-302 Architecture Diagram',
    time: '3h ago',
    route: '/module/automation',
  },
  {
    id: 'activity-3',
    module: 'finance',
    code: 'M2',
    title: 'Organic Market & Grocery',
    detail: '-$142.80 categorized to Food & Dining',
    time: 'Yesterday',
    route: '/module/finance',
  },
  {
    id: 'activity-4',
    module: 'workspace',
    code: 'M6',
    title: 'Summarized SE-302 Component Stack',
    detail: '3 key takeaways extracted for revision',
    time: 'Yesterday',
    route: '/module/workspace',
  },
  {
    id: 'activity-5',
    module: 'career',
    code: 'M5',
    title: 'Application moved to Interviewing',
    detail: 'Systems Ltd · Software Engineering Intern',
    time: '2d ago',
    route: '/module/career',
  },
];

export interface AppNotification {
  id: string;
  module: ModuleId;
  code: ModuleCode;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  route: string;
}

export const NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    module: 'automation',
    code: 'M7',
    title: 'Deadline Guard created a reminder',
    body: 'SE-302 Architecture Diagram is due today at 14:00.',
    time: '12m ago',
    unread: true,
    route: '/module/productivity',
  },
  {
    id: 'notif-2',
    module: 'finance',
    code: 'M2',
    title: 'Food & Dining nearing budget',
    body: "You've used 93% of the November dining budget.",
    time: '1h ago',
    unread: true,
    route: '/module/finance',
  },
  {
    id: 'notif-3',
    module: 'study',
    code: 'M4',
    title: 'CS-401 exam countdown',
    body: '13 days until the Applied Machine Learning final.',
    time: '3h ago',
    unread: false,
    route: '/module/study',
  },
  {
    id: 'notif-4',
    module: 'productivity',
    code: 'M3',
    title: 'Rent receipt task completed',
    body: 'Monthly Rent Receipt was marked as done.',
    time: 'Yesterday',
    unread: false,
    route: '/module/productivity',
  },
];

/* ------------------------------------------------------------------------- */
/* Global search index (used by the Home quick search overlay)                */
/* ------------------------------------------------------------------------- */

export interface SearchEntry {
  id: string;
  module: ModuleId;
  code: ModuleCode;
  title: string;
  subtitle: string;
  route: string;
  keywords: string;
}

export const SEARCH_ENTRIES: SearchEntry[] = [
  {
    id: 'search-thread-1',
    module: 'assistant',
    code: 'M1',
    title: 'Daily Briefing & Exam Prep',
    subtitle: 'Assistant thread · 2 days ago',
    route: '/assistant?prompt=Plan%20my%20day%20and%20exam%20prep',
    keywords: 'assistant chat thread briefing exam prep',
  },
  {
    id: 'search-thread-2',
    module: 'assistant',
    code: 'M1',
    title: 'November Cashflow Audit',
    subtitle: 'Assistant thread · last week',
    route: '/assistant?prompt=Summarise%20this%20month%27s%20spending',
    keywords: 'assistant chat thread cashflow budget audit spending',
  },
  ...TASKS.map<SearchEntry>((task) => ({
    id: `search-${task.id}`,
    module: 'productivity',
    code: 'M3',
    title: task.title,
    subtitle: `${task.priority} priority · ${task.dueLabel} ${task.time}`,
    route: '/module/productivity',
    keywords: `task todo planner ${task.courseCode ?? ''} ${task.dueLabel}`,
  })),
  ...STUDY_COURSES.map<SearchEntry>((course) => ({
    id: `search-course-${course.code}`,
    module: 'study',
    code: 'M4',
    title: `${course.code} — ${course.title}`,
    subtitle: `${course.credits} credits · ${course.schedule}`,
    route: `/module/study?course=${encodeURIComponent(course.code)}`,
    keywords: `course study class ${course.professor} ${course.room}`,
  })),
  ...STUDY.assignments.map<SearchEntry>((assignment) => ({
    id: `search-${assignment.id}`,
    module: 'study',
    code: 'M4',
    title: assignment.title,
    subtitle: `Assignment · ${assignment.dueLabel}`,
    route: '/module/study',
    keywords: `assignment homework due rubric ${assignment.courseCode}`,
  })),
  ...FINANCE.goals.map<SearchEntry>((goal) => ({
    id: `search-${goal.id}`,
    module: 'finance',
    code: 'M2',
    title: goal.name,
    subtitle: `Savings goal · $${goal.saved.toLocaleString()} of $${goal.target.toLocaleString()}`,
    route: '/module/finance',
    keywords: 'savings goal finance money target',
  })),
  ...FINANCE.transactions.slice(0, 4).map<SearchEntry>((transaction) => ({
    id: `search-${transaction.id}`,
    module: 'finance',
    code: 'M2',
    title: transaction.title,
    subtitle: `${transaction.category} · $${transaction.amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
    })}`,
    route: '/module/finance',
    keywords: `transaction expense income ${transaction.category}`,
  })),
  ...CAREER.applications.map<SearchEntry>((application) => ({
    id: `search-${application.id}`,
    module: 'career',
    code: 'M5',
    title: `${application.role} · ${application.company}`,
    subtitle: `Application · ${application.status}`,
    route: '/module/career',
    keywords: `job application career internship ${application.status}`,
  })),
  ...WORKSPACE.documents.map<SearchEntry>((document) => {
    const folderName =
      WORKSPACE.folders.find((folder) => folder.id === document.folderId)?.name ?? 'Unfiled';
    return {
      id: `search-${document.id}`,
      module: 'workspace',
      code: 'M6',
      title: document.title,
      subtitle: `${document.category} · ${folderName}`,
      route: `/module/workspace?document=${encodeURIComponent(document.id)}`,
      keywords: `document file folder ${folderName} ${document.category} ${document.contentState === 'seed-preview' ? document.summary : 'metadata only'}`,
    };
  }),
  ...AUTOMATION.workflows.map<SearchEntry>((workflow) => ({
    id: `search-${workflow.id}`,
    module: 'automation',
    code: 'M7',
    title: workflow.name,
    subtitle: `Automation · ${workflow.enabled ? 'Active' : 'Paused'}`,
    route: '/module/automation',
    keywords: `automation workflow rule ${workflow.trigger} ${workflow.action}`,
  })),
];

/* ------------------------------------------------------------------------- */
/* Home helpers                                                               */
/* ------------------------------------------------------------------------- */

export const HOME_BRIEFING_PROMPT =
  'Give me the full daily briefing for today with priorities across study, finance and tasks.';

export const HOME_HERO_PROMPTS = {
  today: "Show me today's tasks",
  spend: 'Summarise my monthly spending',
  exam: 'Build an exam plan for CS-401',
} as const;

export function formatCurrency(
  value: number,
  options: { decimals?: boolean } = {},
): string {
  const decimals = options.decimals ?? false;
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  })}`;
}

export function getModuleDateLine(date = new Date()): string {
  return date
    .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    .toUpperCase();
}

export function getGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 18) return 'Good Afternoon';
  return 'Good Evening';
}
