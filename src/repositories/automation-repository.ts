import {
  createWorkflow,
  deleteWorkflow,
  fetchAutomationSnapshot,
  runWorkflow,
  updateWorkflow,
} from '@/api/automation';
import type { AutomationLogDto, WorkflowDto } from '@/api/contracts';
import { getDefaultCooldownSeconds, type AutomationLogEntry, type AutomationRule } from '@/lib/automation';
import type { SyncCollection, SyncModule } from '@/repositories/sync-engine';
import { asString, parseDateMs, parseJsonArray } from '@/repositories/helpers';

interface StoredPermissionBundle {
  permissions?: string[];
  grantedPermissions?: string[];
  cooldownSeconds?: number;
}

function mapPermissions(dto: WorkflowDto): {
  permissions: string[];
  grantedPermissions: string[];
  cooldownSeconds: number;
} {
  const raw = parseJsonArray<string>(dto.permissionsJson);
  const parsedBundle = (() => {
    if (typeof dto.permissionsJson === 'string' && dto.permissionsJson.trim().startsWith('{')) {
      try {
        return JSON.parse(dto.permissionsJson) as StoredPermissionBundle;
      } catch {
        return null;
      }
    }
    return null;
  })();

  const permissionFromDto = parseJsonArray<string>(
    parsedBundle ? JSON.stringify(parsedBundle.permissions ?? []) : JSON.stringify(raw),
  );
  // Legacy rows store a plain string array of granted permissions.
  const permissions =
    permissionFromDto.length > 0
      ? permissionFromDto
      : raw.filter((entry) => typeof entry === 'string' && !entry.startsWith('cooldown:'));
  const storedGranted = parsedBundle?.grantedPermissions;
  const grantedPermissions = Array.isArray(storedGranted)
    ? storedGranted.filter((entry): entry is string => typeof entry === 'string')
    : permissions;
  const cooldownEmbedded = raw.find((entry) => typeof entry === 'string' && entry.startsWith('cooldown:'));
  const cooldownSeconds =
    typeof parsedBundle?.cooldownSeconds === 'number'
      ? parsedBundle.cooldownSeconds
      : cooldownEmbedded
        ? Number(cooldownEmbedded.split(':')[1]) || getDefaultCooldownSeconds()
        : getDefaultCooldownSeconds();
  return { permissions, grantedPermissions, cooldownSeconds };
}

function mapWorkflow(dto: WorkflowDto): AutomationRule {
  const { permissions, grantedPermissions, cooldownSeconds } = mapPermissions(dto);
  const lastRunAt = parseDateMs(dto.lastRun, null as unknown as number) ?? null;
  return {
    id: asString(dto.id),
    name: asString(dto.name),
    trigger: asString(dto.trigger),
    condition: asString(dto.condition),
    action: asString(dto.action),
    enabled: Boolean(dto.enabled),
    permissions,
    grantedPermissions,
    cooldownSeconds,
    lastRun: dto.lastRun ? 'Recently' : 'Never',
    lastRunAt,
  };
}

function workflowBody(item: AutomationRule) {
  const bundle: StoredPermissionBundle = {
    permissions: item.permissions,
    grantedPermissions: item.grantedPermissions,
    cooldownSeconds: item.cooldownSeconds,
  };
  return {
    name: item.name,
    trigger: item.trigger,
    condition: item.condition,
    action: item.action,
    enabled: item.enabled,
    permissionsJson: JSON.stringify(bundle),
  };
}

function mapLog(dto: AutomationLogDto, state?: any): AutomationLogEntry {
  const workflows: AutomationRule[] = state?.automationWorkflows ?? [];
  const workflow = workflows.find((item) => item.name === dto.workflowName);
  const result =
    dto.result === 'applied' || dto.result === 'skipped' || dto.result === 'undone'
      ? dto.result
      : 'recorded';
  return {
    id: asString(dto.id),
    workflowId: workflow?.id ?? `workflow:${asString(dto.workflowName)}`,
    workflowName: asString(dto.workflowName),
    result,
    detail: asString(dto.detail),
    createdAt: parseDateMs(dto.time, Date.now()) ?? Date.now(),
  };
}

const workflows: SyncCollection = {
  key: 'automation.workflows',
  stateKey: 'automationWorkflows',
  select: (snapshot) => snapshot.workflows ?? [],
  mapServer: (dto: WorkflowDto) => mapWorkflow(dto),
  create: (item: AutomationRule) => createWorkflow(workflowBody(item)),
  update: (id, item: AutomationRule) => updateWorkflow(id, workflowBody(item)),
  remove: (id) => deleteWorkflow(id),
};

const logs: SyncCollection = {
  key: 'automation.logs',
  stateKey: 'automationLogs',
  select: (snapshot) => snapshot.logs ?? [],
  mapServer: (dto: AutomationLogDto, _local?: unknown, state?: any) => mapLog(dto, state),
  // Logs are append-only records created by workflow runs on the server.
  fingerprint: (item: AutomationLogEntry) => `${item.id}:${item.result}:${item.detail}`,
};

export const automationSyncModule: SyncModule = {
  id: 'automation',
  fetchSnapshot: fetchAutomationSnapshot,
  collections: [workflows, logs],
  extraHydratePatch: () => ({
    automationUndoRecords: [],
  }),
};

export async function runBackendWorkflow(serverId: string): Promise<WorkflowDto> {
  return runWorkflow(serverId);
}
