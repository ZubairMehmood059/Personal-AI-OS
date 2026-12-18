import type {
  ApplicationItem,
  AssistantThread,
  CareerGoal,
  CourseItem,
  ExamItem,
  FinanceBudget,
  FinanceGoal,
  FinanceTransaction,
  ModuleId,
  ProjectItem,
  RoadmapItem,
  SearchEntry,
  SimpleEntry,
  SkillItem,
  StudyBlockItem,
  TaskItem,
  WorkspaceDocument,
  WorkspaceFolder,
} from '@/data/mock-data';
import type { AutomationRule } from '@/lib/automation';
import { getWorkspaceFolderName } from '@/lib/workspace';

export type SearchModuleFilter = 'all' | ModuleId;

export const SEARCH_MODULE_FILTERS: { value: SearchModuleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'assistant', label: 'M1' },
  { value: 'finance', label: 'M2' },
  { value: 'productivity', label: 'M3' },
  { value: 'study', label: 'M4' },
  { value: 'career', label: 'M5' },
  { value: 'workspace', label: 'M6' },
  { value: 'automation', label: 'M7' },
];

interface SearchState {
  assistantThreads: AssistantThread[];
  productivityTasks: TaskItem[];
  productivityReminders: SimpleEntry[];
  productivityRoutines: SimpleEntry[];
  productivityNotes: SimpleEntry[];
  productivityGoals: SimpleEntry[];
  studyCourses: CourseItem[];
  studyAssignments: { id: string; title: string; courseCode: string; dueLabel: string }[];
  studyExams: ExamItem[];
  studyStudyBlocks: StudyBlockItem[];
  financeTransactions: FinanceTransaction[];
  financeBudgets: FinanceBudget[];
  financeGoals: FinanceGoal[];
  careerGoals: CareerGoal[];
  careerSkills: SkillItem[];
  careerRoadmap: RoadmapItem[];
  careerProjects: ProjectItem[];
  careerApplications: ApplicationItem[];
  workspaceDocuments: WorkspaceDocument[];
  workspaceFolders: WorkspaceFolder[];
  automationWorkflows: AutomationRule[];
}

