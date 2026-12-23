import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Bell from 'lucide-react-native/dist/esm/icons/bell.mjs';
import Check from 'lucide-react-native/dist/esm/icons/check.mjs';
import ChevronDown from 'lucide-react-native/dist/esm/icons/chevron-down.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';
import ChevronUp from 'lucide-react-native/dist/esm/icons/chevron-up.mjs';
import CircleCheck from 'lucide-react-native/dist/esm/icons/circle-check.mjs';
import FileText from 'lucide-react-native/dist/esm/icons/file-text.mjs';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap.mjs';
import ListTodo from 'lucide-react-native/dist/esm/icons/list-todo.mjs';
import Moon from 'lucide-react-native/dist/esm/icons/moon.mjs';
import ReceiptText from 'lucide-react-native/dist/esm/icons/receipt-text.mjs';
import Search from 'lucide-react-native/dist/esm/icons/search.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import Sun from 'lucide-react-native/dist/esm/icons/sun.mjs';
import Timer from 'lucide-react-native/dist/esm/icons/timer.mjs';
import TrendingUp from 'lucide-react-native/dist/esm/icons/trending-up.mjs';
import Wallet from 'lucide-react-native/dist/esm/icons/wallet.mjs';
import Zap from 'lucide-react-native/dist/esm/icons/zap.mjs';

import {
  GlassChip,
  GlassDivider,
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  GlassProgressBar,
  GlassSectionHeader,
  LiquidGlassCard,
  SkeletonGlassBlock,
} from '@/components/glass';
import {
  HomeNotificationsOverlay,
  HomeSearchOverlay,
} from '@/components/home/HomeOverlays';
import { Screen } from '@/components/layout/Screen';
import { AiOrb3D } from '@/components/orb/AiOrb3D';
import {
  CANONICAL_PROFILE,
  HOME_BRIEFING_PROMPT,
  HOME_HERO_PROMPTS,
  HOME_PRIORITY_TASK_IDS,
  formatCurrency,
  getGreeting,
  getModuleDateLine,
  type TaskItem,
  type TaskPriority,
} from '@/data/mock-data';
import { getStudySummary, getTodaysClasses } from '@/lib/study';
import { formatRelativeTime } from '@/lib/activity';
import { QuickCommandSheet } from '@/navigation/QuickCommandSheet';
import { useQuery } from '@tanstack/react-query';
import { fetchDashboardSummary } from '@/api/dashboard';
import { getSessionMode } from '@/services/session';
import { refreshBackendWorkspace } from '@/repositories/sync-engine';
import { useSyncStore } from '@/state/sync-store';
import { useOnboardingStore } from '@/state/onboarding-store';
import {
  getAutomationSummary,
  getCareerSummary,
  getFinanceTotals,
  useWorkspaceStore,
} from '@/state/workspace-store';
import {
  getUnreadNotificationCount,
  routeForActivityModule,
} from '@/repositories/activity-repository';
import { useActivityHistoryQuery, useNotificationsQuery } from '@/hooks/use-activity-data';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, useResponsive, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const QUICK_ACTIONS = [
  {
    key: 'task',
    label: 'Task',
    icon: ListTodo,
    route: '/module/productivity?quick=new-task',
    accessibilityLabel: 'Add a task in Productivity',
  },
  {
    key: 'expense',
    label: 'Expense',
    icon: ReceiptText,
    route: '/module/finance?quick=new-expense',
    accessibilityLabel: 'Add an expense in Finance',
  },
  {
    key: 'study',
    label: 'Study',
    icon: Timer,
    route: '/module/study?quick=new-study-block',
    accessibilityLabel: 'Start a study block in Study',
  },
  {
    key: 'files',
    label: 'Files',
    icon: FileText,
    route: '/module/workspace?quick=upload',
    accessibilityLabel: 'Upload a file in Workspace',
  },
] as const;

const PRIORITY_TONE: Record<TaskPriority, 'error' | 'warning' | 'default'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'default',
};

