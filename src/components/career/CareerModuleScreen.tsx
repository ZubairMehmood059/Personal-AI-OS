import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Briefcase from 'lucide-react-native/dist/esm/icons/briefcase.mjs';
import CheckCircle2 from 'lucide-react-native/dist/esm/icons/check-circle-2.mjs';
import Circle from 'lucide-react-native/dist/esm/icons/circle.mjs';
import Pencil from 'lucide-react-native/dist/esm/icons/pencil.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import TrendingUp from 'lucide-react-native/dist/esm/icons/trending-up.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  GlassChip,
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  GlassProgressBar,
  GlassSegmentedControl,
  GlassTextField,
  LiquidGlassCard,
  SkeletonGlassBlock,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { getSessionMode } from '@/services/session';
import { refreshBackendWorkspace } from '@/repositories/sync-engine';
import { useSyncStore } from '@/state/sync-store';
import {
  CAREER,
  type ApplicationItem,
  type ApplicationStatus,
  type CareerGoal,
  type ProjectItem,
  type RoadmapItem,
  type SkillItem,
} from '@/data/mock-data';
import {
  getCareerRoadmapProgress,
  getCareerSummary,
  useWorkspaceStore,
} from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'overview' | 'skills' | 'projects' | 'jobs';
type BadgeTone = 'default' | 'accent' | 'success' | 'warning';

const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'skills', label: 'Skills' },
  { value: 'projects', label: 'Projects' },
  { value: 'jobs', label: 'Jobs' },
];

const STATUS_ORDER: ApplicationStatus[] = ['SAVED', 'APPLIED', 'INTERVIEWING', 'OFFER'];
const STATUS_LABEL: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  INTERVIEWING: 'Interviewing',
  OFFER: 'Offer',
};
const STATUS_STAT_LABEL: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  INTERVIEWING: 'Interview',
  OFFER: 'Offer',
};
const STATUS_TONE: Record<ApplicationStatus, BadgeTone> = {
  SAVED: 'default',
  APPLIED: 'accent',
  INTERVIEWING: 'warning',
  OFFER: 'success',
};
const UPCOMING_ORDER: ApplicationStatus[] = ['INTERVIEWING', 'APPLIED', 'OFFER'];

