/**
 * Typed contracts mirroring the Spring Boot `/api/v1` DTOs.
 * Keep field names identical to the backend records so JSON serialization is
 * lossless and adapters only handle UI-specific transformations.
 */

export interface ApiErrorPayload {
  timestamp?: string;
  status?: number;
  error?: string;
  code?: string;
  message?: string;
  path?: string;
  validationErrors?: Record<string, string> | null;
}

export interface MessageResponseDto {
  message: string;
}

/* ------------------------------- Auth ----------------------------------- */

export interface AuthUserDto {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

export interface RegisterRequestDto {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface RefreshRequestDto {
  refreshToken: string;
}

export interface ForgotPasswordRequestDto {
  email: string;
}

export interface ResetPasswordRequestDto {
  token: string;
  newPassword: string;
}

export interface GoogleAuthRequestDto {
  idToken: string;
}

export interface AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresInSeconds: number;
  user: AuthUserDto;
}

/* --------------------------- User / settings ---------------------------- */

export interface UpdateProfileRequestDto {
  fullName: string;
}

export interface UserSettingsDto {
  assistantTone: string;
  assistantAutoConfirmLowRisk: boolean;
  themeMode: string;
  glassIntensity: number;
  onboardingCompleted: boolean;
  selectedPillars: string;
}

export interface UpdateSettingsRequestDto {
  assistantTone?: string;
  assistantAutoConfirmLowRisk?: boolean;
  themeMode?: string;
  glassIntensity?: number;
  onboardingCompleted?: boolean;
  selectedPillars?: string;
}

/* ------------------------------- Finance -------------------------------- */

export interface AccountDto {
  id: string;
  name: string;
  kind: string;
  balance: number;
}

export interface AccountRequestDto {
  name: string;
  kind: string;
  balance: number;
}

export interface BudgetDto {
  id: string;
  category: string;
  spent: number;
  limit: number;
}

export interface BudgetRequestDto {
  category: string;
  spent: number;
  limit: number;
}

export interface GoalDto {
  id: string;
  name: string;
  saved: number;
  target: number;
}

export interface GoalRequestDto {
  name: string;
  saved: number;
  target: number;
}

export interface TransactionDto {
  id: string;
  title: string;
  category: string;
  amount: number;
  type: string;
  dateLabel: string;
}

export interface TransactionRequestDto {
  title: string;
  category: string;
  amount: number;
  type: string;
  dateLabel: string;
}

export interface FinanceSnapshotDto {
  accounts: AccountDto[];
  budgets: BudgetDto[];
  goals: GoalDto[];
  transactions: TransactionDto[];
}

/* ----------------------------- Productivity ----------------------------- */

export interface TaskDto {
  id: string;
  title: string;
  dueLabel: string;
  time: string;
  priority: string;
  completed: boolean;
  courseCode?: string | null;
}

export interface TaskRequestDto {
  title: string;
  dueLabel: string;
  time: string;
  priority: string;
  completed: boolean;
  courseCode?: string | null;
}

export interface SimpleEntryDto {
  id: string;
  title: string;
  meta?: string | null;
}

export interface SimpleRequestDto {
  title: string;
  meta?: string | null;
}

export interface ProductivitySnapshotDto {
  tasks: TaskDto[];
  reminders: SimpleEntryDto[];
  routines: SimpleEntryDto[];
  notes: SimpleEntryDto[];
  goals: SimpleEntryDto[];
}

/* -------------------------------- Study --------------------------------- */

export interface CourseDto {
  id: string;
  code: string;
  title: string;
  credits: number;
  grade: string;
  professor?: string | null;
  schedule?: string | null;
  room?: string | null;
}

export interface CourseRequestDto {
  code: string;
  title: string;
  credits: number;
  grade: string;
  professor?: string | null;
  schedule?: string | null;
  room?: string | null;
}

export interface AssignmentDto {
  id: string;
  title: string;
  courseCode: string;
  dueLabel: string;
  weight?: string | null;
  progress: number;
  checklistJson?: string | null;
}

export interface AssignmentRequestDto {
  title: string;
  courseCode: string;
  dueLabel: string;
  weight?: string | null;
  progress: number;
  checklistJson?: string | null;
}

export interface ExamDto {
  id: string;
  courseCode: string;
  title: string;
  daysAway: number;
  dateLabel: string;
  room?: string | null;
  readiness: number;
}

export interface ExamRequestDto {
  courseCode: string;
  title: string;
  daysAway: number;
  dateLabel: string;
  room?: string | null;
  readiness: number;
}

export interface BlockDto {
  id: string;
  title: string;
  courseCode: string;
  day: string;
  time: string;
  durationMin: number;
  status: string;
}

export interface BlockRequestDto {
  title: string;
  courseCode: string;
  day: string;
  time: string;
  durationMin: number;
  status: string;
}

export interface StudySnapshotDto {
  courses: CourseDto[];
  assignments: AssignmentDto[];
  exams: ExamDto[];
  blocks: BlockDto[];
}

/* -------------------------------- Career -------------------------------- */

export interface CareerGoalDto {
  id: string;
  title: string;
  focus?: string | null;
  horizon?: string | null;
  progress: number;
}

export interface CareerGoalRequestDto {
  title: string;
  focus?: string | null;
  horizon?: string | null;
  progress: number;
}

export interface CareerSkillDto {
  id: string;
  name: string;
  proficiency: number;
}

export interface CareerSkillRequestDto {
  name: string;
  proficiency: number;
}

export interface CareerMilestoneDto {
  id: string;
  title: string;
  done: boolean;
}

export interface CareerMilestoneRequestDto {
  title: string;
  done: boolean;
}

export interface CareerProjectDto {
  id: string;
  name: string;
  summary?: string | null;
  stack?: string | null;
}

export interface CareerProjectRequestDto {
  name: string;
  summary?: string | null;
  stack?: string | null;
}

export interface CareerApplicationDto {
  id: string;
  role: string;
  company: string;
  status: string;
  updatedLabel?: string | null;
  nextStep?: string | null;
  activityDate?: string | null;
}

export interface CareerApplicationRequestDto {
  role: string;
  company: string;
  status: string;
  updatedLabel?: string | null;
  nextStep?: string | null;
  activityDate?: string | null;
}

export interface CareerSnapshotDto {
  goals: CareerGoalDto[];
  skills: CareerSkillDto[];
  milestones: CareerMilestoneDto[];
  projects: CareerProjectDto[];
  applications: CareerApplicationDto[];
}

/* ------------------------------- Workspace ------------------------------ */

export interface FolderDto {
  id: string;
  name: string;
}

export interface FolderRequestDto {
  name: string;
}

export interface DocumentDto {
  id: string;
  title: string;
  category: string;
  folderId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  sizeLabel?: string | null;
  updatedAt?: string | null;
  favorite: boolean;
  contentState?: string | null;
  summary?: string | null;
  takeawaysJson?: string | null;
  checksumSha256?: string | null;
}

export interface DocumentRequestDto {
  title: string;
  category: string;
  folderId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  sizeLabel?: string | null;
  updatedAt?: string | null;
  favorite?: boolean | null;
  contentState?: string | null;
  summary?: string | null;
  takeawaysJson?: string | null;
}

export interface WorkspaceSnapshotDto {
  folders: FolderDto[];
  documents: DocumentDto[];
}

/* ------------------------------ Automation ------------------------------ */

export interface WorkflowDto {
  id: string;
  name: string;
  trigger: string;
  condition?: string | null;
  action: string;
  enabled: boolean;
  permissionsJson?: string | null;
  lastRun?: string | null;
}

export interface WorkflowRequestDto {
  name: string;
  trigger: string;
  condition?: string | null;
  action: string;
  enabled: boolean;
  permissionsJson?: string | null;
}

export interface AutomationLogDto {
  id: string;
  workflowName: string;
  result: string;
  detail: string;
  time: string;
}

export interface AutomationSnapshotDto {
  workflows: WorkflowDto[];
  logs: AutomationLogDto[];
}

/* ------------------------------- Assistant ------------------------------ */

export interface ThreadDto {
  id: string;
  title: string;
  updatedLabel?: string | null;
}

export interface ThreadDetailDto {
  id: string;
  title: string;
  updatedLabel?: string | null;
  messages: AssistantMessageDto[];
}

export interface AssistantMessageDto {
  id: string;
  role: string;
  text: string;
  timestampLabel?: string | null;
  attachmentJson?: string | null;
  proposalJson?: string | null;
  followUpsJson?: string | null;
}

export interface SendMessageRequestDto {
  message: string;
}

export interface SendMessageResponseDto {
  userMessage: AssistantMessageDto;
  assistantMessage: AssistantMessageDto;
}

/* --------------------------- Activity / search -------------------------- */

export interface ActivityDto {
  id: string;
  moduleCode: string;
  moduleLabel: string;
  title: string;
  detail: string;
  createdAt: string;
}

export interface NotificationDto {
  id: string;
  code: string;
  title: string;
  body?: string | null;
  moduleCode: string;
  route?: string | null;
  timeLabel?: string | null;
  read: boolean;
  dismissed: boolean;
}

export interface CreateNotificationRequestDto {
  code: string;
  title: string;
  body?: string | null;
  moduleCode: string;
  route?: string | null;
  timeLabel?: string | null;
}

export interface DashboardSummaryDto {
  finance: FinanceSnapshotDto;
  productivity: {
    tasksOpen: number;
    tasksDone: number;
    tasks: TaskDto[];
  };
  study: StudySnapshotDto;
  workspace: {
    documents: number;
    folders: number;
  };
  automation: {
    active: number;
    total: number;
  };
}

export type SearchModuleCode =
  | 'assistant'
  | 'finance'
  | 'productivity'
  | 'study'
  | 'career'
  | 'workspace'
  | 'automation';

export interface SearchResultDto {
  id: string;
  module: SearchModuleCode | string;
  type: string;
  title: string;
  description: string;
  route: string;
}

export interface SearchResponseDto {
  query: string;
  module: string;
  page: number;
  size: number;
  total: number;
  hasMore: boolean;
  results: SearchResultDto[];
}

/* -------------------------------- Health -------------------------------- */

export interface HealthResponseDto {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}
