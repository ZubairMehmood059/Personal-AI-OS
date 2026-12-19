import {
  AUTOMATION,
  type AutomationLog,
  type AutomationTemplate,
  type AutomationWorkflow,
} from '@/data/mock-data';

/**
 * M7 — Automation Engine helpers.
 *
 * Zero-trust rules carry required permissions (`permissions`) plus the
 * subset currently granted by the user (`grantedPermissions`). Execution is
 * only simulated against local preview state so every run can be inspected
 * and reversed inside the workspace store without touching production APIs.
 */

export type AutomationLogResult = 'applied' | 'skipped' | 'undone' | 'recorded';

export interface AutomationPermissionMeta {
  id: string;
  moduleLabel: string;
  actionLabel: string;
  label: string;
  description: string;
}

export const PERMISSION_CATALOG: AutomationPermissionMeta[] = [
  {
    id: 'study:read',
    moduleLabel: 'Study',
    actionLabel: 'Read Assignments',
    label: 'Study: Read Assignments',
    description: 'Read assignment deadlines and exam dates.',
  },
  {
    id: 'study:write',
    moduleLabel: 'Study',
    actionLabel: 'Write Study Blocks',
    label: 'Study: Write Study Blocks',
    description: 'Schedule study plan blocks.',
  },
  {
    id: 'productivity:read',
    moduleLabel: 'Productivity',
    actionLabel: 'Read Tasks',
    label: 'Productivity: Read Tasks',
    description: 'Read tasks, reminders and routines.',
  },
  {
    id: 'productivity:write',
    moduleLabel: 'Productivity',
    actionLabel: 'Write Reminders',
    label: 'Productivity: Write Reminders',
    description: 'Create reminders and tasks in Life & Productivity.',
  },
  {
    id: 'notifications:write',
    moduleLabel: 'Notifications',
    actionLabel: 'Write Alerts',
    label: 'Notifications: Write Alerts',
    description: 'Raise in-app alerts for the user.',
  },
  {
    id: 'finance:read',
    moduleLabel: 'Finance',
    actionLabel: 'Read Budgets',
    label: 'Finance: Read Budgets',
    description: 'Read account balances, budgets and transactions.',
  },
  {
    id: 'finance:write',
    moduleLabel: 'Finance',
    actionLabel: 'Write Transactions',
    label: 'Finance: Write Transactions',
    description: 'Move money and record transactions.',
  },
  {
    id: 'assistant:write',
    moduleLabel: 'Assistant',
    actionLabel: 'Write Summaries',
    label: 'Assistant: Write Summaries',
    description: 'Create assistant recap threads.',
  },
  {
    id: 'workspace:write',
    moduleLabel: 'Workspace',
    actionLabel: 'Write Documents',
    label: 'Workspace: Write Documents',
    description: 'File metadata-only documents in the workspace.',
  },
  {
    id: 'career:read',
    moduleLabel: 'Career',
    actionLabel: 'Read Applications',
    label: 'Career: Read Applications',
    description: 'Read job applications and follow-up state.',
  },
];

function titleCase(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
}

export function getPermissionMeta(permissionId: string): AutomationPermissionMeta {
  const known = PERMISSION_CATALOG.find((permission) => permission.id === permissionId);
  if (known) return known;
  const [modulePart, actionPart] = permissionId.split(':');
  const moduleLabel = titleCase(modulePart || 'Shared');
  const actionLabel = titleCase(actionPart || 'Access');
  return {
    id: permissionId,
    moduleLabel,
    actionLabel,
    label: `${moduleLabel}: ${actionLabel}`,
    description: `${actionLabel} permission for ${moduleLabel}.`,
  };
}

export function formatPermissionLabel(permissionId: string): string {
  return getPermissionMeta(permissionId).label;
}

export function getPermissionTone(permissionId: string): 'accent' | 'success' {
  return permissionId.startsWith('study:') || permissionId.startsWith('productivity:')
    ? 'success'
    : 'accent';
}

export interface AutomationRule extends AutomationWorkflow {
  grantedPermissions: string[];
  cooldownSeconds: number;
  lastRunAt: number | null;
}

export interface AutomationLogEntry {
  id: string;
  workflowId: string;
  workflowName: string;
  result: AutomationLogResult;
  detail: string;
  createdAt: number;
}

export type AutomationUndoAction =
  | { kind: 'remove-reminder'; id: string }
  | { kind: 'remove-task'; id: string }
  | { kind: 'remove-study-block'; id: string }
  | { kind: 'remove-assistant-thread'; id: string; previousActiveThreadId: string }
  | { kind: 'remove-workspace-document'; id: string }
  | {
      kind: 'reverse-finance-transfer';
      transactionId: string;
      fromAccountId: string;
      toAccountId: string;
      amount: number;
      goalId?: string;
    };