function percentLabel(value: number): string {
  return `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
}

function parsePercent(value: string): number | null {
  const trimmed = value.replace('%', '').trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
  return Math.round(parsed * 100) / 10000;
}

function skillTier(value: number): string {
  if (value >= 0.8) return 'Advanced';
  if (value >= 0.65) return 'Proficient';
  return 'Developing';
}

export function CareerModuleScreen() {
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{ quick?: string; focus?: string }>();
  const quick = Array.isArray(params.quick) ? params.quick[0] : params.quick;
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;

  const goals = useWorkspaceStore((s) => s.careerGoals);
  const skills = useWorkspaceStore((s) => s.careerSkills);
  const roadmap = useWorkspaceStore((s) => s.careerRoadmap);
  const projects = useWorkspaceStore((s) => s.careerProjects);
  const applications = useWorkspaceStore((s) => s.careerApplications);

  const addCareerGoal = useWorkspaceStore((s) => s.addCareerGoal);
  const updateCareerGoal = useWorkspaceStore((s) => s.updateCareerGoal);
  const deleteCareerGoal = useWorkspaceStore((s) => s.deleteCareerGoal);
  const addCareerSkill = useWorkspaceStore((s) => s.addCareerSkill);
  const updateCareerSkill = useWorkspaceStore((s) => s.updateCareerSkill);
  const deleteCareerSkill = useWorkspaceStore((s) => s.deleteCareerSkill);
  const addCareerMilestone = useWorkspaceStore((s) => s.addCareerMilestone);
  const updateCareerMilestone = useWorkspaceStore((s) => s.updateCareerMilestone);
  const toggleCareerMilestone = useWorkspaceStore((s) => s.toggleCareerMilestone);
  const deleteCareerMilestone = useWorkspaceStore((s) => s.deleteCareerMilestone);
  const addCareerProject = useWorkspaceStore((s) => s.addCareerProject);
  const updateCareerProject = useWorkspaceStore((s) => s.updateCareerProject);
  const deleteCareerProject = useWorkspaceStore((s) => s.deleteCareerProject);
  const addCareerApplication = useWorkspaceStore((s) => s.addCareerApplication);
  const updateCareerApplication = useWorkspaceStore((s) => s.updateCareerApplication);
  const updateCareerApplicationStatus = useWorkspaceStore(
    (s) => s.updateCareerApplicationStatus,
  );
  const deleteCareerApplication = useWorkspaceStore((s) => s.deleteCareerApplication);

  const backendMode = getSessionMode() === 'backend';
  const syncStatus = useSyncStore((s) => s.status);
  const syncError = useSyncStore((s) => s.error);
  const syncHydrated = useSyncStore((s) => s.hydrated);
  const careerLoading = backendMode && !syncHydrated && syncStatus === 'loading';
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationMessage, setMutationMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const runMutation = (label: string, work: () => void) => {
    if (mutationBusy) return;
    setMutationBusy(true); setMutationMessage(null);
    try { work(); setMutationMessage({ tone: 'success', text: label }); }
    catch (error) { setMutationMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The change could not be completed.' }); }
    finally { setMutationBusy(false); }
  };

  const initialTab: Tab =
    focus === 'skills' || focus === 'projects' || focus === 'jobs' ? focus : 'overview';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>('all');

  // Goal sheet
  const [goalSheet, setGoalSheet] = useState(false);
  const [editingGoal, setEditingGoal] = useState<CareerGoal | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalFocus, setGoalFocus] = useState('');
  const [goalHorizon, setGoalHorizon] = useState('');
  const [goalProgressText, setGoalProgressText] = useState('');
  const [goalError, setGoalError] = useState<string | null>(null);

  // Skill sheet
  const [skillSheet, setSkillSheet] = useState(false);
  const [editingSkill, setEditingSkill] = useState<SkillItem | null>(null);
  const [skillName, setSkillName] = useState('');
  const [skillProficiency, setSkillProficiency] = useState('');
  const [skillError, setSkillError] = useState<string | null>(null);

  // Milestone sheet
  const [milestoneSheet, setMilestoneSheet] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<RoadmapItem | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneError, setMilestoneError] = useState<string | null>(null);

  // Project sheet
  const [projectSheet, setProjectSheet] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [projectName, setProjectName] = useState('');
  const [projectSummary, setProjectSummary] = useState('');
  const [projectStack, setProjectStack] = useState('');
  const [projectError, setProjectError] = useState<string | null>(null);

  // Application sheet
  const [appSheet, setAppSheet] = useState(false);
  const [editingApp, setEditingApp] = useState<ApplicationItem | null>(null);
  const [appRole, setAppRole] = useState('');
  const [appCompany, setAppCompany] = useState('');
  const [appStatus, setAppStatus] = useState<ApplicationStatus>('SAVED');
  const [appNextStep, setAppNextStep] = useState('');
  const [appActivityDate, setAppActivityDate] = useState('');
  const [appError, setAppError] = useState<string | null>(null);

  // Status update sheet
  const [statusTarget, setStatusTarget] = useState<ApplicationItem | null>(null);
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus>('SAVED');

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalTitle('');
    setGoalFocus('');
    setGoalHorizon('');
    setGoalProgressText('0');
    setGoalError(null);
    setGoalSheet(true);
  };
  const openEditGoal = (goal: CareerGoal) => {
    setEditingGoal(goal);
    setGoalTitle(goal.title);
    setGoalFocus(goal.focus);
    setGoalHorizon(goal.horizon);
    setGoalProgressText(String(Math.round(goal.progress * 100)));
    setGoalError(null);
    setGoalSheet(true);
  };
  const openNewSkill = () => {
    setEditingSkill(null);
    setSkillName('');
    setSkillProficiency('50');
    setSkillError(null);
    setSkillSheet(true);
  };
  const openEditSkill = (skill: SkillItem) => {
    setEditingSkill(skill);
    setSkillName(skill.name);
    setSkillProficiency(String(Math.round(skill.proficiency * 100)));
    setSkillError(null);
    setSkillSheet(true);
  };
  const openNewMilestone = () => {
    setEditingMilestone(null);
    setMilestoneTitle('');
    setMilestoneError(null);
    setMilestoneSheet(true);
  };
  const openEditMilestone = (milestone: RoadmapItem) => {
    setEditingMilestone(milestone);
    setMilestoneTitle(milestone.title);
    setMilestoneError(null);
    setMilestoneSheet(true);
  };
  const openNewProject = () => {
    setEditingProject(null);
    setProjectName('');
    setProjectSummary('');
    setProjectStack('');
    setProjectError(null);
    setProjectSheet(true);
  };
  const openEditProject = (project: ProjectItem) => {
    setEditingProject(project);
    setProjectName(project.name);
    setProjectSummary(project.summary);
    setProjectStack(project.stack);
    setProjectError(null);
    setProjectSheet(true);
  };
  const openNewApplication = () => {
    setEditingApp(null);
    setAppRole('');
    setAppCompany('');
    setAppStatus('SAVED');
    setAppNextStep('');
    setAppActivityDate('');
    setAppError(null);
    setAppSheet(true);
  };
  const openEditApplication = (application: ApplicationItem) => {
    setEditingApp(application);
    setAppRole(application.role);
    setAppCompany(application.company);
    setAppStatus(application.status);
    setAppNextStep(application.nextStep ?? '');
    setAppActivityDate(application.activityDate ?? '');
    setAppError(null);
    setAppSheet(true);
  };
  const openStatusSheet = (application: ApplicationItem) => {
    setStatusTarget(application);
    setStatusDraft(application.status);
  };

  useEffect(() => {
    if (focus === 'skills' || focus === 'projects' || focus === 'jobs') {
      setTab(focus);
    }
  }, [focus]);

  useEffect(() => {
    if (quick === 'new-goal') {
      setTab('overview');
      openNewGoal();
    } else if (quick === 'new-skill') {
      setTab('skills');
      openNewSkill();
    } else if (quick === 'new-project') {
      setTab('projects');
      openNewProject();
    } else if (quick === 'new-application') {
      setTab('jobs');
      openNewApplication();
    }
  }, [quick]);

  const summary = useMemo(
    () => getCareerSummary({ careerGoals: goals, careerApplications: applications }),
    [applications, goals],
  );
  const statusCounts = useMemo(() => {
    const counts: Record<ApplicationStatus, number> = {
      SAVED: 0,
      APPLIED: 0,
      INTERVIEWING: 0,
      OFFER: 0,
    };
    for (const application of applications) {
      counts[application.status] += 1;
    }
    return counts;
  }, [applications]);
  const roadmapProgress = useMemo(() => getCareerRoadmapProgress(roadmap), [roadmap]);
  const roadmapDone = roadmap.filter((milestone) => milestone.done).length;
  const averageProficiency = useMemo(() => {
    if (!skills.length) return 0;
    return skills.reduce((sum, skill) => sum + skill.proficiency, 0) / skills.length;
  }, [skills]);
  const upcomingActivities = useMemo(
    () =>
      UPCOMING_ORDER.flatMap((status) =>
        applications.filter((application) => application.status === status),
      ),
    [applications],
  );
  const filteredApplications = useMemo(
    () =>
      statusFilter === 'all'
        ? applications
        : applications.filter((application) => application.status === statusFilter),
    [applications, statusFilter],
  );

  const saveGoal = () => {
    if (!goalTitle.trim()) {
      setGoalError('Goal title is required.');
      return;
    }
    const parsed = parsePercent(goalProgressText);
    if (parsed === null) {
      setGoalError('Progress must be a number between 0 and 100.');
      return;
    }
    const payload = {
      title: goalTitle,
      focus: goalFocus || 'Professional growth',
      horizon: goalHorizon || 'This year',
      progress: parsed,
    };
    runMutation(editingGoal ? 'Goal updated and queued for sync.' : 'Goal saved and queued for sync.', () => {
      if (editingGoal) updateCareerGoal(editingGoal.id, payload);
      else addCareerGoal(payload);
    });
    setGoalSheet(false);
  };

  const saveSkill = () => {
    if (!skillName.trim()) {
      setSkillError('Skill name is required.');
      return;
    }
    const parsed = parsePercent(skillProficiency);
    if (parsed === null) {
      setSkillError('Proficiency must be a number between 0 and 100.');
      return;
    }
    const payload = { name: skillName, proficiency: parsed };
    runMutation(editingSkill ? 'Skill updated and queued for sync.' : 'Skill saved and queued for sync.', () => {
      if (editingSkill) updateCareerSkill(editingSkill.id, payload);
      else addCareerSkill(payload);
    });
    setSkillSheet(false);
  };

  const saveMilestone = () => {
    if (!milestoneTitle.trim()) {
      setMilestoneError('Milestone title is required.');
      return;
    }
    runMutation(editingMilestone ? 'Milestone updated and queued for sync.' : 'Milestone saved and queued for sync.', () => {
      if (editingMilestone) {
        updateCareerMilestone(editingMilestone.id, { title: milestoneTitle });
      } else {
        addCareerMilestone({ title: milestoneTitle, done: false });
      }
    });
    setMilestoneSheet(false);
  };

  const saveProject = () => {
    if (!projectName.trim()) {
      setProjectError('Project name is required.');
      return;
    }
    const payload = {
      name: projectName,
      summary: projectSummary || 'Portfolio case study in progress.',
      stack: projectStack || 'Stack not specified',
    };
    runMutation(editingProject ? 'Project updated and queued for sync.' : 'Project saved and queued for sync.', () => {
      if (editingProject) updateCareerProject(editingProject.id, payload);
      else addCareerProject(payload);
    });
    setProjectSheet(false);
  };

  const saveApplication = () => {
    if (!appRole.trim() || !appCompany.trim()) {
      setAppError('Role and company are required.');
      return;
    }
    if (!STATUS_ORDER.includes(appStatus)) {
      setAppError('Choose a valid application status.');
      return;
    }
    const payload = {
      role: appRole,
      company: appCompany,
      status: appStatus,
      nextStep: appNextStep,
      activityDate: appActivityDate,
    };
    runMutation(editingApp ? 'Application updated and queued for sync.' : 'Application saved and queued for sync.', () => {
      if (editingApp) {
        updateCareerApplication(editingApp.id, {
          ...payload,
          updatedLabel: editingApp.status !== appStatus ? 'Just now' : editingApp.updatedLabel,
        });
      } else {
        addCareerApplication({ ...payload, updatedLabel: 'Just now' });
      }
    });
    setAppSheet(false);
  };

  const saveStatus = () => {
    if (!statusTarget) return;
    if (!STATUS_ORDER.includes(statusDraft)) return;
    runMutation('Application status updated and queued for sync.', () => {
      updateCareerApplicationStatus(statusTarget.id, statusDraft);
    });
    setStatusTarget(null);
  };

  const askAi = (prompt: string) =>
    router.navigate({ pathname: '/assistant', params: { prompt } });

  const shortcutBits = [
    quick
      ? `Quick action Â· ${
          quick === 'new-goal'
            ? 'New goal'
            : quick === 'new-skill'
              ? 'New skill'
              : quick === 'new-project'
                ? 'New project'
                : quick === 'new-application'
                  ? 'New application'
                  : quick
        }`
      : null,
    focus ? `Focus Â· ${focus}` : null,
  ].filter((item): item is string => Boolean(item));

  const renderPipelineStats = () => (
    <View style={styles.pipelineStatsRow}>
      {STATUS_ORDER.map((status) => (
        <View
          key={status}
          style={[
            styles.pipelineStat,
            {
              borderColor: colors.borderSubtle,
              backgroundColor: withAlpha(colors.primary, isDark ? 0.08 : 0.04),
            },
          ]}
        >
          <Text style={[styles.pipelineCount, { color: colors.onSurface }]}>
            {statusCounts[status]}
          </Text>
          <Text
            style={[type.labelSmall, { color: colors.mutedText, textAlign: 'center' }]}
            numberOfLines={2}
          >
            {STATUS_STAT_LABEL[status]}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.header}>
        <GlassIconButton
          accessibilityLabel="Go back"
          onPress={() => safeBack('/(tabs)/modules')}
          icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
        />
        <View style={styles.headerCopy}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>
            M5 Â· CAREER & GROWTH
          </Text>
          <Text
            style={[type.headlineLarge, { color: colors.onSurface }]}
            numberOfLines={2}
          >
            Career &amp; Growth
          </Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
            Module 5 Â· Goals, Skills, Portfolio &amp; Jobs
          </Text>
        </View>
        <GlassIconButton
          accessibilityLabel="Ask AI about career"
          onPress={() => askAi('Review my internship applications and next steps')}
          icon={<Sparkles size={18} color={colors.primary} strokeWidth={2} />}
        />
      </View>

      {shortcutBits.length > 0 ? (
        <LiquidGlassCard
          padding={spacing.md}
          radius={radii.medium}
          style={{
            borderColor: withAlpha(colors.primary, 0.3),
            backgroundColor: withAlpha(colors.primary, isDark ? 0.12 : 0.05),
          }}
        >
          <Text style={[styles.eyebrow, { color: colors.primary }]}>SHORTCUT RECEIVED</Text>
          <Text style={[type.bodySmall, { color: colors.onSurface, marginTop: 4 }]}>
            {shortcutBits.join('  Â·  ')}
          </Text>
        </LiquidGlassCard>
      ) : null}

      <GlassSegmentedControl options={TABS} value={tab} onChange={setTab} />
      {backendMode ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>{careerLoading ? 'Loading Career?' : syncStatus === 'syncing' ? 'Syncing Career?' : syncStatus === 'error' ? 'Career sync issue' : 'Backend synced'}</Text>
              <Text style={[type.bodySmall, { color: syncStatus === 'error' ? colors.error : colors.mutedText }]} numberOfLines={3}>{syncError ?? (syncHydrated ? 'Career data is loaded from the backend.' : 'Fetching your career data from the server.')}</Text>
            </View>
            {syncStatus === 'error' ? <GlassOutlinedButton label="Retry" onPress={() => { void refreshBackendWorkspace(); }} /> : null}
          </View>
          {careerLoading ? (<View style={{ gap: 8, marginTop: spacing.sm }}><SkeletonGlassBlock height={14} width="92%" /><SkeletonGlassBlock height={14} width="72%" /></View>) : null}
        </LiquidGlassCard>
      ) : null}
      {mutationMessage ? (<LiquidGlassCard padding={spacing.sm} radius={radii.medium}><Text style={[type.bodySmall, { color: mutationMessage.tone === 'error' ? colors.error : colors.success }]}>{mutationMessage.text}</Text></LiquidGlassCard>) : null}

      {tab === 'overview' ? (
        <View style={styles.section}>
          <LiquidGlassCard
            padding={spacing.lg}
            style={{
              borderColor: withAlpha(colors.primary, 0.25),
              backgroundColor: withAlpha(colors.primary, isDark ? 0.12 : 0.05),
            }}
          >
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              CAREER TRAJECTORY
            </Text>
            <Text style={[type.headlineMedium, { color: colors.onSurface, marginTop: 6 }]}>
              {CAREER.trajectoryTitle}
            </Text>
            <Text style={[type.bodyMedium, { color: colors.mutedText, marginTop: 4 }]}>
              {`${summary.interviewing} active interview${summary.interviewing === 1 ? '' : 's'} Â· ${summary.offers} offer${summary.offers === 1 ? '' : 's'} received`}
            </Text>
            <View style={styles.trajectoryRow}>
              <GlassPillBadge
                label={`${summary.trackedApplications} APPLICATIONS`}
                tone="accent"
                icon={<Briefcase size={12} color={colors.primary} strokeWidth={2} />}
              />
              <GlassPillBadge
                label={`${percentLabel(summary.goalProgress)} PRIMARY GOAL`}
                tone="success"
                icon={<TrendingUp size={12} color={colors.success} strokeWidth={2} />}
              />
            </View>
          </LiquidGlassCard>

          <View style={styles.sectionHeadRow}>
            <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>
              Career Goals
            </Text>
            <GlassChip
              label="Add goal"
              icon={<Plus size={14} color={colors.mutedText} strokeWidth={2} />}
              onPress={openNewGoal}
            />
          </View>
          {goals.length === 0 ? (
            <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                No career goals yet. Add a goal to track progress against your trajectory.
              </Text>
            </LiquidGlassCard>
          ) : (
            <View style={styles.listGap}>
              {goals.map((goal) => (
                <LiquidGlassCard key={goal.id} padding={spacing.md} radius={radii.medium}>
                  <View style={styles.goalTopRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[type.titleMedium, { color: colors.onSurface }]}
                        numberOfLines={2}
                      >
                        {goal.title}
                      </Text>
                      <Text
                        style={[type.bodySmall, { color: colors.mutedText }]}
                        numberOfLines={2}
                      >
                        {[goal.focus, goal.horizon].filter(Boolean).join(' Â· ')}
                      </Text>
                    </View>
                    <Text style={[styles.percent, { color: colors.primary }]}>
                      {percentLabel(goal.progress)}
                    </Text>
                  </View>
                  <View style={{ marginTop: spacing.sm }}>
                    <GlassProgressBar
                      value={goal.progress}
                      height={7}
                      accessibilityLabel={`${goal.title} progress`}
                    />
                  </View>
                  <View style={styles.cardActionRow}>
                    <GlassIconButton
                      accessibilityLabel={`Edit goal ${goal.title}`}
                      size={32}
                      onPress={() => openEditGoal(goal)}
                      icon={<Pencil size={14} color={colors.mutedText} strokeWidth={2} />}
                    />
                    <GlassIconButton
                      accessibilityLabel={`Delete goal ${goal.title}`}
                      size={32}
                      onPress={() => deleteCareerGoal(goal.id)}
                      icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />}
                    />
                  </View>
                </LiquidGlassCard>
              ))}
            </View>
          )}

          <View style={styles.sectionHeadRow}>
            <View style={{ flex: 1 }}>
              <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                Roadmap Milestones
              </Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                {roadmapDone} of {roadmap.length} complete Â· {Math.round(roadmapProgress * 100)}%
              </Text>
            </View>
            <GlassChip
              label="Add milestone"
              icon={<Plus size={14} color={colors.mutedText} strokeWidth={2} />}
              onPress={openNewMilestone}
            />
          </View>
          <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
            <View style={{ marginBottom: roadmap.length ? spacing.sm : 0 }}>
              <GlassProgressBar
                value={roadmapProgress}
                color={colors.chartCerulean}
                height={6}
                accessibilityLabel="Roadmap milestone progress"
              />
            </View>
            {roadmap.length === 0 ? (
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                No milestones yet. Break your goal into concrete steps.
              </Text>
            ) : (
              roadmap.map((milestone, index) => (
                <React.Fragment key={milestone.id}>
                  {index > 0 ? (
                    <View
                      style={[styles.rowDivider, { backgroundColor: colors.borderSubtle }]}
                    />
                  ) : null}
                  <View style={styles.milestoneRow}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: milestone.done }}
                      accessibilityLabel={`Toggle milestone ${milestone.title}`}
                      onPress={() => toggleCareerMilestone(milestone.id)}
                      style={styles.milestoneToggle}
                    >
                      {milestone.done ? (
                        <CheckCircle2 size={20} color={colors.success} strokeWidth={2.1} />
                      ) : (
                        <Circle size={20} color={colors.mutedText} strokeWidth={2} />
                      )}
                      <Text
                        style={[
                          type.bodyMedium,
                          {
                            color: colors.onSurface,
                            flex: 1,
                            textDecorationLine: milestone.done ? 'line-through' : 'none',
                            opacity: milestone.done ? 0.65 : 1,
                          },
                        ]}
                      >
                        {milestone.title}
                      </Text>
                    </Pressable>
                    <GlassIconButton
                      accessibilityLabel={`Edit milestone ${milestone.title}`}
                      size={30}
                      onPress={() => openEditMilestone(milestone)}
                      icon={<Pencil size={13} color={colors.mutedText} strokeWidth={2} />}
                    />
                    <GlassIconButton
                      accessibilityLabel={`Delete milestone ${milestone.title}`}
                      size={30}
                      onPress={() => deleteCareerMilestone(milestone.id)}
                      icon={<Trash2 size={13} color={colors.error} strokeWidth={2} />}
                    />
                  </View>
                </React.Fragment>
              ))
            )}
          </LiquidGlassCard>

          <View style={styles.sectionHeadRow}>
            <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>
              Upcoming Career Activities
            </Text>
          </View>
          {upcomingActivities.length === 0 ? (
            <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                No upcoming career activities. Update an application status to see it here.
              </Text>
            </LiquidGlassCard>
          ) : (
            <View style={styles.listGap}>
              {upcomingActivities.map((application) => (
                <LiquidGlassCard
                  key={application.id}
                  padding={spacing.md}
                  radius={radii.medium}
                >
                  <View style={styles.activityTopRow}>
                    <Text
                      style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}
                      numberOfLines={2}
                    >
                      {application.company}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Update status for ${application.company}`}
                      onPress={() => openStatusSheet(application)}
                      style={styles.statusButton}
                    >
                      <GlassPillBadge
                        label={application.status}
                        tone={STATUS_TONE[application.status]}
                      />
                    </Pressable>
                  </View>
                  <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: 4 }]}>
                    {[application.role, application.nextStep, application.activityDate]
                      .filter(Boolean)
                      .join(' Â· ')}
                  </Text>
                </LiquidGlassCard>
              ))}
            </View>
          )}

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>
                Application pipeline
              </Text>
              <GlassChip label="View all" onPress={() => setTab('jobs')} />
            </View>
            {renderPipelineStats()}
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <Text style={[type.titleMedium, { color: colors.onSurface, marginBottom: spacing.sm }]}>
              Quick actions
            </Text>
            <View style={styles.chipWrap}>
              <GlassChip
                label="Ask AI"
                onPress={() => askAi('Review my internship applications and next steps')}
              />
              <GlassChip
                label="Plan next step"
                onPress={() => askAi('What should I do next for my career goals?')}
              />
              <GlassChip label="Add application" onPress={openNewApplication} />
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'skills' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>
                  Skill proficiency
                </Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {skills.length} skills tracked Â· Average {Math.round(averageProficiency * 100)}%
                </Text>
              </View>
              <GlassChip
                label="Add skill"
                icon={<Plus size={14} color={colors.mutedText} strokeWidth={2} />}
                onPress={openNewSkill}
              />
            </View>
            <View style={{ marginTop: spacing.sm }}>
              <GlassProgressBar
                value={averageProficiency}
                height={7}
                accessibilityLabel="Average skill proficiency"
              />
            </View>
          </LiquidGlassCard>

          {skills.length === 0 ? (
            <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                No skills yet. Add a skill and set proficiency between 0 and 100%.
              </Text>
            </LiquidGlassCard>
          ) : (
            <View style={styles.listGap}>
              {skills.map((skill) => (
                <LiquidGlassCard key={skill.id} padding={spacing.md} radius={radii.medium}>
                  <View style={styles.goalTopRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[type.titleMedium, { color: colors.onSurface }]}
                        numberOfLines={2}
                      >
                        {skill.name}
                      </Text>
                      <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                        {skillTier(skill.proficiency)}
                      </Text>
                    </View>
                    <Text style={[styles.percent, { color: colors.primary }]}>
                      {percentLabel(skill.proficiency)}
                    </Text>
                  </View>
                  <View style={{ marginTop: spacing.sm }}>
                    <GlassProgressBar
                      value={skill.proficiency}
                      color={colors.chartCerulean}
                      height={7}
                      accessibilityLabel={`${skill.name} proficiency`}
                    />
                  </View>
                  <View style={styles.cardActionRow}>
                    <GlassIconButton
                      accessibilityLabel={`Edit skill ${skill.name}`}
                      size={32}
                      onPress={() => openEditSkill(skill)}
                      icon={<Pencil size={14} color={colors.mutedText} strokeWidth={2} />}
                    />
                    <GlassIconButton
                      accessibilityLabel={`Delete skill ${skill.name}`}
                      size={32}
                      onPress={() => deleteCareerSkill(skill.id)}
                      icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />}
                    />
                  </View>
                </LiquidGlassCard>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {tab === 'projects' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>
                  Portfolio Projects
                </Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {projects.length} case stud{projects.length === 1 ? 'y' : 'ies'} ready to share
                </Text>
              </View>
              <GlassChip
                label="Add project"
                icon={<Plus size={14} color={colors.mutedText} strokeWidth={2} />}
                onPress={openNewProject}
              />
            </View>
          </LiquidGlassCard>

          {projects.length === 0 ? (
            <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                No portfolio projects yet. Add a case study to showcase your work.
              </Text>
            </LiquidGlassCard>
          ) : (
            <View style={styles.listGap}>
              {projects.map((project) => (
                <LiquidGlassCard key={project.id} padding={spacing.md} radius={radii.medium}>
                  <View style={styles.projectTopRow}>
                    <View
                      style={[
                        styles.projectIcon,
                        {
                          backgroundColor: withAlpha(colors.primary, isDark ? 0.2 : 0.1),
                        },
                      ]}
                    >
                      <Briefcase size={16} color={colors.primary} strokeWidth={2} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[type.titleMedium, { color: colors.onSurface }]}
                        numberOfLines={2}
                      >
                        {project.name}
                      </Text>
                      <Text style={[type.bodySmall, { color: colors.primary }]} numberOfLines={2}>
                        {project.stack}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[type.bodySmall, { color: colors.mutedText, marginTop: spacing.sm }]}
                  >
                    {project.summary}
                  </Text>
                  <View style={styles.cardActionRow}>
                    <GlassChip
                      label="Draft update"
                      compact
                      onPress={() =>
                        askAi(`Draft a project update for my portfolio project ${project.name}`)
                      }
                    />
                    <View style={{ flex: 1 }} />
                    <GlassIconButton
                      accessibilityLabel={`Edit project ${project.name}`}
                      size={32}
                      onPress={() => openEditProject(project)}
                      icon={<Pencil size={14} color={colors.mutedText} strokeWidth={2} />}
                    />
                    <GlassIconButton
                      accessibilityLabel={`Delete project ${project.name}`}
                      size={32}
                      onPress={() => deleteCareerProject(project.id)}
                      icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />}
                    />
                  </View>
                </LiquidGlassCard>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {tab === 'jobs' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>
                Application pipeline
              </Text>
              <GlassChip
                label="Add application"
                icon={<Plus size={14} color={colors.mutedText} strokeWidth={2} />}
                onPress={openNewApplication}
              />
            </View>
            {renderPipelineStats()}
          </LiquidGlassCard>

          <View style={styles.chipWrap}>
            <GlassChip
              label={`All ${applications.length}`}
              selected={statusFilter === 'all'}
              onPress={() => setStatusFilter('all')}
            />
            {STATUS_ORDER.map((status) => (
              <GlassChip
                key={status}
                label={`${STATUS_LABEL[status]} ${statusCounts[status]}`}
                selected={statusFilter === status}
                onPress={() => setStatusFilter(status)}
              />
            ))}
          </View>

          {filteredApplications.length === 0 ? (
            <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                No applications in this stage. Add an application or switch the filter.
              </Text>
            </LiquidGlassCard>
          ) : (
            <View style={styles.listGap}>
              {filteredApplications.map((application) => (
                <LiquidGlassCard key={application.id} padding={spacing.md} radius={radii.medium}>
                  <View style={styles.activityTopRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[type.titleMedium, { color: colors.onSurface }]}
                        numberOfLines={2}
                      >
                        {application.company}
                      </Text>
                      <Text
                        style={[type.bodySmall, { color: colors.mutedText }]}
                        numberOfLines={2}
                      >
                        {application.role}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Update status for ${application.company}`}
                      onPress={() => openStatusSheet(application)}
                      style={styles.statusButton}
                    >
                      <GlassPillBadge
                        label={application.status}
                        tone={STATUS_TONE[application.status]}
                      />
                    </Pressable>
                  </View>
                  <Text
                    style={[type.bodySmall, { color: colors.mutedText, marginTop: spacing.sm }]}
                  >
                    {[application.nextStep, application.activityDate, application.updatedLabel]
                      .filter(Boolean)
                      .join(' Â· ')}
                  </Text>
                  <View style={styles.cardActionRow}>
                    <Text style={[type.labelSmall, { color: colors.primary }]}>
                      Tap status to update
                    </Text>
                    <View style={{ flex: 1 }} />
                    <GlassIconButton
                      accessibilityLabel={`Edit application ${application.company}`}
                      size={32}
                      onPress={() => openEditApplication(application)}
                      icon={<Pencil size={14} color={colors.mutedText} strokeWidth={2} />}
                    />
                    <GlassIconButton
                      accessibilityLabel={`Delete application ${application.company}`}
                      size={32}
                      onPress={() => deleteCareerApplication(application.id)}
                      icon={<Trash2 size={14} color={colors.error} strokeWidth={2} />}
                    />
                  </View>
                </LiquidGlassCard>
              ))}
            </View>
          )}
        </View>
      ) : null}

      <FormSheet
        visible={goalSheet}
        title={editingGoal ? 'Edit career goal' : 'Add career goal'}
        onClose={() => setGoalSheet(false)}
        onSave={saveGoal}
        saveLabel={editingGoal ? 'Save' : 'Add'}
      >
        <GlassTextField
          label="Goal title"
          value={goalTitle}
          onChangeText={setGoalTitle}
          placeholder="Secure Summer 2027 SWE Internship"
        />
        <GlassTextField
          label="Focus / track"
          value={goalFocus}
          onChangeText={setGoalFocus}
          placeholder="Mobile / Full-Stack Engineer"
        />
        <GlassTextField
          label="Horizon"
          value={goalHorizon}
          onChangeText={setGoalHorizon}
          placeholder="Q1 2027"
        />
        <GlassTextField
          label="Progress (0-100)"
          value={goalProgressText}
          onChangeText={setGoalProgressText}
          placeholder="76"
          keyboardType="decimal-pad"
        />
        {goalError ? (
          <Text style={[type.bodySmall, { color: colors.error }]}>{goalError}</Text>
        ) : null}
      </FormSheet>

      <FormSheet
        visible={skillSheet}
        title={editingSkill ? 'Edit skill' : 'Add skill'}
        onClose={() => setSkillSheet(false)}
        onSave={saveSkill}
        saveLabel={editingSkill ? 'Save' : 'Add'}
      >
        <GlassTextField
          label="Skill name"
          value={skillName}
          onChangeText={setSkillName}
          placeholder="TypeScript"
        />
        <GlassTextField
          label="Proficiency (0-100)"
          value={skillProficiency}
          onChangeText={setSkillProficiency}
          placeholder="82"
          keyboardType="decimal-pad"
        />
        {skillError ? (
          <Text style={[type.bodySmall, { color: colors.error }]}>{skillError}</Text>
        ) : (
          <Text style={[type.bodySmall, { color: colors.mutedText }]}>
            Proficiency must be between 0 and 100%.
          </Text>
        )}
      </FormSheet>

      <FormSheet
        visible={milestoneSheet}
        title={editingMilestone ? 'Edit milestone' : 'Add milestone'}
        onClose={() => setMilestoneSheet(false)}
        onSave={saveMilestone}
        saveLabel={editingMilestone ? 'Save' : 'Add'}
      >
        <GlassTextField
          label="Milestone title"
          value={milestoneTitle}
          onChangeText={setMilestoneTitle}
          placeholder="Complete mock interviews"
        />
        {milestoneError ? (
          <Text style={[type.bodySmall, { color: colors.error }]}>{milestoneError}</Text>
        ) : null}
      </FormSheet>

      <FormSheet
        visible={projectSheet}
        title={editingProject ? 'Edit project' : 'Add project'}
        onClose={() => setProjectSheet(false)}
        onSave={saveProject}
        saveLabel={editingProject ? 'Save' : 'Add'}
      >
        <GlassTextField
          label="Project name"
          value={projectName}
          onChangeText={setProjectName}
          placeholder="Personal AI OS"
        />
        <GlassTextField
          label="Summary"
          value={projectSummary}
          onChangeText={setProjectSummary}
          placeholder="What the project does and your impact"
          multiline
        />
        <GlassTextField
          label="Tech stack"
          value={projectStack}
          onChangeText={setProjectStack}
          placeholder="React Native Â· Expo Â· Spring Boot"
        />
        {projectError ? (
          <Text style={[type.bodySmall, { color: colors.error }]}>{projectError}</Text>
        ) : null}
      </FormSheet>

      <FormSheet
        visible={appSheet}
        title={editingApp ? 'Edit application' : 'Add application'}
        onClose={() => setAppSheet(false)}
        onSave={saveApplication}
        saveLabel={editingApp ? 'Save' : 'Add'}
      >
        <GlassTextField
          label="Company"
          value={appCompany}
          onChangeText={setAppCompany}
          placeholder="Systems Ltd"
        />
        <GlassTextField
          label="Role"
          value={appRole}
          onChangeText={setAppRole}
          placeholder="Software Engineering Intern"
        />
        <View style={{ gap: spacing.xs }}>
          <Text style={[type.labelMedium, { color: colors.mutedText }]}>Status</Text>
          <View style={styles.chipWrap}>
            {STATUS_ORDER.map((status) => (
              <GlassChip
                key={status}
                label={status}
                selected={appStatus === status}
                tone={STATUS_TONE[status]}
                onPress={() => setAppStatus(status)}
              />
            ))}
          </View>
        </View>
        <GlassTextField
          label="Next step"
          value={appNextStep}
          onChangeText={setAppNextStep}
          placeholder="Technical Architecture Round"
        />
        <GlassTextField
          label="Activity date"
          value={appActivityDate}
          onChangeText={setAppActivityDate}
          placeholder="Dec 4"
        />
        {appError ? (
          <Text style={[type.bodySmall, { color: colors.error }]}>{appError}</Text>
        ) : null}
      </FormSheet>

      <FormSheet
        visible={!!statusTarget}
        title="Update application status"
        onClose={() => setStatusTarget(null)}
        onSave={saveStatus}
        saveLabel="Save status"
      >
        {statusTarget ? (
          <View style={{ gap: 4 }}>
            <Text style={[type.titleMedium, { color: colors.onSurface }]}>
              {statusTarget.company}
            </Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              {statusTarget.role}
            </Text>
          </View>
        ) : null}
        <View style={{ gap: spacing.xs }}>
          {STATUS_ORDER.map((status) => {
            const selected = statusDraft === status;
            return (
              <Pressable
                key={status}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Set status ${status}`}
                onPress={() => setStatusDraft(status)}
                style={[
                  styles.statusOption,
                  {
                    borderColor: selected
                      ? withAlpha(colors.primary, 0.55)
                      : colors.borderSubtle,
                    backgroundColor: selected
                      ? withAlpha(colors.primary, isDark ? 0.16 : 0.08)
                      : 'transparent',
                  },
                ]}
              >
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: selected ? colors.primary : colors.mutedText },
                  ]}
                >
                  {selected ? (
                    <View
                      style={[styles.radioInner, { backgroundColor: colors.primary }]}
                    />
                  ) : null}
                </View>
                <GlassPillBadge label={status} tone={STATUS_TONE[status]} />
                <Text style={[type.bodySmall, { color: colors.mutedText, flex: 1 }]}>
                  {STATUS_LABEL[status]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
          Valid pipeline stages: SAVED, APPLIED, INTERVIEWING, OFFER.
        </Text>
      </FormSheet>
    </Screen>
  );
}

function FormSheet({
  visible,
  title,
  onClose,
  onSave,
  saveLabel,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  saveLabel: string;
  children: React.ReactNode;
}) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              borderColor: glass.border,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderTopLeftRadius: radii.extraLarge,
              borderTopRightRadius: radii.extraLarge,
              paddingBottom: Math.max(insets.bottom, spacing.lg),
            },
          ]}
        >
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>
              {title}
            </Text>
            <GlassIconButton
              accessibilityLabel="Close"
              onPress={onClose}
              icon={<X size={18} color={colors.onSurface} strokeWidth={2} />}
            />
          </View>
          <ScrollView
            contentContainerStyle={styles.sheetContent}
            keyboardShouldPersistTaps="handled"
          >
            {children}
            <View style={styles.sheetActions}>
              <GlassOutlinedButton label="Cancel" onPress={onClose} />
              <GlassPrimaryButton label={saveLabel} onPress={onSave} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerCopy: { flex: 1, minWidth: 0, gap: 1 },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.1,
  },
  section: { gap: spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  listGap: { gap: spacing.sm },
  trajectoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  goalTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  percent: { fontFamily: fontFamily.semibold, fontSize: fontSizes.lg, lineHeight: lineHeights.lg },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  rowDivider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.xs },
  milestoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  milestoneToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    minHeight: 44,
    minWidth: 0,
  },
  activityTopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: spacing.xs,
    flexShrink: 0,
  },
  pipelineStatsRow: { flexDirection: 'row', gap: spacing.xs },
  pipelineStat: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: 2,
  },
  pipelineCount: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  projectTopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  projectIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: { width: 9, height: 9, borderRadius: radii.pill },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    maxHeight: '88%',
    paddingBottom: spacing.lg,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(128,128,128,0.35)',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sheetContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  sheetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
