import { apiRequest } from '@/api/client';
import type {
  CareerApplicationDto,
  CareerApplicationRequestDto,
  CareerGoalDto,
  CareerGoalRequestDto,
  CareerMilestoneDto,
  CareerMilestoneRequestDto,
  CareerProjectDto,
  CareerProjectRequestDto,
  CareerSkillDto,
  CareerSkillRequestDto,
  CareerSnapshotDto,
} from '@/api/contracts';

export function fetchCareerSnapshot(): Promise<CareerSnapshotDto> {
  return apiRequest<CareerSnapshotDto>('/career');
}

export function createCareerGoal(body: CareerGoalRequestDto): Promise<CareerGoalDto> {
  return apiRequest<CareerGoalDto>('/career/goals', { method: 'POST', body });
}

export function updateCareerGoal(
  id: string,
  body: CareerGoalRequestDto,
): Promise<CareerGoalDto> {
  return apiRequest<CareerGoalDto>(`/career/goals/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteCareerGoal(id: string): Promise<void> {
  return apiRequest<void>(`/career/goals/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createCareerSkill(body: CareerSkillRequestDto): Promise<CareerSkillDto> {
  return apiRequest<CareerSkillDto>('/career/skills', { method: 'POST', body });
}

export function updateCareerSkill(
  id: string,
  body: CareerSkillRequestDto,
): Promise<CareerSkillDto> {
  return apiRequest<CareerSkillDto>(`/career/skills/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteCareerSkill(id: string): Promise<void> {
  return apiRequest<void>(`/career/skills/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createCareerMilestone(
  body: CareerMilestoneRequestDto,
): Promise<CareerMilestoneDto> {
  return apiRequest<CareerMilestoneDto>('/career/milestones', { method: 'POST', body });
}

export function updateCareerMilestone(
  id: string,
  body: CareerMilestoneRequestDto,
): Promise<CareerMilestoneDto> {
  return apiRequest<CareerMilestoneDto>(`/career/milestones/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteCareerMilestone(id: string): Promise<void> {
  return apiRequest<void>(`/career/milestones/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createCareerProject(body: CareerProjectRequestDto): Promise<CareerProjectDto> {
  return apiRequest<CareerProjectDto>('/career/projects', { method: 'POST', body });
}

export function updateCareerProject(
  id: string,
  body: CareerProjectRequestDto,
): Promise<CareerProjectDto> {
  return apiRequest<CareerProjectDto>(`/career/projects/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteCareerProject(id: string): Promise<void> {
  return apiRequest<void>(`/career/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createCareerApplication(
  body: CareerApplicationRequestDto,
): Promise<CareerApplicationDto> {
  return apiRequest<CareerApplicationDto>('/career/applications', { method: 'POST', body });
}

export function updateCareerApplication(
  id: string,
  body: CareerApplicationRequestDto,
): Promise<CareerApplicationDto> {
  return apiRequest<CareerApplicationDto>(`/career/applications/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteCareerApplication(id: string): Promise<void> {
  return apiRequest<void>(`/career/applications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
