import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  ASSISTANT_THREADS,
  CAREER,
  FINANCE,
  NOTIFICATIONS,
  PRODUCTIVITY,
  TASKS,
  createEmptyAssistantThread,
  type AppNotification,
  type ApplicationItem,
  type ApplicationStatus,
  type AssistantDecisionStatus,
  type AssistantMessage,
  type AssistantThread,
  type CareerGoal,
  type FinanceAccount,
  type FinanceBudget,
  type FinanceGoal,
  type FinanceTransaction,
  type ProjectItem,
  type RoadmapItem,
  type SkillItem,
  STUDY,
  type AssignmentChecklistItem,
  type AssignmentItem,
  type CourseItem,
  type ExamItem,
  type SimpleEntry,
  type StudyBlockItem,
  type TaskItem,
  type TaskPriority,
  WORKSPACE,
  type DocumentCategory,
  type WorkspaceDocument,
  type WorkspaceDocumentContentState,
  type WorkspaceFolder,
  formatCurrency,
} from '@/data/mock-data';
import {
  ACTIVITY_LOG_LIMIT,
  createActivityEntry,
  createSeedActivityLog,
  type ActivityEntry,
  type ActivityLogInput,
  type SimpleListKey,
} from '@/lib/activity';
import {
  AUTOMATION_LOG_LIMIT,
  AUTOMATION_UNDO_LIMIT,
  AUTOMATION_UNDO_WINDOW_MS,
  createSeedAutomationLogs,
  createSeedAutomationWorkflows,
  formatCooldownDuration,
  formatPermissionLabel,
  getActionPermissions,
  getDefaultCooldownSeconds,
  getMissingPermissions,
  type AutomationLogEntry,
  type AutomationRule,
  type AutomationRunResult,
  type AutomationUndoAction,
  type AutomationUndoRecord,
} from '@/lib/automation';
import { formatFileSize, normalizeWorkspaceFileName } from '@/lib/workspace';
import { getSessionMode } from '@/services/session';
import {
  configureSyncEngine,
  isBackendSyncEnabled,
  notifyWorkspaceChange,
  registerSyncModules,
} from '@/repositories/sync-engine';
import { financeSyncModule } from '@/repositories/finance-repository';
import { productivitySyncModule } from '@/repositories/productivity-repository';
import { studySyncModule } from '@/repositories/study-repository';
import { careerSyncModule } from '@/repositories/career-repository';
import { workspaceSyncModule } from '@/repositories/workspace-repository';
import { automationSyncModule } from '@/repositories/automation-repository';


export interface AssistantProposalDecision {
  status: AssistantDecisionStatus;
  decidedLabel: string;
  auto: boolean;
}

export type AssistantProposalDisplayStatus = 'pending' | AssistantDecisionStatus;

export interface AssistantProposalDisplay {
  status: AssistantProposalDisplayStatus;
  auto: boolean;
  decidedLabel?: string;
}

export type FinanceTransactionInput = Omit<FinanceTransaction, 'id'> & { id?: string };
export type TaskInput = Omit<TaskItem, 'id'> & { id?: string };
export type SimpleEntryInput = Omit<SimpleEntry, 'id'> & { id?: string };
export type CareerGoalInput = Omit<CareerGoal, 'id'> & { id?: string };
export type CareerSkillInput = Omit<SkillItem, 'id'> & { id?: string };
export type CareerMilestoneInput = Omit<RoadmapItem, 'id'> & { id?: string };
export type CareerProjectInput = Omit<ProjectItem, 'id'> & { id?: string };
export type CareerApplicationInput = Omit<ApplicationItem, 'id'> & { id?: string };

export interface WorkspaceDocumentInput {
  id?: string;
  title: string;
  category: DocumentCategory;
  folderId: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  sizeLabel?: string;
  updatedAt?: number;
  lastAccessedAt?: number;
  favorite?: boolean;
  contentState: WorkspaceDocumentContentState;
  summary?: string;
  takeaways?: string[];
}

export interface WorkspaceDocumentPatch {
  title?: string;
  category?: DocumentCategory;
  folderId?: string;
  favorite?: boolean;
}

export interface AutomationWorkflowInput {
  name: string;
  trigger: string;
  condition: string;
  action: string;
  permissions?: string[];
  grantedPermissions?: string[];
  cooldownSeconds?: number;
}

/**
 * Persisted local UI state for the interactive workspace preview.
 *
 * Only non-sensitive identifiers, flags and local preview conversation
 * content are stored. No credentials, tokens or profile secrets are ever written here.
 */
export interface FinanceAccountInput { name: string; kind: FinanceAccount['kind']; balance: number; }
export interface StudyCourseInput { code:string; title:string; credits:number; grade:string; professor:string; schedule:string; room:string; }
export interface StudyAssignmentInput { title:string; courseCode:string; dueLabel:string; weight:string; progress:number; }
export interface StudyExamInput { courseCode:string; title:string; daysAway:number; dateLabel:string; room:string; readiness:number; }
export interface RoutineProgress { lastDoneDate: string; streak: number; }

interface WorkspaceState {
  taskOverrides: Record<string, boolean>;
  readNotificationIds: string[];
  dismissedNotificationIds: string[];
  activityLog: ActivityEntry[];
  assistantThreads: AssistantThread[];
  assistantActiveThreadId: string;
  assistantProposalDecisions: Record<string, AssistantProposalDecision>;
  assistantAutoConfirmLowRisk: boolean;
  financeAccounts: FinanceAccount[];
  financeTransactions: FinanceTransaction[];
  financeBudgets: FinanceBudget[];
  financeGoals: FinanceGoal[];
  productivityTasks: TaskItem[];
  productivityReminders: SimpleEntry[];
  productivityRoutines: SimpleEntry[];
  productivityRoutineProgress: Record<string, RoutineProgress>;
  productivityNotes: SimpleEntry[];
  productivityGoals: SimpleEntry[];
  studyCourses: CourseItem[];
  studyAssignments: AssignmentItem[];
  studyExams: ExamItem[];
  studyStudyBlocks: StudyBlockItem[];
  studyGpaOverride: number | null;
  studyPomodoroEndMs: number | null;
  studyPomodoroDurationMin: number;
  studyPomodoroRunning: boolean;
  careerGoals: CareerGoal[];
  careerSkills: SkillItem[];
  careerRoadmap: RoadmapItem[];
  careerProjects: ProjectItem[];
  careerApplications: ApplicationItem[];
  workspaceFolders: WorkspaceFolder[];
  workspaceDocuments: WorkspaceDocument[];
  automationWorkflows: AutomationRule[];
  automationLogs: AutomationLogEntry[];
  automationUndoRecords: AutomationUndoRecord[];
  setTaskCompleted: (taskId: string, completed: boolean) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (notificationId: string) => void;
  restoreNotification: (notificationId: string) => void;
  logActivity: (input: ActivityLogInput) => void;
  undoActivity: (entryId: string) => boolean;
  addAssistantThread: (thread: AssistantThread) => void;
  setAssistantActiveThread: (threadId: string) => void;
  appendAssistantMessage: (threadId: string, message: AssistantMessage) => void;
  renameAssistantThread: (threadId: string, title: string) => void;
  deleteAssistantThread: (threadId: string) => void;
  decideAssistantProposal: (
    proposalId: string,
    status: AssistantDecisionStatus,
    auto?: boolean,
  ) => void;
  setAssistantAutoConfirmLowRisk: (enabled: boolean) => void;
  addFinanceAccount: (input: FinanceAccountInput) => void;
  updateFinanceAccount: (accountId: string, input: FinanceAccountInput) => void;
  deleteFinanceAccount: (accountId: string) => { ok: boolean; message?: string };
  addFinanceTransaction: (input: FinanceTransactionInput) => void;
  updateFinanceTransaction: (transactionId: string, input: FinanceTransactionInput) => void;
  deleteFinanceTransaction: (transactionId: string) => void;
  addFinanceBudget: (budget: Omit<FinanceBudget, 'id'> & { id?: string }) => void;
  updateFinanceBudget: (budgetId: string, patch: Partial<Omit<FinanceBudget, 'id'>>) => void;
  deleteFinanceBudget: (budgetId: string) => void;
  addFinanceGoal: (goal: Omit<FinanceGoal, 'id'> & { id?: string }) => void;
  updateFinanceGoal: (goalId: string, patch: Partial<Omit<FinanceGoal, 'id'>>) => void;
  deleteFinanceGoal: (goalId: string) => void;
  addProductivityTask: (input: TaskInput) => void;
  updateProductivityTask: (taskId: string, patch: Partial<Omit<TaskItem, 'id'>>) => void;
  deleteProductivityTask: (taskId: string) => void;
  addSimpleEntry: (list: SimpleListName, input: SimpleEntryInput) => void;
  updateSimpleEntry: (list: SimpleListName, id: string, patch: Partial<Omit<SimpleEntry, 'id'>>) => void;
  deleteSimpleEntry: (list: SimpleListName, id: string) => void;
  markRoutineDoneToday: (routineId: string, dateKey: string) => void;
  addStudyCourse: (input: StudyCourseInput) => void;
  updateStudyCourse: (code: string, patch: Partial<CourseItem>) => void;
  deleteStudyCourse: (code: string) => void;
  addStudyAssignment: (input: StudyAssignmentInput) => void;
  updateStudyAssignment: (assignmentId: string, patch: Partial<Omit<AssignmentItem, 'id'>>) => void;
  deleteStudyAssignment: (assignmentId: string) => void;
  toggleAssignmentChecklist: (assignmentId: string, checklistId: string) => void;
  addStudyExam: (input: StudyExamInput) => void;
  updateStudyExam: (examId: string, patch: Partial<Omit<ExamItem, 'id'>>) => void;
  deleteStudyExam: (examId: string) => void;
  addStudyBlock: (input: Omit<StudyBlockItem,'id'> & { id?: string }) => void;
  deleteStudyBlock: (id: string) => void;
  setStudyGpaOverride: (value: number | null) => void;
  startPomodoro: (durationMin?: number) => void;
  pausePomodoro: (remainingMs: number) => void;
  resetPomodoro: (durationMin?: number) => void;
  addCareerGoal: (input: CareerGoalInput) => void;
  updateCareerGoal: (goalId: string, patch: Partial<Omit<CareerGoal, 'id'>>) => void;
  deleteCareerGoal: (goalId: string) => void;
  addCareerSkill: (input: CareerSkillInput) => void;
  updateCareerSkill: (skillId: string, patch: Partial<Omit<SkillItem, 'id'>>) => void;
  deleteCareerSkill: (skillId: string) => void;
  addCareerMilestone: (input: CareerMilestoneInput) => void;
  updateCareerMilestone: (milestoneId: string, patch: Partial<Omit<RoadmapItem, 'id'>>) => void;
  toggleCareerMilestone: (milestoneId: string) => void;
  deleteCareerMilestone: (milestoneId: string) => void;
  addCareerProject: (input: CareerProjectInput) => void;
  updateCareerProject: (projectId: string, patch: Partial<Omit<ProjectItem, 'id'>>) => void;
  deleteCareerProject: (projectId: string) => void;
  addCareerApplication: (input: CareerApplicationInput) => void;
  updateCareerApplication: (
    applicationId: string,
    patch: Partial<Omit<ApplicationItem, 'id'>>,
  ) => void;
  updateCareerApplicationStatus: (applicationId: string, status: ApplicationStatus) => void;
  deleteCareerApplication: (applicationId: string) => void;
  addWorkspaceFolder: (name: string) => string | null;
  deleteWorkspaceFolder: (folderId: string) => boolean;
  addWorkspaceDocument: (input: WorkspaceDocumentInput) => string | null;
  updateWorkspaceDocument: (documentId: string, patch: WorkspaceDocumentPatch) => void;
  toggleWorkspaceDocumentFavorite: (documentId: string) => void;
  markWorkspaceDocumentAccessed: (documentId: string) => void;
  deleteWorkspaceDocument: (documentId: string) => void;
  toggleAutomationWorkflow: (workflowId: string) => void;
  toggleAutomationPermission: (workflowId: string, permissionId: string) => void;
  createAutomationWorkflow: (input: AutomationWorkflowInput) => AutomationRule | null;
  runAutomationWorkflow: (workflowId: string) => AutomationRunResult;
  undoAutomationExecution: (recordId: string) => AutomationRunResult;
}