export function buildSearchEntries(state: SearchState): SearchEntry[] {
  const entries: SearchEntry[] = [];

  for (const thread of state.assistantThreads) {
    const last = thread.messages[thread.messages.length - 1];
    entries.push({
      id: `search-thread-${thread.id}`,
      module: 'assistant',
      code: 'M1',
      title: thread.title,
      subtitle: last ? `Thread • ${thread.updatedLabel}` : `Thread • ${thread.updatedLabel}`,
      route: '/assistant',
      keywords: `assistant chat thread conversation ${thread.title} ${(last?.text ?? '').slice(0, 120)}`,
    });
  }

  for (const task of state.productivityTasks) {
    entries.push({
      id: `search-task-${task.id}`,
      module: 'productivity',
      code: 'M3',
      title: task.title,
      subtitle: `Task • ${task.priority} • ${task.dueLabel} ${task.time}`,
      route: '/module/productivity',
      keywords: `task todo planner productivity ${task.courseCode ?? ''} ${task.dueLabel} ${task.priority} ${task.completed ? 'done completed' : 'open'}`,
    });
  }

  const simpleProductivity = (
    items: SimpleEntry[],
    kind: string,
    keyword: string,
  ): SearchEntry[] =>
    items.map((item) => ({
      id: `search-${keyword}-${item.id}`,
      module: 'productivity' as const,
      code: 'M3' as const,
      title: item.title,
      subtitle: `${kind} • ${item.meta}`,
      route: '/module/productivity',
      keywords: `productivity ${keyword} ${kind.toLowerCase()} ${item.title} ${item.meta}`,
    }));

  entries.push(...simpleProductivity(state.productivityReminders, 'Reminder', 'reminder'));
  entries.push(...simpleProductivity(state.productivityRoutines, 'Routine', 'routine'));
  entries.push(...simpleProductivity(state.productivityNotes, 'Note', 'note'));
  entries.push(...simpleProductivity(state.productivityGoals, 'Personal goal', 'goal'));

  for (const course of state.studyCourses) {
    entries.push({
      id: `search-course-${course.code}`,
      module: 'study',
      code: 'M4',
      title: `${course.code} — ${course.title}`,
      subtitle: `Course • ${course.credits} credits • ${course.grade}`,
      route: `/module/study?course=${encodeURIComponent(course.code)}`,
      keywords: `study course class ${course.code} ${course.title} ${course.professor} ${course.room} ${course.schedule}`,
    });
  }

  for (const assignment of state.studyAssignments) {
    entries.push({
      id: `search-assignment-${assignment.id}`,
      module: 'study',
      code: 'M4',
      title: assignment.title,
      subtitle: `Assignment • ${assignment.courseCode} • ${assignment.dueLabel}`,
      route: '/module/study',
      keywords: `study assignment homework due ${assignment.courseCode} ${assignment.title} ${assignment.dueLabel}`,
    });
  }

  for (const exam of state.studyExams) {
    entries.push({
      id: `search-exam-${exam.id}`,
      module: 'study',
      code: 'M4',
      title: `${exam.courseCode} ${exam.title}`,
      subtitle: `Exam • ${exam.dateLabel} • ${exam.room}`,
      route: '/module/study',
      keywords: `study exam final test ${exam.courseCode} ${exam.title} ${exam.dateLabel} ${exam.room}`,
    });
  }

  for (const block of state.studyStudyBlocks) {
    entries.push({
      id: `search-study-block-${block.id}`,
      module: 'study',
      code: 'M4',
      title: block.title,
      subtitle: `Study block • ${block.courseCode} • ${block.day} ${block.time}`,
      route: '/module/study',
      keywords: `study planner block focus pomodoro ${block.courseCode} ${block.title} ${block.day}`,
    });
  }

  for (const tx of state.financeTransactions) {
    entries.push({
      id: `search-tx-${tx.id}`,
      module: 'finance',
      code: 'M2',
      title: tx.title,
      subtitle: `${tx.type === 'income' ? 'Income' : tx.type === 'savings' ? 'Savings' : tx.type === 'transfer' ? 'Transfer' : 'Expense'} • ${tx.category} • $${tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      route: '/module/finance',
      keywords: `finance transaction ${tx.type} ${tx.category} ${tx.title} ${tx.amount}`,
    });
  }

  for (const budget of state.financeBudgets) {
    entries.push({
      id: `search-budget-${budget.id}`,
      module: 'finance',
      code: 'M2',
      title: `${budget.category} budget`,
      subtitle: `Budget • $${budget.spent.toLocaleString()} of $${budget.limit.toLocaleString()}`,
      route: '/module/finance',
      keywords: `finance budget ${budget.category} spending limit`,
    });
  }

  for (const goal of state.financeGoals) {
    entries.push({
      id: `search-savings-${goal.id}`,
      module: 'finance',
      code: 'M2',
      title: goal.name,
      subtitle: `Savings goal • $${goal.saved.toLocaleString()} of $${goal.target.toLocaleString()}`,
      route: '/module/finance',
      keywords: `finance savings goal ${goal.name} target`,
    });
  }

  for (const goal of state.careerGoals) {
    entries.push({
      id: `search-career-goal-${goal.id}`,
      module: 'career',
      code: 'M5',
      title: goal.title,
      subtitle: `Career goal • ${goal.horizon} • ${Math.round(goal.progress * 100)}%`,
      route: '/module/career',
      keywords: `career goal ${goal.title} ${goal.focus} ${goal.horizon}`,
    });
  }

  for (const skill of state.careerSkills) {
    entries.push({
      id: `search-skill-${skill.id}`,
      module: 'career',
      code: 'M5',
      title: skill.name,
      subtitle: `Skill • ${Math.round(skill.proficiency * 100)}% proficiency`,
      route: '/module/career',
      keywords: `career skill ${skill.name} proficiency`,
    });
  }

  for (const milestone of state.careerRoadmap) {
    entries.push({
      id: `search-roadmap-${milestone.id}`,
      module: 'career',
      code: 'M5',
      title: milestone.title,
      subtitle: `Roadmap milestone • ${milestone.done ? 'Done' : 'Open'}`,
      route: '/module/career',
      keywords: `career roadmap milestone ${milestone.title} ${milestone.done ? 'done' : 'open'}`,
    });
  }

  for (const project of state.careerProjects) {
    entries.push({
      id: `search-project-${project.id}`,
      module: 'career',
      code: 'M5',
      title: project.name,
      subtitle: `Project • ${project.stack}`,
      route: '/module/career',
      keywords: `career project portfolio ${project.name} ${project.stack} ${project.summary}`,
    });
  }

  for (const application of state.careerApplications) {
    entries.push({
      id: `search-application-${application.id}`,
      module: 'career',
      code: 'M5',
      title: `${application.role} — ${application.company}`,
      subtitle: `Application • ${application.status}`,
      route: '/module/career',
      keywords: `career job application ${application.role} ${application.company} ${application.status} ${application.nextStep ?? ''}`,
    });
  }

  for (const doc of state.workspaceDocuments) {
    const folderName = getWorkspaceFolderName(state.workspaceFolders, doc.folderId);
    entries.push({
      id: `search-doc-${doc.id}`,
      module: 'workspace',
      code: 'M6',
      title: doc.title,
      subtitle: `${doc.category} • ${folderName}`,
      route: `/module/workspace?document=${encodeURIComponent(doc.id)}`,
      keywords: `workspace document file ${doc.title} ${doc.category} ${folderName} ${doc.fileName ?? ''} ${doc.summary ?? ''}`,
    });
  }

  for (const workflow of state.automationWorkflows) {
    entries.push({
      id: `search-workflow-${workflow.id}`,
      module: 'automation',
      code: 'M7',
      title: workflow.name,
      subtitle: `Automation • ${workflow.enabled ? 'Active' : 'Paused'}`,
      route: '/module/automation',
      keywords: `automation workflow rule ${workflow.name} ${workflow.trigger} ${workflow.condition} ${workflow.action}`,
    });
  }

  return entries;
}