export interface AutomationUndoRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  summary: string;
  actions: AutomationUndoAction[];
  createdAt: number;
  undoneAt?: number;
}

export interface AutomationRunResult {
  ok: boolean;
  status: 'applied' | 'blocked' | 'skipped' | 'undone' | 'error' | 'recorded';
  message: string;
  recordId?: string;
}

export const AUTOMATION_LOG_LIMIT = 100;
export const AUTOMATION_UNDO_LIMIT = 20;
export const AUTOMATION_UNDO_WINDOW_MS = 10 * 60 * 1000;

export interface AutomationActionOption {
  value: string;
  permissions: string[];
  impact: (workflowName: string) => string[];
}

export const AUTOMATION_ACTIONS: AutomationActionOption[] = [
  {
    value: 'Create reminder 2h before deadline',
    permissions: ['productivity:write', 'notifications:write'],
    impact: (name) => [
      `Creates reminder “${name} reminder” in Life & Productivity`,
      'Adds an execution log, Activity History entry and Undo snapshot',
    ],
  },
  {
    value: 'Create budget alert reminder',
    permissions: ['finance:read', 'productivity:write', 'notifications:write'],
    impact: (name) => [
      `Creates reminder “${name} alert” in Life & Productivity`,
      'Reads budgets before raising the alert and records an Undo snapshot',
    ],
  },
  {
    value: 'Move 20% to Emergency Fund',
    permissions: ['finance:write'],
    impact: () => [
      'Moves 20% of logged income from Checking into Savings',
      'Records a Savings transaction and tops up the Emergency Fund goal',
      'Undo restores both balances, the goal and removes the transaction',
    ],
  },
  {
    value: 'Summarise the week in Assistant',
    permissions: ['study:read', 'assistant:write'],
    impact: () => [
      'Creates Assistant thread “Weekly Study Recap” with a recap message',
      'Undo removes the thread and restores the previous active thread',
    ],
  },
  {
    value: 'Upload receipt to Workspace',
    permissions: ['workspace:write', 'finance:read'],
    impact: () => [
      'Adds metadata-only document “Rent Receipt — Auto-filed” to Workspace',
      'Undo removes the metadata; file contents are never stored locally',
    ],
  },
  {
    value: 'Create high-priority task',
    permissions: ['productivity:write', 'career:read'],
    impact: (name) => [
      `Creates high-priority task “${name} follow-up” due Today 18:00`,
      'Undo removes the task from Life & Productivity',
    ],
  },
  {
    value: 'Schedule 60m study block',
    permissions: ['study:write', 'study:read'],
    impact: (name) => [
      `Schedules a queued 60m study block for “${name}”`,
      'Undo removes the study block from Study & Education',
    ],
  },
];

export function getActionOption(action: string): AutomationActionOption | undefined {
  return AUTOMATION_ACTIONS.find((option) => option.value === action);
}

export function getActionPermissions(action: string): string[] {
  return getActionOption(action)?.permissions ?? [];
}

export const AUTOMATION_TRIGGERS = [
  'Task or exam due within 24h',
  'Exam due within 48h',
  'Income transaction recorded',
  'Budget reaches 90%',
  'Sunday at 18:00',
  'Rent transaction recorded',
  'Application submitted 5 days ago',
] as const;

export const AUTOMATION_CONDITIONS = [
  'Priority is HIGH',
  'Status != Completed',
  'Amount >= $500',
  'Focus minutes > 120',
  'Category is Housing',
  'Budget >= 90% used',
  'No reply for 5 days',
] as const;

export interface BuilderBlueprint {
  name: string;
  trigger: string;
  condition: string;
  action: string;
  cooldownSeconds: number;
}

const TEMPLATE_BLUEPRINTS: Record<string, BuilderBlueprint> = {
  'tpl-1': {
    name: 'Exam Countdown',
    trigger: 'Exam due within 48h',
    condition: 'Status != Completed',
    action: 'Schedule 60m study block',
    cooldownSeconds: 300,
  },
  'tpl-2': {
    name: 'Budget Guard',
    trigger: 'Budget reaches 90%',
    condition: 'Budget >= 90% used',
    action: 'Create budget alert reminder',
    cooldownSeconds: 300,
  },
  'tpl-3': {
    name: 'Weekly Review',
    trigger: 'Sunday at 18:00',
    condition: 'Focus minutes > 120',
    action: 'Summarise the week in Assistant',
    cooldownSeconds: 600,
  },
  'tpl-4': {
    name: 'Application Follow-up',
    trigger: 'Application submitted 5 days ago',
    condition: 'No reply for 5 days',
    action: 'Create high-priority task',
    cooldownSeconds: 300,
  },
};

