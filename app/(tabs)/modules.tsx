import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Briefcase from 'lucide-react-native/dist/esm/icons/briefcase.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';
import FolderKanban from 'lucide-react-native/dist/esm/icons/folder-kanban.mjs';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap.mjs';
import ListChecks from 'lucide-react-native/dist/esm/icons/list-checks.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import Wallet from 'lucide-react-native/dist/esm/icons/wallet.mjs';
import Workflow from 'lucide-react-native/dist/esm/icons/workflow.mjs';

import {
  GlassPillBadge,
  LiquidGlassCard,
  StaggeredEntrance,
  StatusDotBadge,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import {
  MODULES,
  MODULE_BY_ID,
  formatCurrency,
  type ModuleId,
} from '@/data/mock-data';
import { getStudySummary } from '@/lib/study';
import {
  getAutomationSummary,
  getCareerSummary,
  getFinanceTotals,
  getWorkspaceCounts,
  useWorkspaceStore,
} from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, useResponsive, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type IconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

type BadgeTone = 'accent' | 'success' | 'warning' | 'default';

interface ModuleSnapshot {
  metric: string;
  caption: string;
  badge: string;
  badgeTone: BadgeTone;
}

const MODULE_ICONS: Record<ModuleId, IconComponent> = {
  assistant: Sparkles,
  finance: Wallet,
  productivity: ListChecks,
  study: GraduationCap,
  career: Briefcase,
  workspace: FolderKanban,
  automation: Workflow,
};

export default function ModulesScreen() {
  const { colors, isDark } = useTheme();
  const { tablet } = useResponsive();
  const productivityTasks = useWorkspaceStore((state) => state.productivityTasks);
  const productivityReminders = useWorkspaceStore((state) => state.productivityReminders);
  const assistantThreadCount = useWorkspaceStore(
    (state) => state.assistantThreads.length,
  );
  const financeAccounts = useWorkspaceStore((state) => state.financeAccounts);
  const financeTransactions = useWorkspaceStore((state) => state.financeTransactions);
  const financeBudgets = useWorkspaceStore((state) => state.financeBudgets);
  const financeGoals = useWorkspaceStore((state) => state.financeGoals);
  const careerGoals = useWorkspaceStore((state) => state.careerGoals);
  const careerApplications = useWorkspaceStore((state) => state.careerApplications);
  const careerSkills = useWorkspaceStore((state) => state.careerSkills);
  const workspaceFolders = useWorkspaceStore((state) => state.workspaceFolders);
  const workspaceDocuments = useWorkspaceStore((state) => state.workspaceDocuments);
  const automationWorkflows = useWorkspaceStore((state) => state.automationWorkflows);
  const studyCourses = useWorkspaceStore((state) => state.studyCourses);
  const studyAssignments = useWorkspaceStore((state) => state.studyAssignments);
  const studyExams = useWorkspaceStore((state) => state.studyExams);
  const studyStudyBlocks = useWorkspaceStore((state) => state.studyStudyBlocks);
  const studyGpaOverride = useWorkspaceStore((state) => state.studyGpaOverride);
  const automationSummary = useMemo(
    () => getAutomationSummary({ automationWorkflows }),
    [automationWorkflows],
  );
  const taskCounts = useMemo(() => {
    const done = productivityTasks.reduce((count, task) => count + (task.completed ? 1 : 0), 0);
    return { open: productivityTasks.length - done, done, total: productivityTasks.length };
  }, [productivityTasks]);
  const financeTotals = useMemo(
    () => getFinanceTotals({ financeAccounts, financeTransactions, financeBudgets }),
    [financeAccounts, financeBudgets, financeTransactions],
  );
  const careerSummary = useMemo(
    () => getCareerSummary({ careerGoals, careerApplications }),
    [careerApplications, careerGoals],
  );
  const workspaceCounts = useMemo(
    () =>
      getWorkspaceCounts({
        workspaceFolders,
        workspaceDocuments,
      }),
    [workspaceDocuments, workspaceFolders],
  );
  const studySummary = useMemo(
    () =>
      getStudySummary({
        courses: studyCourses,
        assignments: studyAssignments,
        exams: studyExams,
        studyBlocks: studyStudyBlocks,
        gpaOverride: studyGpaOverride,
      }),
    [studyAssignments, studyCourses, studyExams, studyGpaOverride, studyStudyBlocks],
  );

  const snapshots = useMemo<Record<ModuleId, ModuleSnapshot>>(
    () => ({
      assistant: {
        metric: `${assistantThreadCount} thread${assistantThreadCount === 1 ? '' : 's'}`,
        caption: 'Daily briefing · cashflow audit',
        badge: 'Ready',
        badgeTone: 'success',
      },
      finance: {
        metric: formatCurrency(financeTotals.totalBalance, { decimals: true }),
        caption: `${financeBudgets.length} budgets · ${financeGoals.length} savings goals`,
        badge: financeBudgets.some((b) => b.limit > 0 && b.spent / b.limit >= 0.9)
          ? 'Budget alert'
          : 'On track',
        badgeTone: financeBudgets.some((b) => b.limit > 0 && b.spent / b.limit >= 0.9)
          ? 'warning'
          : 'success',
      },
      productivity: {
        metric: `${taskCounts.open} open`,
        caption: `${taskCounts.done} done · ${productivityReminders.length} reminders`,
        badge: 'Today',
        badgeTone: 'accent',
      },
      study: {
        metric: `${studySummary.gpa.toFixed(2)} GPA`,
        caption: `${studyCourses.length} courses · ${studyAssignments.length} assignments`,
        badge: studySummary.nextExam ? `Exam in ${studySummary.nextExam.daysAway}d` : 'No exams',
        badgeTone: 'accent',
      },
      career: {
        metric: `${Math.round(careerSummary.goalProgress * 100)}% goal`,
        caption: `${careerSummary.trackedApplications} apps · ${careerSkills.length} skills`,
        badge: careerSummary.interviewing > 0 ? 'Interviewing' : careerSummary.offers > 0 ? 'Offer' : 'Active',
        badgeTone: careerSummary.interviewing > 0 ? 'warning' : 'success',
      },
      workspace: {
        metric: `${workspaceCounts.documents} doc${workspaceCounts.documents === 1 ? '' : 's'}`,
        caption: `${workspaceCounts.folders} folder${workspaceCounts.folders === 1 ? '' : 's'} · ${workspaceCounts.favorites} favorite${workspaceCounts.favorites === 1 ? '' : 's'}`,
        badge: 'Local preview',
        badgeTone: 'accent',
      },
      automation: {
        metric: `${automationSummary.active} active`,
        caption: `${automationSummary.total} workflows · zero-trust`,
        badge:
          automationSummary.blocked > 0
            ? `${automationSummary.blocked} blocked`
            : 'Permissioned',
        badgeTone: automationSummary.blocked > 0 ? 'warning' : 'success',
      },
    }),
    [
      assistantThreadCount,
      automationSummary.active,
      automationSummary.blocked,
      automationSummary.total,
      careerSkills.length,
      careerSummary.interviewing,
      careerSummary.goalProgress,
      careerSummary.offers,
      careerSummary.trackedApplications,
      financeBudgets,
      financeGoals.length,
      financeTotals.totalBalance,
      productivityReminders.length,
      studyAssignments.length,
      studyCourses.length,
      studySummary.gpa,
      studySummary.nextExam,
      taskCounts.done,
      taskCounts.open,
      workspaceCounts.documents,
      workspaceCounts.favorites,
      workspaceCounts.folders,
    ],
  );

  const assistantModule = MODULE_BY_ID.assistant;
  const otherModules = MODULES.filter((module) => module.id !== 'assistant');
  const assistantSnapshot = snapshots.assistant;
  const AssistantIcon = MODULE_ICONS.assistant;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>MODULES</Text>
          <GlassPillBadge label="7 / 7 CONNECTED" tone="success" />
        </View>
        <Text style={[type.displaySmall, { color: colors.onSurface }]}>
          Your operating system
        </Text>
        <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
          Seven connected surfaces, one calm home. Pick a module to open its workspace.
        </Text>
      </View>

      {/* M1 — AI Assistant featured tile */}
      <LiquidGlassCard
        padding={spacing.lg}
        radius={radii.large}
        onPress={() => router.push(assistantModule.route)}
        accessibilityLabel={`Open ${assistantModule.fullName}, ${assistantSnapshot.metric}`}
      >
        <View style={styles.featuredRow}>
          <View
            style={[
              styles.featuredIcon,
              {
                backgroundColor: colors.primaryContainer,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <AssistantIcon size={24} color={colors.primary} strokeWidth={2.1} />
          </View>
          <View style={styles.featuredCopy}>
            <View style={styles.featuredTitleRow}>
              <Text style={[styles.moduleCode, { color: colors.primary }]}>
                {assistantModule.code}
              </Text>
              <GlassPillBadge
                label={assistantSnapshot.badge}
                tone={assistantSnapshot.badgeTone}
              />
            </View>
            <Text style={[type.titleLarge, { color: colors.onSurface }]}>
              {assistantModule.fullName}
            </Text>
            <Text
              style={[type.bodySmall, { color: colors.mutedText }]}
              numberOfLines={4}
            >
              {assistantModule.description}
            </Text>
            <Text style={[styles.featuredMetric, { color: colors.primary }]}>
              {assistantSnapshot.metric}
            </Text>
          </View>
          <View
            style={[
              styles.featuredChevron,
              {
                backgroundColor: withAlpha(colors.primary, isDark ? 0.2 : 0.1),
                borderColor: withAlpha(colors.primary, 0.2),
              },
            ]}
          >
            <ChevronRight size={18} color={colors.primary} strokeWidth={2.1} />
          </View>
        </View>
      </LiquidGlassCard>

      {/* M2–M7 grid */}
      <View style={styles.grid}>
        {otherModules.map((module, index) => {
          const Icon = MODULE_ICONS[module.id];
          const snapshot = snapshots[module.id];
          return (
            <StaggeredEntrance
              key={module.id}
              index={index}
              style={[styles.gridCell, tablet && styles.gridCellTablet]}
            >
              <LiquidGlassCard
                padding={spacing.md}
                radius={radii.medium}
                transitionKey={module.id}
                onPress={() => router.push(module.route)}
                accessibilityLabel={`Open ${module.fullName}, ${snapshot.metric}`}
                style={styles.tileCard}
                contentStyle={styles.tileContent}
              >
                <View style={styles.tileTopRow}>
                  <View
                    style={[
                      styles.tileIcon,
                      {
                        backgroundColor: colors.primaryContainer,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Icon size={19} color={colors.primary} strokeWidth={2.1} />
                  </View>
                  <GlassPillBadge label={module.code} tone="accent" />
                </View>

                <View style={styles.tileCopy}>
                  <Text
                    style={[type.titleMedium, { color: colors.onSurface }]}
                    numberOfLines={2}
                  >
                    {module.fullName}
                  </Text>
                  <Text
                    style={[type.bodySmall, styles.tileDescription, { color: colors.mutedText }]}
                    numberOfLines={3}
                  >
                    {module.description}
                  </Text>
                </View>

                <View style={styles.tileMetricBlock}>
                  <Text
                    style={[styles.tileMetric, { color: colors.onSurface }]}
                    numberOfLines={2}
                  >
                    {snapshot.metric}
                  </Text>
                  <Text
                    style={[type.labelSmall, { color: colors.mutedText }]}
                    numberOfLines={2}
                  >
                    {snapshot.caption}
                  </Text>
                </View>

                <View style={styles.tileFooter}>
                  <GlassPillBadge label={snapshot.badge} tone={snapshot.badgeTone} />
                  <ChevronRight size={16} color={colors.mutedText} strokeWidth={2} />
                </View>
              </LiquidGlassCard>
            </StaggeredEntrance>
          );
        })}
      </View>

      {/* Connection caption */}
      <View style={styles.footer}>
        <StatusDotBadge label="All modules synced to the local seed" tone="success" />
        <Text style={[type.labelSmall, styles.footnote, { color: colors.mutedText }]}>
          Module workspaces open through the shared router; detailed module tabs are being
          delivered in the next batches.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, marginTop: spacing.xs },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 2,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.2,
  },

  featuredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featuredIcon: {
    width: 54,
    height: 54,
    borderRadius: radii.medium,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredCopy: { flex: 1, gap: 3, minWidth: 0 },
  featuredTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  moduleCode: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.4,
  },
  featuredMetric: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    letterSpacing: 0.1,
    marginTop: 2,
  },
  featuredChevron: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  gridCell: { width: '48%' },
  gridCellTablet: { width: '32%' },
  tileCard: { flex: 1 },
  tileContent: {
    gap: 8,
    minHeight: 232,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  tileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  tileIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCopy: { gap: 4, minHeight: 74, flexGrow: 1 },
  tileDescription: { minHeight: 54 },
  tileMetricBlock: { gap: 2, minHeight: 52, justifyContent: 'flex-end' },
  tileMetric: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
    letterSpacing: -0.25,
  },
  tileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: 2,
  },

  footer: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
  },
  footnote: {
    textAlign: 'center',
  },
});