export default function HomeScreen() {
  const { colors, isDark, setMode } = useTheme();
  const { compact, tablet, width } = useResponsive();
  const storedName = useOnboardingStore((state) => state.fullName);
  const setTaskCompleted = useWorkspaceStore((state) => state.setTaskCompleted);
  const productivityTasks = useWorkspaceStore((state) => state.productivityTasks);
  const financeAccounts = useWorkspaceStore((state) => state.financeAccounts);
  const financeTransactions = useWorkspaceStore((state) => state.financeTransactions);
  const financeBudgets = useWorkspaceStore((state) => state.financeBudgets);
  const careerGoals = useWorkspaceStore((state) => state.careerGoals);
  const careerApplications = useWorkspaceStore((state) => state.careerApplications);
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
  const todaysClasses = useMemo(() => getTodaysClasses(studyCourses), [studyCourses]);

  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [briefingCollapsed, setBriefingCollapsed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const backendMode = getSessionMode() === 'backend';
  const syncStatus = useSyncStore((s) => s.status);
  const syncError = useSyncStore((s) => s.error);
  const syncHydrated = useSyncStore((s) => s.hydrated);
  const syncPending = useSyncStore((s) => s.pending);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: fetchDashboardSummary,
    enabled: backendMode,
    staleTime: 30_000,
    retry: 1,
  });
  const activityQuery = useActivityHistoryQuery();
  const notificationsQuery = useNotificationsQuery();
  const notifications = useMemo(() => notificationsQuery.data ?? [], [notificationsQuery.data]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const firstName = useMemo(() => {
    const source = storedName.trim() || CANONICAL_PROFILE.fullName;
    return source.split(/\s+/)[0] || CANONICAL_PROFILE.firstName;
  }, [storedName]);

  const dateLine = useMemo(() => getModuleDateLine(), []);
  const greeting = useMemo(() => getGreeting(), []);
  const cardType = useMemo(() => {
    const dense = width <= 340;
    return {
      heroTitle: dense
        ? { fontSize: fontSizes.lg, lineHeight: lineHeights.lg }
        : { fontSize: fontSizes.xl, lineHeight: lineHeights.xl },
      sectionTitle: { fontSize: fontSizes.lg, lineHeight: lineHeights.lg },
      briefingTitle: dense
        ? { fontSize: fontSizes.md, lineHeight: lineHeights.md }
        : { fontSize: fontSizes.lg, lineHeight: lineHeights.lg },
      briefingBody: { fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
      briefingMeta: dense
        ? { fontSize: fontSizes.xs, lineHeight: lineHeights.xs }
        : { fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
      kpiLabel: { fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
      kpiValue: compact
        ? { fontSize: fontSizes.lg, lineHeight: lineHeights.lg }
        : { fontSize: fontSizes.xl, lineHeight: lineHeights.xl },
      kpiMeta: { fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
      quickLabel: dense
        ? { fontSize: fontSizes.xs, lineHeight: lineHeights.xs }
        : { fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
      cardTitle: { fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
      cardBody: { fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
      cardMeta: { fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
      statValue: compact
        ? { fontSize: fontSizes.xl, lineHeight: lineHeights.xl }
        : { fontSize: fontSizes.xxl, lineHeight: lineHeights.xxl },
      financeBalance: compact
        ? { fontSize: fontSizes.xxl, lineHeight: lineHeights.xxl }
        : { fontSize: fontSizes.display, lineHeight: lineHeights.display },
    };
  }, [compact, width]);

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
  const unreadNotifications = useMemo(
    () => getUnreadNotificationCount(notifications),
    [notifications],
  );

  const highPriorityOpen = useMemo(
    () =>
      productivityTasks.filter(
        (task) =>
          task.dueLabel === 'Today' &&
          task.priority === 'HIGH' &&
          !task.completed,
      ),
    [productivityTasks],
  );

  const nextExam = studySummary.nextExam;
  const priorityTasks = useMemo(() => {
    const pinned = HOME_PRIORITY_TASK_IDS.map((id) => productivityTasks.find((task) => task.id === id)).filter(
      (task): task is TaskItem => Boolean(task),
    );
    if (pinned.length > 0) return pinned;
    return productivityTasks.slice(0, 3);
  }, [productivityTasks]);
  const recentActivity = useMemo(
    () => (activityQuery.data ?? []).slice(0, 3),
    [activityQuery.data],
  );

  const heroSubtitle = nextExam ? `${taskCounts.open} tasks today · ${nextExam.daysAway}d to ${nextExam.courseCode} exam` : `${taskCounts.open} tasks today · ${studySummary.studyBlocksQueued} study blocks queued`;

  const openQuickCommands = useCallback(() => setQuickOpen(true), []);

  const askAssistant = useCallback((prompt: string) => {
    setQuickOpen(false);
    router.navigate({ pathname: '/assistant', params: { prompt } });
  }, []);

  const openAssistant = useCallback(() => {
    setQuickOpen(false);
    router.push('/assistant');
  }, []);

  const toggleTask = useCallback(
    (taskId: string, completed: boolean) => {
      setTaskCompleted(taskId, !completed);
    },
    [setTaskCompleted],
  );

  const highPriorityDetail =
    highPriorityOpen.length > 0
      ? `(${highPriorityOpen.map((task) => task.title).join(', ')})`
      : 'All high-priority tasks are wrapped up.';

  return (
    <>
      <Screen>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.dateLine, { color: colors.primary }]}>{dateLine}</Text>
            <Text
              style={[
                styles.greeting,
                compact && styles.greetingCompact,
                { color: colors.onSurface },
              ]}
              numberOfLines={3}
              maxFontSizeMultiplier={1.25}
            >
              {greeting}, {firstName}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <GlassIconButton
              accessibilityLabel={
                isDark ? 'Switch to light appearance' : 'Switch to dark appearance'
              }
              onPress={() => setMode(isDark ? 'light' : 'dark')}
              size={44}
              icon={
                isDark ? (
                  <Sun size={19} color={colors.onSurface} strokeWidth={2} />
                ) : (
                  <Moon size={19} color={colors.onSurface} strokeWidth={2} />
                )
              }
            />
            <GlassIconButton
              accessibilityLabel="Search your OS"
              onPress={() => setSearchOpen(true)}
              size={44}
              icon={<Search size={19} color={colors.onSurface} strokeWidth={2} />}
            />
            <View style={styles.bellWrap}>
              <GlassIconButton
                accessibilityLabel={
                  notificationsQuery.isLoading
                    ? 'Notifications, loading'
                    : unreadNotifications > 0
                      ? `Notifications, ${unreadNotifications} unread`
                      : 'Notifications, all caught up'
                }
                onPress={() => setNotificationsOpen(true)}
                size={44}
                icon={<Bell size={19} color={colors.onSurface} strokeWidth={2} />}
              />
              {unreadNotifications > 0 ? (
                <View
                  style={[
                    styles.bellBadge,
                    { backgroundColor: colors.primary, borderColor: colors.background },
                  ]}
                  pointerEvents="none"
                >
                  <Text style={[styles.bellBadgeText, { color: colors.onPrimary }]}>
                    {unreadNotifications}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* AI Command Hero */}
        <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
          <View style={styles.heroRow}>
            <AiOrb3D
              size={compact ? 72 : 88}
              state="idle"
              onTap={openAssistant}
              onLongPress={openQuickCommands}
            />
            <View style={styles.heroCopy}>
              <GlassPillBadge label="AI COMMAND READY" tone="accent" />
              <Pressable
                onPress={openAssistant}
                accessibilityRole="button"
                accessibilityLabel="Ask Personal AI OS"
                style={({ pressed }) => [styles.heroTitleRow, pressed && { opacity: 0.7 }]}
              >
                <Text
                  style={[styles.heroTitle, cardType.heroTitle, { color: colors.onSurface }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.25}
                >
                  Ask Personal AI OS
                </Text>
                <ChevronRight size={18} color={colors.mutedText} strokeWidth={2} />
              </Pressable>
              <Text
                style={[type.bodySmall, cardType.cardBody, { color: colors.mutedText }]}
                numberOfLines={2}
              >
                {heroSubtitle}
              </Text>
            </View>
          </View>

          <View style={styles.heroChips}>
            <GlassChip
              compact
              label="Today's tasks"
              onPress={() => askAssistant(HOME_HERO_PROMPTS.today)}
            />
            <GlassChip
              compact
              label="Monthly spend"
              onPress={() => askAssistant(HOME_HERO_PROMPTS.spend)}
            />
            <GlassChip
              compact
              label="Exam plan"
              onPress={() => askAssistant(HOME_HERO_PROMPTS.exam)}
            />
          </View>
        </LiquidGlassCard>

        {backendMode ? (
          <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
            <View style={styles.syncRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                  {syncStatus === 'loading' && !syncHydrated
                    ? 'Loading workspace…'
                    : syncStatus === 'syncing'
                      ? `Syncing changes${syncPending ? ` (${syncPending})` : ''}…`
                      : syncStatus === 'error'
                        ? 'Workspace sync issue'
                        : 'Backend connected'}
                </Text>
                <Text
                  style={[
                    type.bodySmall,
                    { color: syncStatus === 'error' ? colors.error : colors.mutedText },
                  ]}
                  numberOfLines={3}
                >
                  {syncError ??
                    (dashboardQuery.isError
                      ? 'Dashboard summary could not be refreshed. Local workspace data is still shown.'
                      : syncHydrated
                        ? 'Showing data from your account.'
                        : 'Fetching your workspace from the server.')}
                </Text>
              </View>
              {syncStatus === 'error' || dashboardQuery.isError ? (
                <GlassOutlinedButton
                  label="Retry"
                  onPress={() => {
                    void refreshBackendWorkspace();
                    void dashboardQuery.refetch();
                  }}
                />
              ) : null}
            </View>
            {syncStatus === 'loading' && !syncHydrated ? (
              <View style={{ gap: 8, marginTop: spacing.sm }}>
                <SkeletonGlassBlock height={14} width="92%" />
                <SkeletonGlassBlock height={14} width="78%" />
                <SkeletonGlassBlock height={14} width="64%" />
              </View>
            ) : null}
          </LiquidGlassCard>
        ) : null}

        {/* Smart Daily Briefing */}
        <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
          <View style={styles.briefingHeader}>
            <View
              style={[
                styles.briefingIcon,
                {
                  backgroundColor: withAlpha(colors.primary, isDark ? 0.18 : 0.1),
                },
              ]}
            >
              <Sparkles size={19} color={colors.primary} strokeWidth={2.1} />
            </View>
            <View style={styles.briefingTitleWrap}>
              <Text style={[styles.briefingTitle, cardType.briefingTitle, { color: colors.onSurface }]}>
                Smart Daily Briefing
              </Text>
              <Text style={[type.bodySmall, cardType.cardBody, { color: colors.mutedText }]}>
                {taskCounts.open} priorities · {unreadNotifications}{' '}
                {unreadNotifications === 1 ? 'alert' : 'alerts'}
              </Text>
            </View>
            <View style={styles.briefingControls}>
              <GlassChip
                compact
                selected
                tone="accent"
                label={briefingCollapsed ? 'SHOW' : 'HIDE'}
                onPress={() => setBriefingCollapsed((value) => !value)}
              />
              <Pressable
                onPress={() => setBriefingCollapsed((value) => !value)}
                accessibilityRole="button"
                accessibilityLabel={
                  briefingCollapsed ? 'Expand daily briefing' : 'Collapse daily briefing'
                }
                hitSlop={4}
                style={({ pressed }) => [styles.briefingChevron, pressed && { opacity: 0.65 }]}
              >
                {briefingCollapsed ? (
                  <ChevronDown size={18} color={colors.mutedText} strokeWidth={2} />
                ) : (
                  <ChevronUp size={18} color={colors.mutedText} strokeWidth={2} />
                )}
              </Pressable>
            </View>
          </View>

          {!briefingCollapsed ? (
            <>
              <GlassDivider style={styles.briefingDivider} />
              <View style={styles.briefingRows}>
                <View style={styles.briefingRow}>
                  <View style={styles.briefingRowIcon}>
                    <CircleCheck size={19} color={colors.primary} strokeWidth={2.1} />
                  </View>
                  <View style={styles.briefingRowCopy}>
                    <Text style={[styles.briefingRowTitle, cardType.briefingMeta, { color: colors.onSurface }]}>
                      {highPriorityOpen.length > 0
                        ? `${highPriorityOpen.length} high-priority ${highPriorityOpen.length === 1 ? 'task' : 'tasks'} due today`
                        : 'High-priority tasks cleared'}
                    </Text>
                    <Text style={[type.bodySmall, cardType.cardBody, { color: colors.mutedText }]}>
                      {highPriorityDetail}
                    </Text>
                  </View>
                </View>

                <View style={styles.briefingRow}>
                  <View style={styles.briefingRowIcon}>
                    <GraduationCap size={20} color={colors.primary} strokeWidth={2.1} />
                  </View>
                  <Text style={[styles.briefingRowText, cardType.briefingBody, { color: colors.onSurface }]}>
                    {nextExam
                      ? `${nextExam.courseCode} exam in ${nextExam.daysAway} days · ${studySummary.studyBlocksQueued} study blocks queued`
                      : `${studySummary.studyBlocksQueued} study blocks queued · ${studySummary.assignmentsDue} assignments due`}
                  </Text>
                </View>

                <View style={styles.briefingRow}>
                  <View style={styles.briefingRowIcon}>
                    <Wallet size={19} color={colors.primary} strokeWidth={2.1} />
                  </View>
                  <Text style={[styles.briefingRowText, cardType.briefingBody, { color: colors.onSurface }]}>
                    November spend at {formatCurrency(financeTotals.budgetSpent)} /{' '}
                    {formatCurrency(financeTotals.budgetTotal)} ({automationSummary.active} automations active)
                  </Text>
                </View>
              </View>

              <View style={styles.briefingActions}>
                <GlassOutlinedButton
                  label="Quick Command"
                  onPress={openQuickCommands}
                  icon={<Zap size={16} color={colors.primary} strokeWidth={2.1} />}
                  style={styles.briefingActionButton}
                />
                <GlassPrimaryButton
                  label="Full Briefing"
                  onPress={() => askAssistant(HOME_BRIEFING_PROMPT)}
                  icon={<Sparkles size={16} color={colors.onPrimary} strokeWidth={2.1} />}
                  style={styles.briefingActionButton}
                />
              </View>
            </>
          ) : null}
        </LiquidGlassCard>

        {/* KPI cards */}
        <View style={styles.kpiRow}>
          <View style={styles.flexOne}>
            <LiquidGlassCard
              padding={compact ? 10 : 14}
              radius={radii.medium}
              transitionKey="productivity"
              onPress={() => router.push('/module/productivity')}
              accessibilityLabel={`Tasks open: ${taskCounts.open}, ${taskCounts.done} done`}
            >
              <View style={styles.kpiContent}>
                <Text
                  style={[type.bodySmall, cardType.kpiLabel, { color: colors.mutedText }]}
                  numberOfLines={2}
                >
                  Tasks Open
                </Text>
                <Text
                  style={[
                    styles.kpiValue,
                    cardType.kpiValue,
                    { color: colors.onSurface },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {taskCounts.open}
                </Text>
                <Text style={[type.labelSmall, cardType.kpiMeta, { color: colors.primary }]} numberOfLines={2}>
                  {taskCounts.done} done
                </Text>
              </View>
            </LiquidGlassCard>
          </View>

          <View style={styles.flexOne}>
            <LiquidGlassCard
              padding={compact ? 10 : 14}
              radius={radii.medium}
              transitionKey="finance"
              onPress={() => router.push('/module/finance')}
              accessibilityLabel={`Net balance ${formatCurrency(financeTotals.totalBalance)}`}
            >
              <View style={styles.kpiContent}>
                <Text
                  style={[type.bodySmall, cardType.kpiLabel, { color: colors.mutedText }]}
                  numberOfLines={2}
                >
                  Net Balance
                </Text>
                <Text
                  style={[
                    styles.kpiValue,
                    cardType.kpiValue,
                    { color: colors.onSurface },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.62}
                >
                  {`$${Math.round(financeTotals.totalBalance).toLocaleString('en-US')}`}
                </Text>
                <Text style={[type.labelSmall, cardType.kpiMeta, { color: colors.primary }]} numberOfLines={2}>
                  Nov surplus +{formatCurrency(financeTotals.monthlyIncome - financeTotals.monthlyExpenses)}
                </Text>
              </View>
            </LiquidGlassCard>
          </View>

          <View style={styles.flexOne}>
            <LiquidGlassCard
              padding={compact ? 10 : 14}
              radius={radii.medium}
              transitionKey="automation"
              onPress={() => router.push('/module/automation')}
              accessibilityLabel={`Automations active: ${automationSummary.active}`}
            >
              <View style={styles.kpiContent}>
                <Text
                  style={[type.bodySmall, cardType.kpiLabel, { color: colors.mutedText }]}
                  numberOfLines={2}
                >
                  Automations
                </Text>
                <Text
                  style={[
                    styles.kpiValue,
                    cardType.kpiValue,
                    { color: colors.onSurface },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {automationSummary.active}
                </Text>
                <Text style={[type.labelSmall, cardType.kpiMeta, { color: colors.primary }]} numberOfLines={2}>
                  Active rules
                </Text>
              </View>
            </LiquidGlassCard>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionWrap}>
          <Text style={[styles.sectionTitle, cardType.sectionTitle, { color: colors.onSurface }]}>Quick Actions</Text>
          <View style={styles.quickRow}>
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <View key={action.key} style={styles.flexOne}>
                  <LiquidGlassCard
                    padding={0}
                    radius={radii.medium}
                    onPress={() => router.push(action.route)}
                    accessibilityLabel={action.accessibilityLabel}
                    contentStyle={styles.quickTile}
                  >
                    <Icon size={22} color={colors.primary} strokeWidth={2.1} />
                    <Text style={[styles.quickLabel, cardType.quickLabel, { color: colors.onSurface }]}>
                      {action.label}
                    </Text>
                  </LiquidGlassCard>
                </View>
              );
            })}
          </View>
        </View>

        {/* Today's Classes */}
        <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
          <GlassSectionHeader
            title="Today's Classes"
            actionLabel="Schedule"
            onAction={() => router.push('/module/study?focus=planner')}
          />
          <View style={styles.classesList}>
            {(todaysClasses.length ? todaysClasses : studyCourses.slice(0,2)).map((course, index) => (
              <React.Fragment key={course.code}>
                {index > 0 ? <GlassDivider style={styles.rowDivider} /> : null}
                <Pressable
                  onPress={() =>
                    router.push(`/module/study?course=${encodeURIComponent(course.code)}`)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${course.code} ${course.title}, ${course.schedule}, ${course.room}`}
                  style={({ pressed }) => [styles.classRow, pressed && { opacity: 0.7 }]}
                >
                  <View
                    style={[
                      styles.codePill,
                      {
                        backgroundColor: withAlpha(colors.primary, isDark ? 0.2 : 0.1),
                        borderColor: withAlpha(colors.primary, 0.24),
                      },
                    ]}
                  >
                    <Text style={[styles.codePillText, { color: colors.primary }]}>
                      {course.code}
                    </Text>
                  </View>
                  <View style={styles.classCopy}>
                    <Text
                      style={[type.titleMedium, cardType.cardTitle, { color: colors.onSurface }]}
                      numberOfLines={2}
                    >
                      {course.title}
                    </Text>
                    <Text
                      style={[type.bodySmall, cardType.cardBody, { color: colors.mutedText }]}
                      numberOfLines={2}
                    >
                      {`${course.schedule} · ${course.room}`}
                    </Text>
                  </View>
                </Pressable>
              </React.Fragment>
            ))}
          </View>
        </LiquidGlassCard>

        {/* Priority Tasks */}
        <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
          <GlassSectionHeader
            title="Priority Tasks"
            actionLabel="Planner"
            onAction={() => router.push('/module/productivity')}
          />
          <View style={styles.tasksList}>
            {priorityTasks.map((task, index) => {
              const completed = task.completed;
              return (
                <React.Fragment key={task.id}>
                  {index > 0 ? <GlassDivider style={styles.rowDivider} /> : null}
                  <View style={styles.taskRow}>
                    <Pressable
                      onPress={() => toggleTask(task.id, completed)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: completed }}
                      accessibilityLabel={
                        completed
                          ? `Mark ${task.title} as open`
                          : `Mark ${task.title} as complete`
                      }
                      hitSlop={4}
                      style={({ pressed }) => [styles.checkboxHit, pressed && { opacity: 0.7 }]}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          completed
                            ? {
                                backgroundColor: colors.success,
                                borderColor: colors.success,
                              }
                            : { borderColor: colors.mutedText },
                        ]}
                      >
                        {completed ? (
                          <Check size={13} color={colors.background} strokeWidth={3} />
                        ) : null}
                      </View>
                    </Pressable>
                    <View style={styles.taskCopy}>
                      <Text
                        style={[
                          styles.taskTitle,
                          cardType.cardTitle,
                          {
                            color: completed ? colors.mutedText : colors.onSurface,
                            textDecorationLine: completed ? 'line-through' : 'none',
                          },
                        ]}
                        numberOfLines={2}
                      >
                        {task.title}
                      </Text>
                      <Text style={[type.bodySmall, cardType.cardMeta, { color: colors.mutedText }]}>
                        {task.dueLabel} · {task.time}
                      </Text>
                    </View>
                    <GlassPillBadge label={task.priority} tone={PRIORITY_TONE[task.priority]} />
                  </View>
                </React.Fragment>
              );
            })}
          </View>
        </LiquidGlassCard>

        {/* Financial Snapshot */}
        <LiquidGlassCard
          padding={spacing.lg}
          radius={radii.large}
          transitionKey="finance"
          onPress={() => router.push('/module/finance')}
          accessibilityLabel={`Financial snapshot. Balance ${formatCurrency(financeTotals.totalBalance, {
            decimals: true,
          })}`}
        >
          <View style={styles.financeTop}>
            <Text style={[styles.sectionTitle, cardType.sectionTitle, { color: colors.onSurface }]}>
              Financial Snapshot
            </Text>
            <View style={styles.financeLegend}>
              <Text style={[type.labelMedium, { color: colors.success }]}>
                Income +{formatCurrency(financeTotals.monthlyIncome)}
              </Text>
              <Text style={[type.labelMedium, { color: colors.warning }]}>
                Spend -{formatCurrency(financeTotals.monthlyExpenses)}
              </Text>
            </View>
          </View>
          <Text
            style={[styles.financeBalance, cardType.financeBalance, { color: colors.onSurface }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
          >
            {formatCurrency(financeTotals.totalBalance, { decimals: true })}
          </Text>
        </LiquidGlassCard>

        {/* Academic Pulse & Career Goal */}
        <View style={styles.pulseRow}>
          <View style={styles.flexOne}>
            <LiquidGlassCard
              padding={spacing.md}
              radius={radii.medium}
              transitionKey="study"
              onPress={() => router.push('/module/study')}
              accessibilityLabel={`Academic Pulse: ${Math.round(
                studySummary.academicPulse * 100,
              )} percent`}
              style={styles.pulseCard}
              contentStyle={styles.pulseContent}
            >
              <GraduationCap size={22} color={colors.primary} strokeWidth={2.1} />
              <Text
                style={[type.titleMedium, cardType.cardTitle, { color: colors.onSurface }]}
                numberOfLines={2}
              >
                Academic Pulse
              </Text>
              <Text style={[styles.pulseValue, cardType.statValue, { color: colors.onSurface }]}>
                {Math.round(studySummary.academicPulse * 100)}%
              </Text>
              <GlassProgressBar
                value={studySummary.academicPulse}
                color={colors.primary}
                height={6}
                accessibilityLabel="Academic pulse progress"
              />
              <Text style={[type.bodySmall, cardType.cardMeta, { color: colors.mutedText }]} numberOfLines={2}>
                {studySummary.assignmentsDue} assignments due
              </Text>
            </LiquidGlassCard>
          </View>

          <View style={styles.flexOne}>
            <LiquidGlassCard
              padding={spacing.md}
              radius={radii.medium}
              transitionKey="career"
              onPress={() => router.push('/module/career')}
              accessibilityLabel={`Career Goal: ${Math.round(
                careerSummary.goalProgress * 100,
              )} percent`}
              style={styles.pulseCard}
              contentStyle={styles.pulseContent}
            >
              <TrendingUp size={22} color={colors.chartCerulean} strokeWidth={2.1} />
              <Text
                style={[type.titleMedium, cardType.cardTitle, { color: colors.onSurface }]}
                numberOfLines={2}
              >
                Career Goal
              </Text>
              <Text style={[styles.pulseValue, cardType.statValue, { color: colors.onSurface }]}>
                {Math.round(careerSummary.goalProgress * 100)}%
              </Text>
              <GlassProgressBar
                value={careerSummary.goalProgress}
                color={colors.chartCerulean}
                height={6}
                accessibilityLabel="Career goal progress"
              />
              <Text style={[type.bodySmall, cardType.cardMeta, { color: colors.mutedText }]} numberOfLines={2}>
                {careerSummary.trackedApplications} tracked applications
              </Text>
            </LiquidGlassCard>
          </View>
        </View>

        {/* Recent Activity */}
        <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
          <GlassSectionHeader
            title="Recent Activity"
            actionLabel="View All"
            onAction={() => router.push('/activity')}
          />
          <View style={styles.activityList}>
            {activityQuery.isLoading ? (
              <Text style={[type.bodySmall, { color: colors.mutedText, paddingVertical: spacing.sm }]}>
                Loading recent activity…
              </Text>
            ) : activityQuery.isError ? (
              <View style={{ paddingVertical: spacing.sm, gap: 6 }}>
                <Text style={[type.bodySmall, { color: colors.error }]}>
                  Unable to load recent activity.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { void activityQuery.refetch(); }}
                >
                  <Text style={[type.labelMedium, { color: colors.primary }]}>Retry</Text>
                </Pressable>
              </View>
            ) : recentActivity.length === 0 ? (
              <Text style={[type.bodySmall, { color: colors.mutedText, paddingVertical: spacing.sm }]}>
                No backend activity recorded yet. Activity appears here when backend operations record activity events.
              </Text>
            ) : (
              recentActivity.map((item, index) => {
                const timestamp = Date.parse(item.createdAt);
                const relativeTime = Number.isFinite(timestamp)
                  ? formatRelativeTime(timestamp, now)
                  : item.createdAt;
                return (
                  <React.Fragment key={item.id}>
                    {index > 0 ? <GlassDivider style={styles.rowDivider} /> : null}
                    <Pressable
                      onPress={() => router.push(routeForActivityModule(item.moduleCode) as any)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title}. ${item.detail}`}
                      style={({ pressed }) => [styles.activityRow, pressed && { opacity: 0.7 }]}
                    >
                      <View
                        style={[
                          styles.activityCode,
                          {
                            backgroundColor: withAlpha(colors.primary, isDark ? 0.2 : 0.12),
                            borderColor: withAlpha(colors.primary, 0.18),
                          },
                        ]}
                      >
                        <Text style={[styles.activityCodeText, { color: colors.primary }]}>
                          {item.moduleCode || '•'}
                        </Text>
                      </View>
                      <View style={styles.activityCopy}>
                        <Text
                          style={[type.titleMedium, cardType.cardTitle, { color: colors.onSurface }]}
                          numberOfLines={3}
                        >
                          {item.title}
                        </Text>
                        <Text
                          style={[type.bodySmall, cardType.cardBody, { color: colors.mutedText }]}
                          numberOfLines={3}
                        >
                          {item.detail}
                        </Text>
                      </View>
                      <Text
                        style={[type.labelSmall, cardType.cardMeta, styles.activityTime, { color: colors.mutedText }]}
                        numberOfLines={2}
                      >
                        {relativeTime}
                      </Text>
                    </Pressable>
                  </React.Fragment>
                );
              })
            )}
          </View>
        </LiquidGlassCard>
      </Screen>

      <QuickCommandSheet
        visible={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSelectPrompt={askAssistant}
        onOpenAssistant={openAssistant}
      />
      <HomeSearchOverlay visible={searchOpen} onClose={() => setSearchOpen(false)} />
      <HomeNotificationsOverlay
        visible={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  headerText: { flex: 1, gap: 1, minWidth: 0 },
  dateLine: {
    fontFamily: fontFamily.medium,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.5,
  },
  greeting: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xxl,
    lineHeight: lineHeights.xxl,
    letterSpacing: -0.5,
  },
  greetingCompact: {
    fontSize: fontSizes.xl,
    lineHeight: lineHeights.xl,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bellWrap: { position: 'relative' },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 19,
    height: 19,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
  },

  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroCopy: { flex: 1, gap: 5, minWidth: 0 },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    marginVertical: -4,
  },
  heroTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xl,
    lineHeight: lineHeights.xl,
    letterSpacing: -0.2,
    flex: 1,
  },
  heroChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    flexWrap: 'wrap',
  },

  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  briefingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  briefingIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  briefingTitleWrap: { flex: 1, gap: 1, minWidth: 0 },
  briefingTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
    letterSpacing: -0.15,
  },
  briefingControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  briefingChevron: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  briefingDivider: { marginVertical: spacing.sm },
  briefingRows: { gap: spacing.sm },
  briefingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  briefingRowIcon: {
    width: 24,
    alignItems: 'center',
    paddingTop: 2,
  },
  briefingRowCopy: { flex: 1, gap: 1 },
  briefingRowTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    letterSpacing: 0,
  },
  briefingRowText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    letterSpacing: 0.1,
  },
  briefingActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  briefingActionButton: {
    flex: 1,
  },

  kpiRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'stretch',
  },
  kpiContent: {
    gap: 4,
    minHeight: 96,
    justifyContent: 'center',
  },
  kpiValue: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xl,
    lineHeight: lineHeights.xl,
    letterSpacing: -0.5,
  },
  kpiValueCompact: {
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
  },

  sectionWrap: { gap: spacing.sm + 2 },
  sectionTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
    letterSpacing: -0.2,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.xs + 1,
  },
  quickTile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    minHeight: 88,
  },
  quickLabel: {
    fontFamily: fontFamily.medium,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    letterSpacing: 0.1,
  },

  classesList: { marginTop: spacing.xs },
  rowDivider: { marginVertical: spacing.sm },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
  codePill: {
    minWidth: 68,
    flexShrink: 0,
    borderRadius: radii.extraSmall,
    borderWidth: 1,
    paddingHorizontal: spacing.xs,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codePillText: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: -0.1,
  },
  classCopy: { flex: 1, gap: 2, minWidth: 0 },

  tasksList: { marginTop: spacing.xs },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 46,
  },
  checkboxHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
    marginRight: -6,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCopy: { flex: 1, gap: 1, minWidth: 0 },
  taskTitle: {
    fontFamily: fontFamily.medium,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    letterSpacing: 0,
  },

  financeTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  financeLegend: {
    alignItems: 'flex-end',
    gap: 2,
    paddingTop: 2,
  },
  financeBalance: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.display,
    lineHeight: lineHeights.display,
    letterSpacing: -0.9,
    marginTop: spacing.xs,
  },

  pulseRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'stretch',
  },
  pulseCard: { flex: 1 },
  pulseContent: {
    gap: 7,
    flexGrow: 1,
  },
  pulseValue: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.display,
    lineHeight: lineHeights.display,
    letterSpacing: -0.5,
  },

  activityList: { marginTop: spacing.xs },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 48,
  },
  activityCode: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityCodeText: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
  },
  activityCopy: { flex: 1, gap: 1, minWidth: 0 },
  activityTime: {
    maxWidth: 72,
    textAlign: 'right',
    flexShrink: 0,
  },
});