export function getTemplateBlueprint(template: AutomationTemplate): BuilderBlueprint {
  return (
    TEMPLATE_BLUEPRINTS[template.id] ?? {
      name: template.name,
      trigger: AUTOMATION_TRIGGERS[0],
      condition: AUTOMATION_CONDITIONS[0],
      action: AUTOMATION_ACTIONS[0]!.value,
      cooldownSeconds: 300,
    }
  );
}

const WORKFLOW_COOLDOWNS: Record<string, number> = {
  'wf-deadline': 60,
  'wf-allowance': 300,
  'wf-recap': 600,
  'wf-receipt': 300,
};
const DEFAULT_COOLDOWN_SECONDS = 120;

/**
 * Seed `wf-receipt` starts without the `workspace:write` scope so its seeded
 * skipped log entry is reproducible and the Zero-Trust guard can be tested
 * immediately after enabling the rule.
 */
const SEED_REVOKED: Record<string, string[]> = {
  'wf-receipt': ['workspace:write'],
};

const SEED_LAST_RUN_OFFSETS: Record<string, number> = {
  'wf-deadline': 3 * 60 * 60 * 1000,
  'wf-allowance': 24 * 60 * 60 * 1000,
  'wf-recap': 2 * 24 * 60 * 60 * 1000,
  'wf-receipt': 5 * 24 * 60 * 60 * 1000,
};

export function createSeedAutomationWorkflows(now: number = Date.now()): AutomationRule[] {
  return AUTOMATION.workflows.map((workflow) => {
    const revoked = SEED_REVOKED[workflow.id] ?? [];
    const offset = SEED_LAST_RUN_OFFSETS[workflow.id];
    return {
      ...workflow,
      permissions: [...workflow.permissions],
      grantedPermissions: workflow.permissions.filter(
        (permission) => !revoked.includes(permission),
      ),
      cooldownSeconds: WORKFLOW_COOLDOWNS[workflow.id] ?? DEFAULT_COOLDOWN_SECONDS,
      lastRunAt: offset != null ? now - offset : null,
    };
  });
}

const SEED_LOG_OFFSETS = [
  3 * 60 * 60 * 1000,
  24 * 60 * 60 * 1000,
  2 * 24 * 60 * 60 * 1000,
];

export function createSeedAutomationLogs(
  workflows: AutomationRule[],
  now: number = Date.now(),
): AutomationLogEntry[] {
  return AUTOMATION.logs.map((log: AutomationLog, index: number) => {
    const workflow = workflows.find((item) => item.name === log.workflowName);
    return {
      id: log.id,
      workflowId: workflow?.id ?? `seed-${index}`,
      workflowName: log.workflowName,
      result: log.result,
      detail: log.detail,
      createdAt: now - (SEED_LOG_OFFSETS[index] ?? (index + 1) * 24 * 60 * 60 * 1000),
    };
  });
}

export function getMissingPermissions(
  workflow: Pick<AutomationRule, 'permissions' | 'grantedPermissions'>,
): string[] {
  return workflow.permissions.filter(
    (permission) => !workflow.grantedPermissions.includes(permission),
  );
}

export function formatCooldownDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe === 0) return 'No cooldown';
  if (safe < 60) return `${safe}s`;
  if (safe % 60 === 0) return `${safe / 60}m`;
  return `${Math.floor(safe / 60)}m ${safe % 60}s`;
}

export function getWorkflowImpactSummary(
  workflow: Pick<AutomationWorkflow, 'name' | 'action'>,
): string[] {
  const option = getActionOption(workflow.action);
  if (option) return option.impact(workflow.name);
  return [
    'Runs the local preview action against workspace state',
    'Records an execution log, Activity History entry and Undo snapshot',
  ];
}

export function getPendingUndoRecord(
  records: AutomationUndoRecord[],
  now: number = Date.now(),
): AutomationUndoRecord | null {
  return (
    records.find(
      (record) => !record.undoneAt && now - record.createdAt <= AUTOMATION_UNDO_WINDOW_MS,
    ) ?? null
  );
}

export function getDefaultCooldownSeconds(): number {
  return DEFAULT_COOLDOWN_SECONDS;
}
