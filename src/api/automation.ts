import { apiRequest } from '@/api/client';
import type {
  AutomationSnapshotDto,
  WorkflowDto,
  WorkflowRequestDto,
} from '@/api/contracts';

export function fetchAutomationSnapshot(): Promise<AutomationSnapshotDto> {
  return apiRequest<AutomationSnapshotDto>('/automation');
}

export function createWorkflow(body: WorkflowRequestDto): Promise<WorkflowDto> {
  return apiRequest<WorkflowDto>('/automation/workflows', { method: 'POST', body });
}

export function updateWorkflow(id: string, body: WorkflowRequestDto): Promise<WorkflowDto> {
  return apiRequest<WorkflowDto>(`/automation/workflows/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteWorkflow(id: string): Promise<void> {
  return apiRequest<void>(`/automation/workflows/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function runWorkflow(id: string): Promise<WorkflowDto> {
  return apiRequest<WorkflowDto>(`/automation/workflows/${encodeURIComponent(id)}/run`, {
    method: 'POST',
    body: {},
  });
}