export type SimpleListName = SimpleListKey;

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

const SIMPLE_LIST_LABEL: Record<SimpleListName, string> = {
  productivityReminders: 'Reminder',
  productivityRoutines: 'Routine',
  productivityNotes: 'Note',
  productivityGoals: 'Personal goal',
};

function appendActivity(
  state: Pick<WorkspaceState, 'activityLog'>,
  input: ActivityLogInput,
): ActivityEntry[] {
  return [createActivityEntry(input), ...state.activityLog].slice(0, ACTIVITY_LOG_LIMIT);
}

function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatTransactionDetail(tx: Pick<FinanceTransaction, 'title' | 'type' | 'amount' | 'category'>): string {
  const sign = tx.type === 'expense' ? '-' : tx.type === 'income' ? '+' : '';
  return `${tx.title} · ${sign}${formatMoney(tx.amount)} ${tx.category}`;
}

function formatApplicationStatus(status: ApplicationStatus): string {
  return `${status.charAt(0)}${status.slice(1).toLowerCase()}`;
}

function normalizeCategory(value: string): string {
  return value.trim().toLowerCase();
}

function accountDelta(type: FinanceTransaction['type'], amount: number): number {
  if (type === 'income') return amount;
  return -amount;
}

function budgetDelta(type: FinanceTransaction['type'], amount: number): number {
  if (type === 'expense') return amount;
  return 0;
}

function applyTransactionEffect(
  accounts: FinanceAccount[],
  budgets: FinanceBudget[],
  tx: Pick<FinanceTransaction, 'type' | 'amount' | 'category'>,
  direction: 1 | -1,
  accountId?: string,
): { accounts: FinanceAccount[]; budgets: FinanceBudget[] } {
  const amt = Math.max(0, tx.amount) * direction;
  const aDelta = accountDelta(tx.type, amt);
  const bDelta = budgetDelta(tx.type, amt);
  const nextAccounts = accounts.map((account, index) => {
    const target = accountId ? account.id === accountId : index === 0;
    if (!target) return account;
    return { ...account, balance: Number((account.balance + aDelta).toFixed(2)) };
  });
  const category = normalizeCategory(tx.category);
  let matched = false;
  const nextBudgets = budgets.map((budget) => {
    if (normalizeCategory(budget.category) !== category) return budget;
    matched = true;
    return { ...budget, spent: Math.max(0, Number((budget.spent + bDelta).toFixed(2))) };
  });
  return { accounts: nextAccounts, budgets: matched ? nextBudgets : budgets };
}

function resolveAccountIdForTransaction(
  tx: FinanceTransaction | undefined,
  accounts: FinanceAccount[],
): string | undefined {
  if (!accounts.length) return undefined;
  if (tx?.type === 'savings') {
    return accounts.find((a) => a.kind === 'savings')?.id ?? accounts[0]?.id;
  }
  return accounts.find((a) => a.kind === 'checking')?.id ?? accounts[0]?.id;
}

function normalizeTask(input: TaskInput): TaskItem {
  return {
    id: input.id ?? nextId('task'),
    title: input.title.trim(),
    dueLabel: input.dueLabel.trim() || 'Today',
    time: input.time.trim() || '09:00',
    priority: (input.priority ?? 'MEDIUM') as TaskPriority,
    completed: Boolean(input.completed),
    courseCode: input.courseCode?.trim() || undefined,
  };
}

function normalizeSimple(input: SimpleEntryInput, prefix: string): SimpleEntry {
  return { id: input.id ?? nextId(prefix), title: input.title.trim(), meta: input.meta.trim() };
}

const APPLICATION_STATUSES: ApplicationStatus[] = ['SAVED', 'APPLIED', 'INTERVIEWING', 'OFFER'];

