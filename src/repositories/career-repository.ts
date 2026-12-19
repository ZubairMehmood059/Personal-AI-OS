import {
  createCareerApplication,
  createCareerGoal,
  createCareerMilestone,
  createCareerProject,
  createCareerSkill,
  deleteCareerApplication,
  deleteCareerGoal,
  deleteCareerMilestone,
  deleteCareerProject,
  deleteCareerSkill,
  fetchCareerSnapshot,
  updateCareerApplication,
  updateCareerGoal,
  updateCareerMilestone,
  updateCareerProject,
  updateCareerSkill,
} from '@/api/career';
import type {
  CareerApplicationDto,
  CareerGoalDto,
  CareerMilestoneDto,
  CareerProjectDto,
  CareerSkillDto,
} from '@/api/contracts';
import type {
  ApplicationItem,
  ApplicationStatus,
  CareerGoal,
  ProjectItem,
  RoadmapItem,
  SkillItem,
} from '@/data/mock-data';
import type { SyncCollection, SyncModule } from '@/repositories/sync-engine';
import { asNumber, asString, toLocalDateOrNull } from '@/repositories/helpers';

const APPLICATION_STATUSES: ApplicationStatus[] = ['SAVED', 'APPLIED', 'INTERVIEWING', 'OFFER'];

function mapProgress(value: unknown): number {
  const parsed = asNumber(value);
  if (parsed > 1) return Math.min(1, parsed / 100);
  return Math.min(1, Math.max(0, parsed));
}

function mapGoal(dto: CareerGoalDto): CareerGoal {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    focus: asString(dto.focus),
    horizon: asString(dto.horizon),
    progress: mapProgress(dto.progress),
  };
}

function mapSkill(dto: CareerSkillDto): SkillItem {
  return {
    id: asString(dto.id),
    name: asString(dto.name),
    proficiency: mapProgress(dto.proficiency),
  };
}

function mapMilestone(dto: CareerMilestoneDto): RoadmapItem {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    done: Boolean(dto.done),
  };
}

function mapProject(dto: CareerProjectDto): ProjectItem {
  return {
    id: asString(dto.id),
    name: asString(dto.name),
    summary: asString(dto.summary),
    stack: asString(dto.stack),
  };
}

function mapApplication(dto: CareerApplicationDto): ApplicationItem {
  const status = APPLICATION_STATUSES.includes(dto.status as ApplicationStatus)
    ? (dto.status as ApplicationStatus)
    : 'SAVED';
  return {
    id: asString(dto.id),
    role: asString(dto.role),
    company: asString(dto.company),
    status,
    updatedLabel: asString(dto.updatedLabel, 'Recently') || 'Recently',
    nextStep: dto.nextStep ?? undefined,
    activityDate: dto.activityDate ?? undefined,
  };
}

function applicationBody(item: ApplicationItem) {
  return {
    role: item.role,
    company: item.company,
    status: APPLICATION_STATUSES.includes(item.status) ? item.status : 'SAVED',
    updatedLabel: item.updatedLabel,
    nextStep: item.nextStep ?? null,
    activityDate: toLocalDateOrNull(item.activityDate),
  };
}

const goals: SyncCollection = {
  key: 'career.goals',
  stateKey: 'careerGoals',
  select: (snapshot) => snapshot.goals ?? [],
  mapServer: (dto: CareerGoalDto) => mapGoal(dto),
  create: (item: CareerGoal) =>
    createCareerGoal({
      title: item.title,
      focus: item.focus,
      horizon: item.horizon,
      progress: item.progress,
    }),
  update: (id, item: CareerGoal) =>
    updateCareerGoal(id, {
      title: item.title,
      focus: item.focus,
      horizon: item.horizon,
      progress: item.progress,
    }),
  remove: (id) => deleteCareerGoal(id),
};

const skills: SyncCollection = {
  key: 'career.skills',
  stateKey: 'careerSkills',
  select: (snapshot) => snapshot.skills ?? [],
  mapServer: (dto: CareerSkillDto) => mapSkill(dto),
  create: (item: SkillItem) => createCareerSkill({ name: item.name, proficiency: item.proficiency }),
  update: (id, item: SkillItem) =>
    updateCareerSkill(id, { name: item.name, proficiency: item.proficiency }),
  remove: (id) => deleteCareerSkill(id),
};

const milestones: SyncCollection = {
  key: 'career.milestones',
  stateKey: 'careerRoadmap',
  select: (snapshot) => snapshot.milestones ?? [],
  mapServer: (dto: CareerMilestoneDto) => mapMilestone(dto),
  create: (item: RoadmapItem) => createCareerMilestone({ title: item.title, done: item.done }),
  update: (id, item: RoadmapItem) =>
    updateCareerMilestone(id, { title: item.title, done: item.done }),
  remove: (id) => deleteCareerMilestone(id),
};

const projects: SyncCollection = {
  key: 'career.projects',
  stateKey: 'careerProjects',
  select: (snapshot) => snapshot.projects ?? [],
  mapServer: (dto: CareerProjectDto) => mapProject(dto),
  create: (item: ProjectItem) =>
    createCareerProject({ name: item.name, summary: item.summary, stack: item.stack }),
  update: (id, item: ProjectItem) =>
    updateCareerProject(id, { name: item.name, summary: item.summary, stack: item.stack }),
  remove: (id) => deleteCareerProject(id),
};

const applications: SyncCollection = {
  key: 'career.applications',
  stateKey: 'careerApplications',
  select: (snapshot) => snapshot.applications ?? [],
  mapServer: (dto: CareerApplicationDto) => mapApplication(dto),
  create: (item: ApplicationItem) => createCareerApplication(applicationBody(item)),
  update: (id, item: ApplicationItem) => updateCareerApplication(id, applicationBody(item)),
  remove: (id) => deleteCareerApplication(id),
};

export const careerSyncModule: SyncModule = {
  id: 'career',
  fetchSnapshot: fetchCareerSnapshot,
  collections: [goals, skills, milestones, projects, applications],
};