function isValidApplicationStatus(value: string): value is ApplicationStatus {
  return (APPLICATION_STATUSES as string[]).includes(value);
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function normalizeCareerGoal(input: CareerGoalInput): CareerGoal {
  return {
    id: input.id ?? nextId('cgoal'),
    title: input.title.trim() || 'Untitled goal',
    focus: input.focus.trim(),
    horizon: input.horizon.trim(),
    progress: clampUnit(Number(input.progress)),
  };
}

function normalizeCareerSkill(input: CareerSkillInput): SkillItem {
  return {
    id: input.id ?? nextId('skill'),
    name: input.name.trim() || 'Untitled skill',
    proficiency: clampUnit(Number(input.proficiency)),
  };
}

function normalizeCareerMilestone(input: CareerMilestoneInput): RoadmapItem {
  return {
    id: input.id ?? nextId('milestone'),
    title: input.title.trim() || 'Untitled milestone',
    done: Boolean(input.done),
  };
}

function normalizeCareerProject(input: CareerProjectInput): ProjectItem {
  return {
    id: input.id ?? nextId('project'),
    name: input.name.trim() || 'Untitled project',
    summary: input.summary.trim(),
    stack: input.stack.trim(),
  };
}

function normalizeCareerApplication(input: CareerApplicationInput): ApplicationItem {
  const status = isValidApplicationStatus(input.status) ? input.status : 'SAVED';
  return {
    id: input.id ?? nextId('application'),
    role: input.role.trim(),
    company: input.company.trim(),
    status,
    updatedLabel: input.updatedLabel.trim() || 'Just now',
    nextStep: input.nextStep?.trim() || undefined,
    activityDate: input.activityDate?.trim() || undefined,
  };
}

const INITIAL_AUTOMATION_WORKFLOWS = createSeedAutomationWorkflows();
const INITIAL_AUTOMATION_LOGS = createSeedAutomationLogs(INITIAL_AUTOMATION_WORKFLOWS);

interface AutomationEffectResult {
  detail: string;
  changes: Partial<WorkspaceState>;
  actions: AutomationUndoAction[];
}

/**
 * Local preview execution for M7 workflows. Every branch performs a real
 * mutation against workspace store slices and returns the inverse actions
 * captured in an AutomationUndoRecord.
 */
function executeAutomationEffect(
  workflow: AutomationRule,
  state: WorkspaceState,
  now: number,
): AutomationEffectResult | null {
  const action = workflow.action;

  if (action === 'Move 20% to Emergency Fund') {
    const fromAccount =
      state.financeAccounts.find((account) => account.kind === 'checking') ??
      state.financeAccounts[0];
    const toAccount = state.financeAccounts.find((account) => account.kind === 'savings');
    if (!fromAccount || !toAccount) return null;
    const totalIncome = state.financeTransactions
      .filter((transaction) => transaction.type === 'income')
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const desired = Number((totalIncome * 0.2).toFixed(2));
    const amount = Math.min(desired, Math.max(0, Number(fromAccount.balance.toFixed(2))));
    if (amount <= 0) return null;

    const transactionId = nextId('tx');
    const goal = state.financeGoals.find((item) => item.name === 'Emergency Fund');
    const transaction: FinanceTransaction = {
      id: transactionId,
      title: 'Allowance Split → Emergency Fund',
      category: 'Savings',
      amount,
      type: 'savings',
      dateLabel: 'Today',
    };
    const financeAccounts = state.financeAccounts.map((account) => {
      if (account.id === fromAccount.id) {
        return { ...account, balance: Number((account.balance - amount).toFixed(2)) };
      }
      if (account.id === toAccount.id) {
        return { ...account, balance: Number((account.balance + amount).toFixed(2)) };
      }
      return account;
    });
    const financeGoals = goal
      ? state.financeGoals.map((item) =>
          item.id === goal.id
            ? { ...item, saved: Number((item.saved + amount).toFixed(2)) }
            : item,
        )
      : state.financeGoals;

    return {
      detail: `Moved $${amount.toFixed(2)} to Emergency Fund`,
      changes: {
        financeAccounts,
        financeTransactions: [transaction, ...state.financeTransactions],
        financeGoals,
      },
      actions: [
        {
          kind: 'reverse-finance-transfer',
          transactionId,
          fromAccountId: fromAccount.id,
          toAccountId: toAccount.id,
          amount,
          goalId: goal?.id,
        },
      ],
    };
  }

  if (action === 'Summarise the week in Assistant') {
    const threadId = nextId('thread');
    const message: AssistantMessage = {
      id: nextId('msg'),
      role: 'assistant',
      text: 'Weekly recap: 3 focus sessions logged, 2 assignments progressed and spending stayed inside budget. Next week: protect two deep-work blocks before the CS-401 exam.',
      timestampLabel: 'Just now',
    };
    const thread: AssistantThread = {
      id: threadId,
      title: 'Weekly Study Recap',
      updatedLabel: 'Just now',
      messages: [message],
    };
    return {
      detail: 'Summarised the week in Assistant',
      changes: {
        assistantThreads: [thread, ...state.assistantThreads],
        assistantActiveThreadId: threadId,
      },
      actions: [
        {
          kind: 'remove-assistant-thread',
          id: threadId,
          previousActiveThreadId: state.assistantActiveThreadId,
        },
      ],
    };
  }

  if (action === 'Upload receipt to Workspace') {
    const folderId = state.workspaceFolders[0]?.id;
    if (!folderId) return null;
    const documentId = nextId('doc');
    const sizeBytes = 128_000;
    const document: WorkspaceDocument = {
      id: documentId,
      title: 'Rent Receipt — Auto-filed',
      category: 'PDF',
      folderId,
      fileName: 'rent-receipt-auto.pdf',
      mimeType: 'application/pdf',
      sizeBytes,
      sizeLabel: formatFileSize(sizeBytes),
      updatedAt: now,
      lastAccessedAt: now,
      favorite: false,
      contentState: 'metadata-only',
      summary: 'Metadata-only receipt filed by the Rent Receipt Filing automation.',
      takeaways: [],
    };
    return {
      detail: 'Filed rent receipt in Workspace',
      changes: { workspaceDocuments: [document, ...state.workspaceDocuments] },
      actions: [{ kind: 'remove-workspace-document', id: documentId }],
    };
  }

  if (action === 'Create high-priority task') {
    const taskId = nextId('task');
    const task: TaskItem = {
      id: taskId,
      title: `${workflow.name} follow-up`,
      dueLabel: 'Today',
      time: '18:00',
      priority: 'HIGH',
      completed: false,
    };
    return {
      detail: `Created task “${task.title}”`,
      changes: { productivityTasks: [task, ...state.productivityTasks] },
      actions: [{ kind: 'remove-task', id: taskId }],
    };
  }

  if (action === 'Schedule 60m study block') {
    const blockId = nextId('block');
    const block: StudyBlockItem = {
      id: blockId,
      title: `${workflow.name} study block`,
      courseCode: 'CS-401',
      day: 'Today',
      time: '18:00',
      durationMin: 60,
      status: 'queued',
    };
    return {
      detail: `Scheduled 60m study block for ${workflow.name}`,
      changes: { studyStudyBlocks: [block, ...state.studyStudyBlocks] },
      actions: [{ kind: 'remove-study-block', id: blockId }],
    };
  }

  const isBudgetAlert = action === 'Create budget alert reminder';
  const reminderId = nextId('rem');
  const reminder: SimpleEntry = {
    id: reminderId,
    title: `${workflow.name} reminder`,
    meta: isBudgetAlert
      ? 'Budget threshold alert · review category spending'
      : 'SE-302 Architecture Diagram · 2h before deadline',
  };
  return {
    detail: isBudgetAlert
      ? `Created budget alert reminder for ${workflow.name}`
      : 'Created reminder for SE-302 Architecture Diagram',
    changes: { productivityReminders: [reminder, ...state.productivityReminders] },
    actions: [{ kind: 'remove-reminder', id: reminderId }],
  };
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (rawSet, get, api) => {
      // Every local mutation is diffed and forwarded to the repository sync
      // engine when a real backend session is active. Hydration and server
      // acknowledgements use the store's setState directly and never loop back.
      const set = ((partial: any, replace?: boolean) => {
        if (!isBackendSyncEnabled()) {
          rawSet(partial, replace as any);
          return;
        }
        const before = api.getState();
        rawSet(partial, replace as any);
        notifyWorkspaceChange(before as any, api.getState() as any);
      }) as typeof rawSet;
      return {
      taskOverrides: {},
      readNotificationIds: [],
      dismissedNotificationIds: [],
      activityLog: createSeedActivityLog(),
      assistantThreads: ASSISTANT_THREADS,
      assistantActiveThreadId: ASSISTANT_THREADS[0]?.id ?? 'thread-briefing',
      assistantProposalDecisions: {},
      assistantAutoConfirmLowRisk: false,
      financeAccounts: FINANCE.accounts,
      financeTransactions: FINANCE.transactions,
      financeBudgets: FINANCE.budgets,
      financeGoals: FINANCE.goals,
      productivityTasks: PRODUCTIVITY.tasks,
      productivityReminders: PRODUCTIVITY.reminders,
      productivityRoutines: PRODUCTIVITY.routines,
      productivityRoutineProgress: {},
      productivityNotes: PRODUCTIVITY.notes,
      productivityGoals: PRODUCTIVITY.goals,
      studyCourses: STUDY.courses,
      studyAssignments: STUDY.assignments,
      studyExams: STUDY.exams,
      studyStudyBlocks: STUDY.studyBlocks,
      studyGpaOverride: null,
      studyPomodoroEndMs: null,
      studyPomodoroDurationMin: 25,
      studyPomodoroRunning: false,
      careerGoals: CAREER.goals,
      careerSkills: CAREER.skills,
      careerRoadmap: CAREER.roadmap,
      careerProjects: CAREER.projects,
      careerApplications: CAREER.applications,
      workspaceFolders: WORKSPACE.folders,
      workspaceDocuments: WORKSPACE.documents,
      automationWorkflows: INITIAL_AUTOMATION_WORKFLOWS,
      automationLogs: INITIAL_AUTOMATION_LOGS,
      automationUndoRecords: [],

      setTaskCompleted: (taskId, completed) =>
        set((state) => {
          const task = state.productivityTasks.find((item) => item.id === taskId);
          if (!task) {
            return {
              taskOverrides: { ...state.taskOverrides, [taskId]: completed },
              productivityTasks: state.productivityTasks.map((t) =>
                t.id === taskId ? { ...t, completed } : t,
              ),
            };
          }
          const previous = task.completed;
          return {
            taskOverrides: { ...state.taskOverrides, [taskId]: completed },
            productivityTasks: state.productivityTasks.map((t) =>
              t.id === taskId ? { ...t, completed } : t,
            ),
            activityLog: appendActivity(state, {
              module: 'productivity',
              title: completed ? 'Task completed' : 'Task reopened',
              detail: `${task.title} · ${task.dueLabel} ${task.time}`,
              route: '/module/productivity',
              source: 'user',
              undo: { kind: 'task-completion', taskId, previous },
            }),
          };
        }),

      markNotificationRead: (notificationId) =>
        set((state) => ({
          readNotificationIds: state.readNotificationIds.includes(notificationId)
            ? state.readNotificationIds
            : [...state.readNotificationIds, notificationId],
        })),

      markAllNotificationsRead: () =>
        set((state) => ({
          readNotificationIds: Array.from(
            new Set([
              ...state.readNotificationIds,
              ...getActiveNotifications(state.dismissedNotificationIds).map((n) => n.id),
            ]),
          ),
        })),

      dismissNotification: (notificationId) =>
        set((state) => ({
          dismissedNotificationIds: state.dismissedNotificationIds.includes(notificationId)
            ? state.dismissedNotificationIds
            : [...state.dismissedNotificationIds, notificationId],
        })),

      restoreNotification: (notificationId) =>
        set((state) => ({
          dismissedNotificationIds: state.dismissedNotificationIds.filter(
            (id) => id !== notificationId,
          ),
        })),

      logActivity: (input) =>
        set((state) => ({
          activityLog: appendActivity(state, input),
        })),

      undoActivity: (entryId) => {
        const entry = get().activityLog.find((item) => item.id === entryId);
        if (!entry?.undo || entry.undoneAt) return false;
        const undo = entry.undo;
        const undoneAt = Date.now();
        set((state) => {
          const activityLog = state.activityLog.map((item) =>
            item.id === entryId ? { ...item, undoneAt } : item,
          );
          switch (undo.kind) {
            case 'task-completion':
              return {
                activityLog,
                taskOverrides: { ...state.taskOverrides, [undo.taskId]: undo.previous },
                productivityTasks: state.productivityTasks.map((task) =>
                  task.id === undo.taskId ? { ...task, completed: undo.previous } : task,
                ),
              };
            case 'task-add':
              return {
                activityLog,
                productivityTasks: state.productivityTasks.filter(
                  (task) => task.id !== undo.taskId,
                ),
              };
            case 'task-delete': {
              if (state.productivityTasks.some((task) => task.id === undo.task.id)) {
                return { activityLog };
              }
              return {
                activityLog,
                productivityTasks: [undo.task, ...state.productivityTasks],
              };
            }
            case 'simple-add':
              return {
                activityLog,
                [undo.list]: (state[undo.list] as SimpleEntry[]).filter(
                  (item) => item.id !== undo.id,
                ),
              } as Partial<WorkspaceState>;
            case 'simple-delete': {
              const list = state[undo.list] as SimpleEntry[];
              if (list.some((item) => item.id === undo.entry.id)) return { activityLog };
              return {
                activityLog,
                [undo.list]: [undo.entry, ...list],
              } as Partial<WorkspaceState>;
            }
            case 'finance-transaction-add': {
              const existing = state.financeTransactions.find(
                (tx) => tx.id === undo.transactionId,
              );
              if (!existing) return { activityLog };
              const accountId = resolveAccountIdForTransaction(existing, state.financeAccounts);
              const reversed = applyTransactionEffect(
                state.financeAccounts,
                state.financeBudgets,
                existing,
                -1,
                accountId,
              );
              return {
                activityLog,
                financeTransactions: state.financeTransactions.filter(
                  (tx) => tx.id !== undo.transactionId,
                ),
                financeAccounts: reversed.accounts,
                financeBudgets: reversed.budgets,
              };
            }
            case 'finance-transaction-delete': {
              if (state.financeTransactions.some((tx) => tx.id === undo.transaction.id)) {
                return { activityLog };
              }
              const accountId = resolveAccountIdForTransaction(
                undo.transaction,
                state.financeAccounts,
              );
              const applied = applyTransactionEffect(
                state.financeAccounts,
                state.financeBudgets,
                undo.transaction,
                1,
                accountId,
              );
              return {
                activityLog,
                financeTransactions: [undo.transaction, ...state.financeTransactions],
                financeAccounts: applied.accounts,
                financeBudgets: applied.budgets,
              };
            }
            case 'workspace-document-delete': {
              if (state.workspaceDocuments.some((doc) => doc.id === undo.document.id)) {
                return { activityLog };
              }
              const folderId = state.workspaceFolders.some(
                (folder) => folder.id === undo.document.folderId,
              )
                ? undo.document.folderId
                : state.workspaceFolders[0]?.id ?? undo.document.folderId;
              return {
                activityLog,
                workspaceDocuments: [
                  { ...undo.document, folderId },
                  ...state.workspaceDocuments,
                ],
              };
            }
            case 'workspace-doc-favorite':
              return {
                activityLog,
                workspaceDocuments: state.workspaceDocuments.map((doc) =>
                  doc.id === undo.documentId ? { ...doc, favorite: undo.previous } : doc,
                ),
              };
            case 'career-milestone-toggle':
              return {
                activityLog,
                careerRoadmap: state.careerRoadmap.map((milestone) =>
                  milestone.id === undo.milestoneId
                    ? { ...milestone, done: undo.previous }
                    : milestone,
                ),
              };
            default:
              return { activityLog };
          }
        });
        return true;
      },

      addAssistantThread: (thread) => set((state) => ({ assistantThreads: [thread, ...state.assistantThreads] })),
      setAssistantActiveThread: (threadId) => set((state) => (state.assistantThreads.some((t) => t.id === threadId) ? { assistantActiveThreadId: threadId } : {})),
      appendAssistantMessage: (threadId, message) => set((state) => ({
        assistantThreads: state.assistantThreads.map((thread) => thread.id === threadId ? { ...thread, updatedLabel: 'Just now', messages: [...thread.messages, message] } : thread),
      })),
      renameAssistantThread: (threadId, title) => set((state) => ({ assistantThreads: state.assistantThreads.map((thread) => thread.id === threadId ? { ...thread, title } : thread) })),
      deleteAssistantThread: (threadId) => set((state) => {
        const remaining = state.assistantThreads.filter((thread) => thread.id !== threadId);
        if (remaining.length === 0) { const fallback = createEmptyAssistantThread(`thread-${Date.now()}`); return { assistantThreads: [fallback], assistantActiveThreadId: fallback.id }; }
        const activeStillExists = remaining.some((thread) => thread.id === state.assistantActiveThreadId);
        return { assistantThreads: remaining, assistantActiveThreadId: activeStillExists ? state.assistantActiveThreadId : remaining[0]!.id };
      }),
      decideAssistantProposal: (proposalId, status, auto = false) => set((state) => ({ assistantProposalDecisions: { ...state.assistantProposalDecisions, [proposalId]: { status, decidedLabel: 'Just now', auto } } })),
      setAssistantAutoConfirmLowRisk: (assistantAutoConfirmLowRisk) => set({ assistantAutoConfirmLowRisk }),

      addFinanceAccount: (input) => set((state) => {
        const name = input.name.trim(); if(!name) return {};
        const account: FinanceAccount = { id: nextId('acc'), name, kind: input.kind, balance: Number.isFinite(input.balance) ? Math.round(input.balance*100)/100 : 0 };
        return { financeAccounts: [account, ...state.financeAccounts], activityLog: appendActivity(state,{ module:'finance', title:'Account added', detail:`${account.name} • ${formatCurrency(account.balance,{decimals:true})}`, route:'/module/finance', source:'user' }) };
      }),
      updateFinanceAccount: (accountId, input) => set((state) => {
        const existing = state.financeAccounts.find((a)=>a.id===accountId); if(!existing) return {};
        const name = input.name.trim() || existing.name;
        const balance = Number.isFinite(input.balance) ? Math.round(input.balance*100)/100 : existing.balance;
        return { financeAccounts: state.financeAccounts.map((a)=>a.id===accountId?{...a,name,kind:input.kind,balance}:a), activityLog: appendActivity(state,{ module:'finance', title:'Account updated', detail:`${name} • ${formatCurrency(balance,{decimals:true})}`, route:'/module/finance', source:'user' }) };
      }),
      deleteFinanceAccount: (accountId) => {
        let result = { ok:false as boolean, message: undefined as string|undefined };
        set((state) => {
          const existing = state.financeAccounts.find((a)=>a.id===accountId);
          if(!existing){ result={ok:false,message:'Account not found.'}; return {}; }
          if(state.financeAccounts.length <= 1){ result={ok:false,message:'Keep at least one account.'}; return {}; }
          result={ok:true,message:undefined};
          return { financeAccounts: state.financeAccounts.filter((a)=>a.id!==accountId), activityLog: appendActivity(state,{ module:'finance', title:'Account removed', detail:existing.name, route:'/module/finance', source:'user' }) };
        });
        return result;
      },
      addFinanceTransaction: (input) => set((state) => {
        const tx: FinanceTransaction = { id: input.id ?? nextId('tx'), title: input.title.trim(), category: input.category.trim(), amount: Math.max(0, Number(input.amount)), type: input.type, dateLabel: input.dateLabel.trim() || 'Today' };
        const accountId = resolveAccountIdForTransaction(tx, state.financeAccounts);
        const applied = applyTransactionEffect(state.financeAccounts, state.financeBudgets, tx, 1, accountId);
        return {
          financeTransactions: [tx, ...state.financeTransactions],
          financeAccounts: applied.accounts,
          financeBudgets: applied.budgets,
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Transaction added',
            detail: formatTransactionDetail(tx),
            route: '/module/finance',
            source: 'user',
            undo: { kind: 'finance-transaction-add', transactionId: tx.id },
          }),
        };
      }),
      updateFinanceTransaction: (transactionId, input) => set((state) => {
        const existing = state.financeTransactions.find((t) => t.id === transactionId);
        if (!existing) return {};
        const accountId = resolveAccountIdForTransaction(existing, state.financeAccounts);
        const reversed = applyTransactionEffect(state.financeAccounts, state.financeBudgets, existing, -1, accountId);
        const nextTx: FinanceTransaction = { ...existing, title: input.title.trim(), category: input.category.trim(), amount: Math.max(0, Number(input.amount)), type: input.type, dateLabel: input.dateLabel.trim() || existing.dateLabel };
        const nextAccountId = resolveAccountIdForTransaction(nextTx, reversed.accounts);
        const applied = applyTransactionEffect(reversed.accounts, reversed.budgets, nextTx, 1, nextAccountId);
        return {
          financeTransactions: state.financeTransactions.map((t) => (t.id === transactionId ? nextTx : t)),
          financeAccounts: applied.accounts,
          financeBudgets: applied.budgets,
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Transaction updated',
            detail: formatTransactionDetail(nextTx),
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),
      deleteFinanceTransaction: (transactionId) => set((state) => {
        const existing = state.financeTransactions.find((t) => t.id === transactionId);
        if (!existing) return {};
        const accountId = resolveAccountIdForTransaction(existing, state.financeAccounts);
        const applied = applyTransactionEffect(state.financeAccounts, state.financeBudgets, existing, -1, accountId);
        return {
          financeTransactions: state.financeTransactions.filter((t) => t.id !== transactionId),
          financeAccounts: applied.accounts,
          financeBudgets: applied.budgets,
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Transaction deleted',
            detail: `${existing.title} · ${formatMoney(existing.amount)} removed`,
            route: '/module/finance',
            source: 'user',
            undo: { kind: 'finance-transaction-delete', transaction: existing },
          }),
        };
      }),
      addFinanceBudget: (budget) => set((state) => {
        const nextBudget: FinanceBudget = { id: budget.id ?? nextId('bud'), category: budget.category.trim(), spent: Math.max(0, Number(budget.spent)), limit: Math.max(0, Number(budget.limit)) };
        return {
          financeBudgets: [...state.financeBudgets, nextBudget],
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Budget created',
            detail: `${nextBudget.category} · limit ${formatMoney(nextBudget.limit)}`,
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),
      updateFinanceBudget: (budgetId, patch) => set((state) => {
        const existing = state.financeBudgets.find((budget) => budget.id === budgetId);
        if (!existing) return {};
        return {
          financeBudgets: state.financeBudgets.map((budget) => budget.id === budgetId ? { ...budget, ...patch, category: patch.category !== undefined ? patch.category.trim() : budget.category, spent: patch.spent !== undefined ? Math.max(0, Number(patch.spent)) : budget.spent, limit: patch.limit !== undefined ? Math.max(0, Number(patch.limit)) : budget.limit } : budget),
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Budget updated',
            detail: `${patch.category?.trim() || existing.category} budget adjusted`,
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),
      deleteFinanceBudget: (budgetId) => set((state) => {
        const existing = state.financeBudgets.find((budget) => budget.id === budgetId);
        if (!existing) return {};
        return {
          financeBudgets: state.financeBudgets.filter((budget) => budget.id !== budgetId),
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Budget deleted',
            detail: existing.category,
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),
      addFinanceGoal: (goal) => set((state) => {
        const nextGoal: FinanceGoal = { id: goal.id ?? nextId('goal'), name: goal.name.trim(), saved: Math.max(0, Number(goal.saved)), target: Math.max(1, Number(goal.target)) };
        return {
          financeGoals: [...state.financeGoals, nextGoal],
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Savings goal created',
            detail: `${nextGoal.name} · target ${formatMoney(nextGoal.target)}`,
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),
      updateFinanceGoal: (goalId, patch) => set((state) => {
        const existing = state.financeGoals.find((goal) => goal.id === goalId);
        if (!existing) return {};
        return {
          financeGoals: state.financeGoals.map((goal) => goal.id === goalId ? { ...goal, ...patch, name: patch.name !== undefined ? patch.name.trim() : goal.name, saved: patch.saved !== undefined ? Math.max(0, Number(patch.saved)) : goal.saved, target: patch.target !== undefined ? Math.max(1, Number(patch.target)) : goal.target } : goal),
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Savings goal updated',
            detail: patch.name?.trim() || existing.name,
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),
      deleteFinanceGoal: (goalId) => set((state) => {
        const existing = state.financeGoals.find((goal) => goal.id === goalId);
        if (!existing) return {};
        return {
          financeGoals: state.financeGoals.filter((goal) => goal.id !== goalId),
          activityLog: appendActivity(state, {
            module: 'finance',
            title: 'Savings goal deleted',
            detail: existing.name,
            route: '/module/finance',
            source: 'user',
          }),
        };
      }),

      addProductivityTask: (input) => set((state) => {
        const task = normalizeTask(input);
        return {
          productivityTasks: [task, ...state.productivityTasks],
          activityLog: appendActivity(state, {
            module: 'productivity',
            title: 'Task created',
            detail: `${task.title} · ${task.dueLabel} ${task.time}`,
            route: '/module/productivity',
            source: 'user',
            undo: { kind: 'task-add', taskId: task.id },
          }),
        };
      }),
      updateProductivityTask: (taskId, patch) => set((state) => {
        const existing = state.productivityTasks.find((task) => task.id === taskId);
        const productivityTasks = state.productivityTasks.map((t) => t.id === taskId ? { ...t, ...patch, title: patch.title !== undefined ? patch.title.trim() : t.title, dueLabel: patch.dueLabel !== undefined ? patch.dueLabel.trim() : t.dueLabel, time: patch.time !== undefined ? patch.time.trim() : t.time, courseCode: patch.courseCode !== undefined ? (patch.courseCode?.trim() || undefined) : t.courseCode } : t);
        if (!existing) return { productivityTasks };
        const nextTitle = patch.title !== undefined ? patch.title.trim() || existing.title : existing.title;
        return {
          productivityTasks,
          activityLog: appendActivity(state, {
            module: 'productivity',
            title: 'Task updated',
            detail: `${nextTitle} · ${patch.dueLabel?.trim() || existing.dueLabel}`,
            route: '/module/productivity',
            source: 'user',
          }),
        };
      }),
      deleteProductivityTask: (taskId) => set((state) => {
        const existing = state.productivityTasks.find((task) => task.id === taskId);
        if (!existing) return {};
        return {
          productivityTasks: state.productivityTasks.filter((t) => t.id !== taskId),
          activityLog: appendActivity(state, {
            module: 'productivity',
            title: 'Task deleted',
            detail: existing.title,
            route: '/module/productivity',
            source: 'user',
            undo: { kind: 'task-delete', task: existing },
          }),
        };
      }),
      addSimpleEntry: (list, input) => set((state) => {
        const entry = normalizeSimple(input, list.replace('productivity', '').toLowerCase());
        const label = SIMPLE_LIST_LABEL[list];
        return {
          [list]: [entry, ...(state[list] as SimpleEntry[])],
          activityLog: appendActivity(state, {
            module: 'productivity',
            title: `${label} created`,
            detail: entry.title,
            route: '/module/productivity',
            source: 'user',
            undo: { kind: 'simple-add', list, id: entry.id },
          }),
        } as Partial<WorkspaceState>;
      }),
      updateSimpleEntry: (list, id, patch) => set((state) => {
        const existing = (state[list] as SimpleEntry[]).find((entry) => entry.id === id);
        const nextList = (state[list] as SimpleEntry[]).map((e) => e.id === id ? { ...e, ...patch, title: patch.title !== undefined ? patch.title.trim() : e.title, meta: patch.meta !== undefined ? patch.meta.trim() : e.meta } : e);
        if (!existing) return { [list]: nextList } as Partial<WorkspaceState>;
        const label = SIMPLE_LIST_LABEL[list];
        return {
          [list]: nextList,
          activityLog: appendActivity(state, {
            module: 'productivity',
            title: `${label} updated`,
            detail: patch.title?.trim() || existing.title,
            route: '/module/productivity',
            source: 'user',
          }),
        } as Partial<WorkspaceState>;
      }),
      deleteSimpleEntry: (list, id) => set((state) => {
        const existing = (state[list] as SimpleEntry[]).find((item) => item.id === id);
        if (!existing) return {};
        const nextProgress = { ...state.productivityRoutineProgress };
        if (list === 'productivityRoutines') delete nextProgress[id];
        return {
          [list]: (state[list] as SimpleEntry[]).filter((item) => item.id !== id),
          productivityRoutineProgress: nextProgress,
          activityLog: appendActivity(state, { module: 'productivity', title: `${SIMPLE_LIST_LABEL[list]} removed`, detail: existing.title, route: '/module/productivity', source: 'user' }),
        } as Partial<WorkspaceState>;
      }),
      markRoutineDoneToday: (routineId, dateKey) => set((state) => {
        const routine = state.productivityRoutines.find((r) => r.id === routineId);
        if (!routine) return {};
        const prev = state.productivityRoutineProgress[routineId];
        if (prev?.lastDoneDate === dateKey) return {};
        const d = new Date(dateKey + 'T00:00:00'); d.setDate(d.getDate()-1);
        const yesterday = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        const streak = prev?.lastDoneDate === yesterday ? prev.streak + 1 : 1;
        return { productivityRoutineProgress: { ...state.productivityRoutineProgress, [routineId]: { lastDoneDate: dateKey, streak } }, activityLog: appendActivity(state, { module: 'productivity', title: 'Routine completed', detail: `${routine.title} • ${streak} day streak`, route: '/module/productivity', source: 'user' }) };
      }),
      addStudyCourse: (input) => set((state) => {
        const code = input.code.trim().toUpperCase(); const title = input.title.trim(); if(!code||!title) return {};
        if(state.studyCourses.some((c)=>c.code.toUpperCase()===code)) return {};
        const course: CourseItem = { code, title, credits: Math.max(0, Number(input.credits)||0), grade: input.grade.trim().toUpperCase() || 'N/A', professor: input.professor.trim()||'TBA', schedule: input.schedule.trim()||'TBA', room: input.room.trim()||'TBA' };
        return { studyCourses:[course,...state.studyCourses], activityLog: appendActivity(state,{ module:'study', title:'Course added', detail:`${course.code} • ${course.title}`, route:'/module/study', source:'user' }) };
      }),
      updateStudyCourse: (code, patch) => set((state) => {
        const existing = state.studyCourses.find((c) => c.code === code);
        if (!existing) return {};
        const next = state.studyCourses.map((c) => c.code === code ? { ...c, ...patch, code: c.code } : c);
        return { studyCourses: next, activityLog: appendActivity(state, { module: 'study', title: 'Course updated', detail: `${code} • ${patch.grade ? `Grade ${patch.grade}` : 'Details updated'}`, route: '/module/study', source: 'user' }) };
      }),
      deleteStudyCourse: (code) => set((state) => {
        const existing = state.studyCourses.find((c)=>c.code===code); if(!existing) return {};
        return { studyCourses: state.studyCourses.filter((c)=>c.code!==code), studyAssignments: state.studyAssignments.filter((a)=>a.courseCode!==code), studyExams: state.studyExams.filter((e)=>e.courseCode!==code), studyStudyBlocks: state.studyStudyBlocks.filter((b)=>b.courseCode!==code), activityLog: appendActivity(state,{ module:'study', title:'Course removed', detail:`${existing.code} • ${existing.title}`, route:'/module/study', source:'user' }) };
      }),
      addStudyAssignment: (input) => set((state) => {
        const title = input.title.trim(); if(!title) return {};
        const assignment: AssignmentItem = { id: nextId('asg'), title, courseCode: input.courseCode.trim()||'COURSE', dueLabel: input.dueLabel.trim()||'TBD', weight: input.weight.trim()||'—', progress: Math.max(0, Math.min(1, Number(input.progress)||0)), checklist: [] };
        return { studyAssignments:[assignment,...state.studyAssignments], activityLog: appendActivity(state,{ module:'study', title:'Assignment added', detail:`${assignment.courseCode} • ${assignment.title}`, route:'/module/study', source:'user' }) };
      }),
      updateStudyAssignment: (assignmentId, patch) => set((state) => {
        const existing = state.studyAssignments.find((a)=>a.id===assignmentId); if(!existing) return {};
        return { studyAssignments: state.studyAssignments.map((a)=> a.id===assignmentId ? { ...a, ...patch, title: patch.title !== undefined ? patch.title.trim() : a.title, courseCode: patch.courseCode !== undefined ? patch.courseCode.trim() : a.courseCode, dueLabel: patch.dueLabel !== undefined ? patch.dueLabel.trim() : a.dueLabel, weight: patch.weight !== undefined ? patch.weight.trim() : a.weight, progress: patch.progress !== undefined ? Math.max(0, Math.min(1, Number(patch.progress))) : a.progress } : a), activityLog: appendActivity(state,{ module:'study', title:'Assignment updated', detail:(patch.title ?? existing.title), route:'/module/study', source:'user' }) };
      }),
      deleteStudyAssignment: (assignmentId) => set((state) => {
        const existing = state.studyAssignments.find((a)=>a.id===assignmentId); if(!existing) return {};
        return { studyAssignments: state.studyAssignments.filter((a)=>a.id!==assignmentId), activityLog: appendActivity(state,{ module:'study', title:'Assignment removed', detail:existing.title, route:'/module/study', source:'user' }) };
      }),
      addStudyExam: (input) => set((state) => {
        const title=input.title.trim(); if(!title) return {};
        const exam: ExamItem = { id: nextId('exam'), courseCode: input.courseCode.trim()||'COURSE', title, daysAway: Math.max(0, Math.round(Number(input.daysAway)||0)), dateLabel: input.dateLabel.trim()||'TBD', room: input.room.trim()||'TBA', readiness: Math.max(0, Math.min(100, Math.round(Number(input.readiness)||0))) };
        return { studyExams: [...state.studyExams, exam].sort((a,b)=>a.daysAway-b.daysAway), activityLog: appendActivity(state,{ module:'study', title:'Exam added', detail:`${exam.courseCode} • ${exam.title}`, route:'/module/study', source:'user' }) };
      }),
      updateStudyExam: (examId, patch) => set((state) => {
        const existing = state.studyExams.find((e)=>e.id===examId); if(!existing) return {};
        const next = state.studyExams.map((e)=> e.id===examId ? { ...e, ...patch, title: patch.title !== undefined ? patch.title.trim() : e.title, courseCode: patch.courseCode !== undefined ? patch.courseCode.trim() : e.courseCode, dateLabel: patch.dateLabel !== undefined ? patch.dateLabel.trim() : e.dateLabel, room: patch.room !== undefined ? patch.room.trim() : e.room, daysAway: patch.daysAway !== undefined ? Math.max(0, Math.round(Number(patch.daysAway))) : e.daysAway, readiness: patch.readiness !== undefined ? Math.max(0, Math.min(100, Math.round(Number(patch.readiness)))) : e.readiness } : e).sort((a,b)=>a.daysAway-b.daysAway);
        return { studyExams: next, activityLog: appendActivity(state,{ module:'study', title:'Exam updated', detail:existing.title, route:'/module/study', source:'user' }) };
      }),
      deleteStudyExam: (examId) => set((state) => {
        const existing = state.studyExams.find((e)=>e.id===examId); if(!existing) return {};
        return { studyExams: state.studyExams.filter((e)=>e.id!==examId), activityLog: appendActivity(state,{ module:'study', title:'Exam removed', detail:existing.title, route:'/module/study', source:'user' }) };
      }),
      toggleAssignmentChecklist: (assignmentId, checklistId) => set((state) => {
        const assignment = state.studyAssignments.find((item) => item.id === assignmentId);
        const checklistItem = assignment?.checklist?.find((item) => item.id === checklistId);
        if (!assignment || !checklistItem) return {};
        const nextDone = !checklistItem.done;
        return {
          studyAssignments: state.studyAssignments.map((a) => {
            if (a.id !== assignmentId || !a.checklist) return a;
            const checklist = a.checklist.map((i) => i.id === checklistId ? { ...i, done: nextDone } : i);
            const done = checklist.filter((i) => i.done).length;
            const progress = checklist.length ? done / checklist.length : a.progress;
            return { ...a, checklist, progress };
          }),
          activityLog: appendActivity(state, {
            module: 'study',
            title: nextDone ? 'Checklist item completed' : 'Checklist item reopened',
            detail: `${assignment.courseCode} · ${checklistItem.label}`,
            route: '/module/study',
            source: 'user',
          }),
        };
      }),
      addStudyBlock: (input) => set((state) => {
        const block: StudyBlockItem = { id: input.id ?? nextId('block'), title: input.title.trim(), courseCode: input.courseCode.trim(), day: input.day.trim(), time: input.time.trim(), durationMin: Math.max(5, Number(input.durationMin) || 25), status: input.status ?? 'queued' };
        return {
          studyStudyBlocks: [block, ...state.studyStudyBlocks],
          activityLog: appendActivity(state, {
            module: 'study',
            title: 'Study block scheduled',
            detail: `${block.courseCode} · ${block.title} · ${block.day} ${block.time}`,
            route: '/module/study',
            source: 'user',
          }),
        };
      }),
      deleteStudyBlock: (id) => set((state) => {
        const existing = state.studyStudyBlocks.find((block) => block.id === id);
        if (!existing) return {};
        return {
          studyStudyBlocks: state.studyStudyBlocks.filter((b) => b.id !== id),
          activityLog: appendActivity(state, {
            module: 'study',
            title: 'Study block removed',
            detail: `${existing.courseCode} · ${existing.title}`,
            route: '/module/study',
            source: 'user',
          }),
        };
      }),
      setStudyGpaOverride: (value) => set((state) => {
        if (state.studyGpaOverride === value) return {};
        return {
          studyGpaOverride: value,
          activityLog: appendActivity(state, {
            module: 'study',
            title: value == null ? 'GPA override cleared' : 'GPA override updated',
            detail: value == null ? 'Using calculated credit-weighted GPA' : `Manual GPA set to ${value.toFixed(2)}`,
            route: '/module/study',
            source: 'user',
          }),
        };
      }),
      startPomodoro: (durationMin) => set((state) => { const mins = durationMin ?? state.studyPomodoroDurationMin; return { studyPomodoroDurationMin: mins, studyPomodoroRunning: true, studyPomodoroEndMs: Date.now() + mins * 60 * 1000 }; }),
      pausePomodoro: (remainingMs) => set((state) => ({ studyPomodoroRunning: false, studyPomodoroEndMs: null, studyPomodoroDurationMin: Math.max(1, Math.round(remainingMs / 60000)) })),
      resetPomodoro: (durationMin) => set((state) => ({ studyPomodoroRunning: false, studyPomodoroEndMs: null, studyPomodoroDurationMin: durationMin ?? 25 })),

      addCareerGoal: (input) => set((state) => {
        const goal = normalizeCareerGoal(input);
        return {
          careerGoals: [...state.careerGoals, goal],
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Career goal added',
            detail: goal.title,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      updateCareerGoal: (goalId, patch) => set((state) => {
        const existing = state.careerGoals.find((goal) => goal.id === goalId);
        if (!existing) return {};
        return {
          careerGoals: state.careerGoals.map((goal) => {
            if (goal.id !== goalId) return goal;
            return {
              ...goal,
              ...patch,
              title: patch.title !== undefined ? (patch.title.trim() || goal.title) : goal.title,
              focus: patch.focus !== undefined ? patch.focus.trim() : goal.focus,
              horizon: patch.horizon !== undefined ? patch.horizon.trim() : goal.horizon,
              progress: patch.progress !== undefined ? clampUnit(Number(patch.progress)) : goal.progress,
            };
          }),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Career goal updated',
            detail: patch.title?.trim() || existing.title,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      deleteCareerGoal: (goalId) => set((state) => {
        const existing = state.careerGoals.find((goal) => goal.id === goalId);
        if (!existing) return {};
        return {
          careerGoals: state.careerGoals.filter((goal) => goal.id !== goalId),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Career goal deleted',
            detail: existing.title,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),

      addCareerSkill: (input) => set((state) => {
        const skill = normalizeCareerSkill(input);
        return {
          careerSkills: [...state.careerSkills, skill],
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Skill added',
            detail: `${skill.name} · ${Math.round(skill.proficiency * 100)}% proficiency`,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      updateCareerSkill: (skillId, patch) => set((state) => {
        const existing = state.careerSkills.find((skill) => skill.id === skillId);
        if (!existing) return {};
        return {
          careerSkills: state.careerSkills.map((skill) => {
            if (skill.id !== skillId) return skill;
            return {
              ...skill,
              ...patch,
              name: patch.name !== undefined ? (patch.name.trim() || skill.name) : skill.name,
              proficiency: patch.proficiency !== undefined ? clampUnit(Number(patch.proficiency)) : skill.proficiency,
            };
          }),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Skill updated',
            detail: patch.name?.trim() || existing.name,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      deleteCareerSkill: (skillId) => set((state) => {
        const existing = state.careerSkills.find((skill) => skill.id === skillId);
        if (!existing) return {};
        return {
          careerSkills: state.careerSkills.filter((skill) => skill.id !== skillId),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Skill removed',
            detail: existing.name,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),

      addCareerMilestone: (input) => set((state) => {
        const milestone = normalizeCareerMilestone(input);
        return {
          careerRoadmap: [...state.careerRoadmap, milestone],
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Roadmap milestone added',
            detail: milestone.title,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      updateCareerMilestone: (milestoneId, patch) => set((state) => {
        const existing = state.careerRoadmap.find((milestone) => milestone.id === milestoneId);
        if (!existing) return {};
        return {
          careerRoadmap: state.careerRoadmap.map((milestone) => {
            if (milestone.id !== milestoneId) return milestone;
            return {
              ...milestone,
              ...patch,
              title: patch.title !== undefined ? (patch.title.trim() || milestone.title) : milestone.title,
              done: patch.done !== undefined ? Boolean(patch.done) : milestone.done,
            };
          }),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Roadmap milestone updated',
            detail: patch.title?.trim() || existing.title,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      toggleCareerMilestone: (milestoneId) => set((state) => {
        const existing = state.careerRoadmap.find((milestone) => milestone.id === milestoneId);
        if (!existing) return {};
        const previous = existing.done;
        return {
          careerRoadmap: state.careerRoadmap.map((milestone) => milestone.id === milestoneId ? { ...milestone, done: !milestone.done } : milestone),
          activityLog: appendActivity(state, {
            module: 'career',
            title: previous ? 'Roadmap milestone reopened' : 'Roadmap milestone completed',
            detail: existing.title,
            route: '/module/career',
            source: 'user',
            undo: { kind: 'career-milestone-toggle', milestoneId, previous },
          }),
        };
      }),
      deleteCareerMilestone: (milestoneId) => set((state) => {
        const existing = state.careerRoadmap.find((milestone) => milestone.id === milestoneId);
        if (!existing) return {};
        return {
          careerRoadmap: state.careerRoadmap.filter((milestone) => milestone.id !== milestoneId),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Roadmap milestone deleted',
            detail: existing.title,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),

      addCareerProject: (input) => set((state) => {
        const project = normalizeCareerProject(input);
        return {
          careerProjects: [...state.careerProjects, project],
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Project added',
            detail: project.name,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      updateCareerProject: (projectId, patch) => set((state) => {
        const existing = state.careerProjects.find((project) => project.id === projectId);
        if (!existing) return {};
        return {
          careerProjects: state.careerProjects.map((project) => {
            if (project.id !== projectId) return project;
            return {
              ...project,
              ...patch,
              name: patch.name !== undefined ? (patch.name.trim() || project.name) : project.name,
              summary: patch.summary !== undefined ? patch.summary.trim() : project.summary,
              stack: patch.stack !== undefined ? patch.stack.trim() : project.stack,
            };
          }),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Project updated',
            detail: patch.name?.trim() || existing.name,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      deleteCareerProject: (projectId) => set((state) => {
        const existing = state.careerProjects.find((project) => project.id === projectId);
        if (!existing) return {};
        return {
          careerProjects: state.careerProjects.filter((project) => project.id !== projectId),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Project deleted',
            detail: existing.name,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),

      addCareerApplication: (input) => set((state) => {
        const application = normalizeCareerApplication({ ...input, updatedLabel: input.updatedLabel || 'Just now' });
        return {
          careerApplications: [application, ...state.careerApplications],
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Application added',
            detail: `${application.role} · ${application.company}`,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      updateCareerApplication: (applicationId, patch) => set((state) => {
        const existing = state.careerApplications.find((application) => application.id === applicationId);
        if (!existing) return {};
        return {
          careerApplications: state.careerApplications.map((application) => {
            if (application.id !== applicationId) return application;
            const nextStatus = patch.status !== undefined && isValidApplicationStatus(patch.status) ? patch.status : application.status;
            return {
              ...application,
              ...patch,
              role: patch.role !== undefined ? patch.role.trim() : application.role,
              company: patch.company !== undefined ? patch.company.trim() : application.company,
              status: nextStatus,
              updatedLabel: patch.updatedLabel !== undefined ? (patch.updatedLabel.trim() || application.updatedLabel) : application.updatedLabel,
              nextStep: patch.nextStep !== undefined ? (patch.nextStep.trim() || undefined) : application.nextStep,
              activityDate: patch.activityDate !== undefined ? (patch.activityDate.trim() || undefined) : application.activityDate,
            };
          }),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Application updated',
            detail: `${patch.role?.trim() || existing.role} · ${patch.company?.trim() || existing.company}`,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      updateCareerApplicationStatus: (applicationId, status) => set((state) => {
        if (!isValidApplicationStatus(status)) return {};
        const existing = state.careerApplications.find((application) => application.id === applicationId);
        if (!existing) return {};
        return {
          careerApplications: state.careerApplications.map((application) => application.id === applicationId ? { ...application, status, updatedLabel: 'Just now' } : application),
          activityLog: appendActivity(state, {
            module: 'career',
            title: `Application moved to ${formatApplicationStatus(status)}`,
            detail: `${existing.role} · ${existing.company}`,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),
      deleteCareerApplication: (applicationId) => set((state) => {
        const existing = state.careerApplications.find((application) => application.id === applicationId);
        if (!existing) return {};
        return {
          careerApplications: state.careerApplications.filter((application) => application.id !== applicationId),
          activityLog: appendActivity(state, {
            module: 'career',
            title: 'Application deleted',
            detail: `${existing.role} · ${existing.company}`,
            route: '/module/career',
            source: 'user',
          }),
        };
      }),

      addWorkspaceFolder: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const state = get();
        const duplicate = state.workspaceFolders.some(
          (folder) => folder.name.toLowerCase() === trimmed.toLowerCase(),
        );
        if (duplicate) return null;
        const id = nextId('folder');
        set((current) => ({
          workspaceFolders: [...current.workspaceFolders, { id, name: trimmed }],
          activityLog: appendActivity(current, {
            module: 'workspace',
            title: 'Folder created',
            detail: trimmed,
            route: '/module/workspace',
            source: 'user',
          }),
        }));
        return id;
      },
      deleteWorkspaceFolder: (folderId) => {
        const state = get();
        const target = state.workspaceFolders.find((folder) => folder.id === folderId);
        if (!target) return false;
        const remaining = state.workspaceFolders.filter((folder) => folder.id !== folderId);
        if (remaining.length === 0) return false;
        const fallbackId = remaining[0]!.id;
        const now = Date.now();
        set({
          workspaceFolders: remaining,
          workspaceDocuments: state.workspaceDocuments.map((document) =>
            document.folderId === folderId
              ? { ...document, folderId: fallbackId, updatedAt: now }
              : document,
          ),
          activityLog: appendActivity(state, {
            module: 'workspace',
            title: 'Folder deleted',
            detail: `${target.name} · documents moved to ${remaining[0]!.name}`,
            route: '/module/workspace',
            source: 'user',
          }),
        });
        return true;
      },
      addWorkspaceDocument: (input) => {
        const state = get();
        const existingFolderId = state.workspaceFolders.some(
          (folder) => folder.id === input.folderId,
        )
          ? input.folderId
          : state.workspaceFolders[0]?.id;
        if (!existingFolderId) return null;
        const fileName = input.fileName?.trim() || undefined;
        if (fileName) {
          const normalizedName = normalizeWorkspaceFileName(fileName);
          const duplicate = state.workspaceDocuments.some((document) => {
            const docName = normalizeWorkspaceFileName(document.fileName || document.title);
            if (docName !== normalizedName) return false;
            if (input.sizeBytes != null && document.sizeBytes != null) {
              return document.sizeBytes === input.sizeBytes;
            }
            return true;
          });
          if (duplicate) return null;
        }
        const id = input.id;
        if (id && state.workspaceDocuments.some((document) => document.id === id)) {
          return null;
        }
        const documentId = id ?? nextId('doc');
        const document: WorkspaceDocument = {
          id: documentId,
          title: input.title.trim() || 'Untitled document',
          category: input.category,
          folderId: existingFolderId,
          fileName,
          mimeType: input.mimeType?.trim() || undefined,
          sizeBytes: input.sizeBytes,
          sizeLabel:
            input.sizeLabel?.trim() ||
            (input.sizeBytes != null ? formatFileSize(input.sizeBytes) : 'Size unknown'),
          updatedAt: input.updatedAt ?? Date.now(),
          lastAccessedAt: input.lastAccessedAt,
          favorite: Boolean(input.favorite),
          contentState: input.contentState,
          summary: input.summary?.trim() ?? '',
          takeaways: input.takeaways ?? [],
        };
        set((current) => ({
          workspaceDocuments: [document, ...current.workspaceDocuments],
          activityLog: appendActivity(current, {
            module: 'workspace',
            title: 'Document added',
            detail: `${document.title} · ${document.category}`,
            route: '/module/workspace',
            source: 'user',
          }),
        }));
        return documentId;
      },
      updateWorkspaceDocument: (documentId, patch) =>
        set((state) => {
          const existing = state.workspaceDocuments.find((document) => document.id === documentId);
          const workspaceDocuments = state.workspaceDocuments.map((document) => {
            if (document.id !== documentId) return document;
            const nextTitle =
              patch.title !== undefined ? patch.title.trim() || document.title : document.title;
            const nextFolderId =
              patch.folderId !== undefined &&
              state.workspaceFolders.some((folder) => folder.id === patch.folderId)
                ? patch.folderId
                : document.folderId;
            const nextCategory = patch.category ?? document.category;
            const nextFavorite = patch.favorite ?? document.favorite;
            const metadataChanged =
              nextTitle !== document.title ||
              nextFolderId !== document.folderId ||
              nextCategory !== document.category;
            return {
              ...document,
              title: nextTitle,
              folderId: nextFolderId,
              category: nextCategory,
              favorite: nextFavorite,
              updatedAt: metadataChanged ? Date.now() : document.updatedAt,
            };
          });
          if (!existing) return { workspaceDocuments };
          const nextTitle = patch.title !== undefined ? patch.title.trim() || existing.title : existing.title;
          const changed =
            nextTitle !== existing.title ||
            (patch.folderId !== undefined && patch.folderId !== existing.folderId) ||
            (patch.category !== undefined && patch.category !== existing.category);
          if (!changed) return { workspaceDocuments };
          return {
            workspaceDocuments,
            activityLog: appendActivity(state, {
              module: 'workspace',
              title: 'Document updated',
              detail: nextTitle,
              route: '/module/workspace',
              source: 'user',
            }),
          };
        }),
      toggleWorkspaceDocumentFavorite: (documentId) =>
        set((state) => {
          const existing = state.workspaceDocuments.find((document) => document.id === documentId);
          if (!existing) return {};
          const previous = existing.favorite;
          return {
            workspaceDocuments: state.workspaceDocuments.map((document) =>
              document.id === documentId
                ? { ...document, favorite: !document.favorite }
                : document,
            ),
            activityLog: appendActivity(state, {
              module: 'workspace',
              title: previous ? 'Removed from favorites' : 'Added to favorites',
              detail: existing.title,
              route: '/module/workspace',
              source: 'user',
              undo: { kind: 'workspace-doc-favorite', documentId, previous },
            }),
          };
        }),
      markWorkspaceDocumentAccessed: (documentId) =>
        set((state) => ({
          workspaceDocuments: state.workspaceDocuments.map((document) =>
            document.id === documentId
              ? { ...document, lastAccessedAt: Date.now() }
              : document,
          ),
        })),
      deleteWorkspaceDocument: (documentId) =>
        set((state) => {
          const existing = state.workspaceDocuments.find((document) => document.id === documentId);
          if (!existing) return {};
          return {
            workspaceDocuments: state.workspaceDocuments.filter(
              (document) => document.id !== documentId,
            ),
            activityLog: appendActivity(state, {
              module: 'workspace',
              title: 'Document deleted',
              detail: existing.title,
              route: '/module/workspace',
              source: 'user',
              undo: { kind: 'workspace-document-delete', document: existing },
            }),
          };
        }),

      toggleAutomationWorkflow: (workflowId) =>
        set((state) => {
          const workflow = state.automationWorkflows.find((item) => item.id === workflowId);
          if (!workflow) return {};
          const enabled = !workflow.enabled;
          return {
            automationWorkflows: state.automationWorkflows.map((item) =>
              item.id === workflowId ? { ...item, enabled } : item,
            ),
            activityLog: appendActivity(state, {
              module: 'automation',
              title: enabled ? 'Automation enabled' : 'Automation paused',
              detail: workflow.name,
              route: '/module/automation',
              source: 'user',
            }),
          };
        }),

      toggleAutomationPermission: (workflowId, permissionId) =>
        set((state) => {
          const workflow = state.automationWorkflows.find((item) => item.id === workflowId);
          if (!workflow || !workflow.permissions.includes(permissionId)) return {};
          const wasGranted = workflow.grantedPermissions.includes(permissionId);
          const grantedPermissions = wasGranted
            ? workflow.grantedPermissions.filter((permission) => permission !== permissionId)
            : [...workflow.grantedPermissions, permissionId];
          return {
            automationWorkflows: state.automationWorkflows.map((item) =>
              item.id === workflowId ? { ...item, grantedPermissions } : item,
            ),
            activityLog: appendActivity(state, {
              module: 'automation',
              title: wasGranted ? 'Permission revoked' : 'Permission granted',
              detail: `${workflow.name} · ${formatPermissionLabel(permissionId)}`,
              route: '/module/automation',
              source: 'user',
            }),
          };
        }),

      createAutomationWorkflow: (input) => {
        const name = input.name.trim();
        const trigger = input.trigger.trim();
        const condition = input.condition.trim();
        const action = input.action.trim();
        if (!name || !trigger || !condition || !action) return null;
        const state = get();
        if (
          state.automationWorkflows.some(
            (workflow) => workflow.name.toLowerCase() === name.toLowerCase(),
          )
        ) {
          return null;
        }
        const actionPermissions = getActionPermissions(action);
        const permissions =
          input.permissions && input.permissions.length > 0
            ? Array.from(new Set(input.permissions))
            : actionPermissions;
        const grantedPermissions = input.grantedPermissions
          ? permissions.filter((permission) => input.grantedPermissions!.includes(permission))
          : [...permissions];
        const workflow: AutomationRule = {
          id: nextId('wf'),
          name,
          trigger,
          condition,
          action,
          enabled: true,
          permissions,
          grantedPermissions,
          cooldownSeconds: Math.max(
            0,
            Math.round(input.cooldownSeconds ?? getDefaultCooldownSeconds()),
          ),
          lastRun: 'Never',
          lastRunAt: null,
        };
        set((current) => ({
          automationWorkflows: [...current.automationWorkflows, workflow],
          activityLog: appendActivity(current, {
            module: 'automation',
            title: 'Automation created',
            detail: `${name} · ${action}`,
            route: '/module/automation',
            source: 'user',
          }),
        }));
        return workflow;
      },

      runAutomationWorkflow: (workflowId) => {
        const state = get();
        const workflow = state.automationWorkflows.find((item) => item.id === workflowId);
        if (!workflow) {
          return { ok: false, status: 'error', message: 'That automation rule no longer exists.' };
        }
        const now = Date.now();

        const logSkipped = (detail: string) => {
          set((current) => ({
            automationLogs: [
              {
                id: nextId('log'),
                workflowId: workflow.id,
                workflowName: workflow.name,
                result: 'skipped' as const,
                detail,
                createdAt: now,
              },
              ...current.automationLogs,
            ].slice(0, AUTOMATION_LOG_LIMIT),
            activityLog: appendActivity(current, {
              module: 'automation',
              title: 'Automation blocked',
              detail: `${workflow.name} · ${detail}`,
              route: '/module/automation',
              source: 'automation',
            }),
          }));
        };

        if (!workflow.enabled) {
          const message = 'This workflow is paused. Enable it before simulating a run.';
          logSkipped('Workflow is paused');
          return { ok: false, status: 'blocked', message };
        }

        const missing = getMissingPermissions(workflow);
        if (missing.length > 0) {
          const detail = `Missing ${missing.join(', ')} permission${missing.length === 1 ? '' : 's'}`;
          logSkipped(detail);
          const labels = missing.map((permission) => formatPermissionLabel(permission)).join(', ');
          return {
            ok: false,
            status: 'blocked',
            message: `Blocked by the Zero-Trust guard — grant ${labels} before running.`,
          };
        }

        if (workflow.lastRunAt != null && workflow.cooldownSeconds > 0) {
          const elapsed = now - workflow.lastRunAt;
          const windowMs = workflow.cooldownSeconds * 1000;
          if (elapsed < windowMs) {
            const remaining = Math.ceil((windowMs - elapsed) / 1000);
            const detail = `Cooldown active · retry in ${formatCooldownDuration(remaining)}`;
            logSkipped(detail);
            return {
              ok: false,
              status: 'blocked',
              message: `Cooldown active — try again in ${formatCooldownDuration(remaining)}.`,
            };
          }
        }

        const effect = executeAutomationEffect(workflow, state, now);
        if (!effect) {
          const detail = 'No target was available for this action';
          logSkipped(detail);
          return { ok: false, status: 'error', message: `Could not run ${workflow.name}: ${detail}.` };
        }

        const recordId = nextId('undo');
        const record: AutomationUndoRecord = {
          id: recordId,
          workflowId: workflow.id,
          workflowName: workflow.name,
          summary: effect.detail,
          actions: effect.actions,
          createdAt: now,
        };
        const logEntry: AutomationLogEntry = {
          id: nextId('log'),
          workflowId: workflow.id,
          workflowName: workflow.name,
          result: 'applied',
          detail: effect.detail,
          createdAt: now,
        };

        set((current) => ({
          ...effect.changes,
          automationWorkflows: current.automationWorkflows.map((item) =>
            item.id === workflowId
              ? { ...item, lastRunAt: now, lastRun: 'Just now' }
              : item,
          ),
          automationLogs: [logEntry, ...current.automationLogs].slice(0, AUTOMATION_LOG_LIMIT),
          automationUndoRecords: [record, ...current.automationUndoRecords].slice(
            0,
            AUTOMATION_UNDO_LIMIT,
          ),
          activityLog: appendActivity(current, {
            module: 'automation',
            title: `${workflow.name} executed`,
            detail: effect.detail,
            route: '/module/automation',
            source: 'automation',
          }),
        }));

        return {
          ok: true,
          status: 'applied',
          message: effect.detail,
          recordId,
        };
      },

      undoAutomationExecution: (recordId) => {
        const state = get();
        const record = state.automationUndoRecords.find((item) => item.id === recordId);
        if (!record) {
          return { ok: false, status: 'error', message: 'That undo record no longer exists.' };
        }
        if (record.undoneAt) {
          return { ok: false, status: 'error', message: 'This run has already been undone.' };
        }
        const now = Date.now();
        if (now - record.createdAt > AUTOMATION_UNDO_WINDOW_MS) {
          return {
            ok: false,
            status: 'error',
            message: 'The undo window for this run has expired.',
          };
        }

        let financeAccounts = state.financeAccounts;
        let financeTransactions = state.financeTransactions;
        let financeGoals = state.financeGoals;
        let productivityTasks = state.productivityTasks;
        let productivityReminders = state.productivityReminders;
        let studyStudyBlocks = state.studyStudyBlocks;
        let workspaceDocuments = state.workspaceDocuments;
        let assistantThreads = state.assistantThreads;
        let assistantActiveThreadId = state.assistantActiveThreadId;

        for (const action of record.actions) {
          switch (action.kind) {
            case 'remove-reminder':
              productivityReminders = productivityReminders.filter((item) => item.id !== action.id);
              break;
            case 'remove-task':
              productivityTasks = productivityTasks.filter((item) => item.id !== action.id);
              break;
            case 'remove-study-block':
              studyStudyBlocks = studyStudyBlocks.filter((item) => item.id !== action.id);
              break;
            case 'remove-workspace-document':
              workspaceDocuments = workspaceDocuments.filter((item) => item.id !== action.id);
              break;
            case 'remove-assistant-thread': {
              const remaining = assistantThreads.filter((item) => item.id !== action.id);
              if (remaining.length === 0) {
                const fallback = createEmptyAssistantThread(nextId('thread'));
                assistantThreads = [fallback];
                assistantActiveThreadId = fallback.id;
              } else {
                assistantThreads = remaining;
                if (!remaining.some((item) => item.id === assistantActiveThreadId)) {
                  assistantActiveThreadId = remaining.some(
                    (item) => item.id === action.previousActiveThreadId,
                  )
                    ? action.previousActiveThreadId
                    : remaining[0]!.id;
                }
              }
              break;
            }
            case 'reverse-finance-transfer': {
              const transaction = financeTransactions.find(
                (item) => item.id === action.transactionId,
              );
              if (!transaction) {
                return {
                  ok: false,
                  status: 'error',
                  message: 'The linked finance transaction no longer exists, so it cannot be reversed.',
                };
              }
              financeTransactions = financeTransactions.filter(
                (item) => item.id !== action.transactionId,
              );
              financeAccounts = financeAccounts.map((account) => {
                if (account.id === action.fromAccountId) {
                  return {
                    ...account,
                    balance: Number((account.balance + action.amount).toFixed(2)),
                  };
                }
                if (account.id === action.toAccountId) {
                  return {
                    ...account,
                    balance: Number((account.balance - action.amount).toFixed(2)),
                  };
                }
                return account;
              });
              if (action.goalId) {
                financeGoals = financeGoals.map((goal) =>
                  goal.id === action.goalId
                    ? { ...goal, saved: Math.max(0, Number((goal.saved - action.amount).toFixed(2))) }
                    : goal,
                );
              }
              break;
            }
          }
        }

        set((current) => ({
          financeAccounts,
          financeTransactions,
          financeGoals,
          productivityTasks,
          productivityReminders,
          studyStudyBlocks,
          workspaceDocuments,
          assistantThreads,
          assistantActiveThreadId,
          automationUndoRecords: current.automationUndoRecords.map((item) =>
            item.id === recordId ? { ...item, undoneAt: now } : item,
          ),
          automationLogs: [
            {
              id: nextId('log'),
              workflowId: record.workflowId,
              workflowName: record.workflowName,
              result: 'undone' as const,
              detail: `Undid ${record.summary}`,
              createdAt: now,
            },
            ...current.automationLogs,
          ].slice(0, AUTOMATION_LOG_LIMIT),
          activityLog: appendActivity(current, {
            module: 'automation',
            title: `${record.workflowName} undone`,
            detail: `Rolled back: ${record.summary}`,
            route: '/module/automation',
            source: 'automation',
          }),
        }));

        return {
          ok: true,
          status: 'undone',
          message: `Undid ${record.workflowName}: ${record.summary}`,
          recordId,
        };
      },
      };
    },
    {
      name: 'paios.workspace.v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        taskOverrides: s.taskOverrides,
        readNotificationIds: s.readNotificationIds,
        dismissedNotificationIds: s.dismissedNotificationIds,
        activityLog: s.activityLog,
        assistantThreads: s.assistantThreads,
        assistantActiveThreadId: s.assistantActiveThreadId,
        assistantProposalDecisions: s.assistantProposalDecisions,
        assistantAutoConfirmLowRisk: s.assistantAutoConfirmLowRisk,
        financeAccounts: s.financeAccounts,
        financeTransactions: s.financeTransactions,
        financeBudgets: s.financeBudgets,
        financeGoals: s.financeGoals,
        productivityTasks: s.productivityTasks,
        productivityReminders: s.productivityReminders,
        productivityRoutines: s.productivityRoutines,
        productivityRoutineProgress: s.productivityRoutineProgress,
        productivityNotes: s.productivityNotes,
        productivityGoals: s.productivityGoals,
        studyCourses: s.studyCourses,
        studyAssignments: s.studyAssignments,
        studyExams: s.studyExams,
        studyStudyBlocks: s.studyStudyBlocks,
        studyGpaOverride: s.studyGpaOverride,
        studyPomodoroEndMs: s.studyPomodoroEndMs,
        studyPomodoroDurationMin: s.studyPomodoroDurationMin,
        studyPomodoroRunning: s.studyPomodoroRunning,
        careerGoals: s.careerGoals,
        careerSkills: s.careerSkills,
        careerRoadmap: s.careerRoadmap,
        careerProjects: s.careerProjects,
        careerApplications: s.careerApplications,
        workspaceFolders: s.workspaceFolders,
        workspaceDocuments: s.workspaceDocuments,
        automationWorkflows: s.automationWorkflows,
        automationLogs: s.automationLogs,
        automationUndoRecords: s.automationUndoRecords,
      }),
    },
  ),
);

function resetBackendWorkspaceData(): void {
  useWorkspaceStore.setState({
    taskOverrides: {},
    readNotificationIds: [],
    dismissedNotificationIds: [],
    activityLog: [],
    assistantThreads: [],
    assistantActiveThreadId: '',
    assistantProposalDecisions: {},
    assistantAutoConfirmLowRisk: false,
    financeAccounts: [],
    financeTransactions: [],
    financeBudgets: [],
    financeGoals: [],
    productivityTasks: [],
    productivityReminders: [],
    productivityRoutines: [],
    productivityRoutineProgress: {},
    productivityNotes: [],
    productivityGoals: [],
    studyCourses: [],
    studyAssignments: [],
    studyExams: [],
    studyStudyBlocks: [],
    studyGpaOverride: null,
    studyPomodoroEndMs: null,
    studyPomodoroDurationMin: 25,
    studyPomodoroRunning: false,
    careerGoals: [],
    careerSkills: [],
    careerRoadmap: [],
    careerProjects: [],
    careerApplications: [],
    workspaceFolders: [],
    workspaceDocuments: [],
    automationWorkflows: [],
    automationLogs: [],
    automationUndoRecords: [],
  });
}

configureSyncEngine({
  store: {
    getState: () => useWorkspaceStore.getState() as unknown as Record<string, any>,
    setState: (patch) =>
      useWorkspaceStore.setState(patch as unknown as Partial<WorkspaceState>, false),
    reset: resetBackendWorkspaceData,
  },
  isEnabled: () => getSessionMode() === 'backend',
});

// Register all domain modules so backend hydration replaces local seed data
// with authoritative server snapshots (empty for fresh accounts).
registerSyncModules([
  financeSyncModule,
  productivitySyncModule,
  studySyncModule,
  careerSyncModule,
  workspaceSyncModule,
  automationSyncModule,
]);

export function getAssistantProposalDisplay(
  proposalId: string,
  decisions: Record<string, AssistantProposalDecision>,
): AssistantProposalDisplay {
  const decision = decisions[proposalId];
  if (!decision) return { status: 'pending', auto: false };
  return { status: decision.status, auto: decision.auto, decidedLabel: decision.decidedLabel };
}

export function isTaskCompleted(task: TaskItem, overrides: Record<string, boolean>): boolean {
  return overrides[task.id] ?? task.completed;
}

export function getTaskCounts(overrides: Record<string, boolean>, tasks: TaskItem[] = TASKS): { open: number; done: number; total: number } {
  const done = tasks.reduce((count, task) => count + (isTaskCompleted(task, overrides) ? 1 : 0), 0);
  return { open: tasks.length - done, done, total: tasks.length };
}

export function getTaskCountsFromList(tasks: TaskItem[]): { open: number; done: number; total: number } {
  const done = tasks.reduce((count, task) => count + (task.completed ? 1 : 0), 0);
  return { open: tasks.length - done, done, total: tasks.length };
}

export function getActiveNotifications(dismissedIds: string[] = []): AppNotification[] {
  return NOTIFICATIONS.filter((notification) => !dismissedIds.includes(notification.id));
}

export function isNotificationUnread(
  notificationId: string,
  readIds: string[],
  dismissedIds: string[] = [],
): boolean {
  if (dismissedIds.includes(notificationId)) return false;
  const notification = NOTIFICATIONS.find((item) => item.id === notificationId);
  return Boolean(notification?.unread && !readIds.includes(notification.id));
}

export function getUnreadNotificationCount(
  readIds: string[],
  dismissedIds: string[] = [],
): number {
  return getActiveNotifications(dismissedIds).reduce(
    (count, notification) =>
      count + (notification.unread && !readIds.includes(notification.id) ? 1 : 0),
    0,
  );
}

export function getFinanceTotals(state: Pick<WorkspaceState, 'financeAccounts' | 'financeTransactions' | 'financeBudgets'>) {
  const totalBalance = state.financeAccounts.reduce((sum, account) => sum + account.balance, 0);
  const monthlyIncome = state.financeTransactions.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
  const monthlyExpenses = state.financeTransactions.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
  const monthlySavings = state.financeTransactions.filter((tx) => tx.type === 'savings').reduce((sum, tx) => sum + tx.amount, 0);
  const budgetSpent = state.financeBudgets.reduce((sum, budget) => sum + budget.spent, 0);
  const budgetTotal = state.financeBudgets.reduce((sum, budget) => sum + budget.limit, 0);
  return { totalBalance, monthlyIncome, monthlyExpenses, monthlySavings, budgetSpent, budgetTotal };
}

export function getCareerSummary(
  state: Pick<WorkspaceState, 'careerGoals' | 'careerApplications'>,
) {
  const primaryGoal = state.careerGoals[0];
  const goalProgress = primaryGoal?.progress ?? 0;
  const interviewing = state.careerApplications.filter((application) => application.status === 'INTERVIEWING').length;
  const offers = state.careerApplications.filter((application) => application.status === 'OFFER').length;
  const applied = state.careerApplications.filter((application) => application.status === 'APPLIED').length;
  const saved = state.careerApplications.filter((application) => application.status === 'SAVED').length;
  return {
    primaryGoal,
    goalProgress,
    trackedApplications: state.careerApplications.length,
    interviewing,
    offers,
    applied,
    saved,
  };
}

export function getCareerRoadmapProgress(milestones: RoadmapItem[]): number {
  if (!milestones.length) return 0;
  return milestones.filter((milestone) => milestone.done).length / milestones.length;
}

export function getWorkspaceCounts(
  state: Pick<WorkspaceState, 'workspaceFolders' | 'workspaceDocuments'>,
) {
  return {
    documents: state.workspaceDocuments.length,
    folders: state.workspaceFolders.length,
    favorites: state.workspaceDocuments.filter((document) => document.favorite).length,
  };
}

export function getAutomationSummary(
  state: Pick<WorkspaceState, 'automationWorkflows'>
) {
  const active = state.automationWorkflows.filter((workflow) => workflow.enabled).length;
  const blocked = state.automationWorkflows.filter(
    (workflow) => getMissingPermissions(workflow).length > 0,
  ).length;
  return {
    active,
    total: state.automationWorkflows.length,
    blocked,
  };
}
