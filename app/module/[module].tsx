import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Briefcase from 'lucide-react-native/dist/esm/icons/briefcase.mjs';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap.mjs';
import ListChecks from 'lucide-react-native/dist/esm/icons/list-checks.mjs';
import Wallet from 'lucide-react-native/dist/esm/icons/wallet.mjs';
import Workflow from 'lucide-react-native/dist/esm/icons/workflow.mjs';
import Zap from 'lucide-react-native/dist/esm/icons/zap.mjs';

import {
  GlassDivider,
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassTransitionContainer,
  LiquidGlassCard,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import {
  AUTOMATION,
  CAREER,
  FINANCE,
  MODULE_BY_ID,
  PRODUCTIVITY,
  STUDY,
  formatCurrency,
  isModuleId,
  type ModuleId,
} from '@/data/mock-data';
import { AutomationModuleScreen } from '@/components/automation/AutomationModuleScreen';
import { CareerModuleScreen } from '@/components/career/CareerModuleScreen';
import { FinanceModuleScreen } from '@/components/finance/FinanceModuleScreen';
import { ProductivityModuleScreen } from '@/components/productivity/ProductivityModuleScreen';
import { StudyModuleScreen } from '@/components/study/StudyModuleScreen';
import { WorkspaceModuleScreen } from '@/components/workspace/WorkspaceModuleScreen';
import { getTaskCounts, useWorkspaceStore } from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type PreviewModuleId = Exclude<ModuleId, 'assistant' | 'workspace'>;
type IconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

interface SummaryStat {
  label: string;
  value: string;
}

interface PreviewRow {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
}

interface ModulePreview {
  sectionTitle: string;
  stats: SummaryStat[];
  rows: PreviewRow[];
}

const MODULE_ICONS: Record<PreviewModuleId, IconComponent> = {
  finance: Wallet,
  productivity: ListChecks,
  study: GraduationCap,
  career: Briefcase,
  automation: Workflow,
};

const QUICK_LABEL: Record<string, string> = {
  'new-task': 'New task',
  'new-expense': 'New expense',
  'new-study-block': 'New study block',
  upload: 'Upload document',
};

function buildPreview(moduleId: PreviewModuleId, openTasks: number, doneTasks: number): ModulePreview {
  switch (moduleId) {
    case 'finance':
      return {
        sectionTitle: 'Recent transactions',
        stats: [
          { label: 'Net balance', value: formatCurrency(FINANCE.totalBalance, { decimals: true }) },
          { label: 'Income', value: `+${formatCurrency(FINANCE.monthlyIncome)}` },
          { label: 'Nov budget', value: `${formatCurrency(FINANCE.budgetSpent)} / ${formatCurrency(FINANCE.budgetTotal)}` },
        ],
        rows: FINANCE.transactions.slice(0, 4).map((transaction) => ({
          id: transaction.id,
          title: transaction.title,
          subtitle: `${transaction.category} · ${transaction.dateLabel}`,
          meta: `${transaction.type === 'income' ? '+' : '-'}${formatCurrency(transaction.amount, {
            decimals: true,
          })}`,
        })),
      };
    case 'productivity':
      return {
        sectionTitle: 'Priority tasks',
        stats: [
          { label: 'Tasks open', value: String(openTasks) },
          { label: 'Completed', value: String(doneTasks) },
          { label: 'Reminders', value: String(PRODUCTIVITY.reminders.length) },
        ],
        rows: PRODUCTIVITY.tasks.slice(0, 4).map((task) => ({
          id: task.id,
          title: task.title,
          subtitle: `${task.dueLabel} · ${task.time}`,
          meta: task.priority,
        })),
      };
    case 'study':
      return {
        sectionTitle: 'Course roster',
        stats: [
          { label: 'Term GPA', value: STUDY.gpa.toFixed(2) },
          { label: 'Courses', value: String(STUDY.courses.length) },
          { label: 'Next exam', value: `${STUDY.exams[0]?.daysAway ?? 0}d` },
        ],
        rows: STUDY.courses.map((course) => ({
          id: course.code,
          title: `${course.code} — ${course.title}`,
          subtitle: `${course.credits} credits · ${course.schedule}`,
          meta: course.grade,
        })),
      };
    case 'career':
      return {
        sectionTitle: 'Application pipeline',
        stats: [
          { label: 'Goal progress', value: `${Math.round(CAREER.goalProgress * 100)}%` },
          { label: 'Applications', value: String(CAREER.applications.length) },
          { label: 'Skills tracked', value: String(CAREER.skills.length) },
        ],
        rows: CAREER.applications.map((application) => ({
          id: application.id,
          title: `${application.role}`,
          subtitle: `${application.company} · ${application.updatedLabel}`,
          meta: application.status,
        })),
      };
    case 'automation':
      return {
        sectionTitle: 'Workflow rules',
        stats: [
          {
            label: 'Active rules',
            value: String(AUTOMATION.workflows.filter((workflow) => workflow.enabled).length),
          },
          { label: 'Workflows', value: String(AUTOMATION.workflows.length) },
          { label: 'Templates', value: String(AUTOMATION.templates.length) },
        ],
        rows: AUTOMATION.workflows.map((workflow) => ({
          id: workflow.id,
          title: workflow.name,
          subtitle: `${workflow.trigger} → ${workflow.action}`,
          meta: workflow.enabled ? 'Active' : 'Paused',
        })),
      };
  }
}

export default function ModulePreviewScreen() {
  const { colors, glass, isDark } = useTheme();
  const params = useLocalSearchParams<{
    module?: string;
    quick?: string;
    focus?: string;
    course?: string;
  }>();
  const taskOverrides = useWorkspaceStore((state) => state.taskOverrides);

  const rawModule = Array.isArray(params.module) ? params.module[0] : params.module;
  const quick = Array.isArray(params.quick) ? params.quick[0] : params.quick;
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const course = Array.isArray(params.course) ? params.course[0] : params.course;

  const taskCounts = useMemo(() => getTaskCounts(taskOverrides), [taskOverrides]);

  if (rawModule === 'assistant') {
    return <Redirect href="/assistant" />;
  }

  if (rawModule === 'finance') {
    return (
      <GlassTransitionContainer transitionKey="finance">
        <FinanceModuleScreen />
      </GlassTransitionContainer>
    );
  }

  if (rawModule === 'productivity') {
    return (
      <GlassTransitionContainer transitionKey="productivity">
        <ProductivityModuleScreen />
      </GlassTransitionContainer>
    );
  }

  if (rawModule === 'study') {
    return (
      <GlassTransitionContainer transitionKey="study">
        <StudyModuleScreen />
      </GlassTransitionContainer>
    );
  }

  if (rawModule === 'career') {
    return (
      <GlassTransitionContainer transitionKey="career">
        <CareerModuleScreen />
      </GlassTransitionContainer>
    );
  }

  if (rawModule === 'automation') {
    return (
      <GlassTransitionContainer transitionKey="automation">
        <AutomationModuleScreen />
      </GlassTransitionContainer>
    );
  }

  if (!isModuleId(rawModule) || rawModule === 'assistant') {
    return (
      <Screen bottomInset={spacing.xl}>
        <View style={styles.topBar}>
          <GlassIconButton
            accessibilityLabel="Go back"
            onPress={() => safeBack('/(tabs)/modules')}
            icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
          />
          <Text style={[type.titleLarge, { color: colors.onSurface }]}>Module not found</Text>
        </View>
        <LiquidGlassCard padding={spacing.lg} contentStyle={styles.missingContent}>
          <Text style={[type.bodyMedium, { color: colors.mutedText }]}>
            That module is not part of this workspace. Return to the Modules Hub to pick one of
            the seven connected surfaces.
          </Text>
          <GlassOutlinedButton
            label="Open Modules Hub"
            onPress={() => router.replace('/(tabs)/modules')}
            fullWidth
          />
        </LiquidGlassCard>
      </Screen>
    );
  }

  if (rawModule === 'workspace') {
    return (
      <GlassTransitionContainer transitionKey="workspace">
        <WorkspaceModuleScreen />
      </GlassTransitionContainer>
    );
  }

  const module = MODULE_BY_ID[rawModule];
  const Icon = MODULE_ICONS[rawModule];
  const preview = buildPreview(rawModule, taskCounts.open, taskCounts.done);

  const shortcutBits = [
    quick ? `Quick action · ${QUICK_LABEL[quick] ?? quick}` : null,
    focus ? `Focus · ${focus}` : null,
    course ? `Course · ${course}` : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.topBar}>
        <GlassIconButton
          accessibilityLabel="Go back"
          onPress={() => safeBack('/(tabs)/modules')}
          icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
        />
        <View style={styles.topBarCopy}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>
            {module.code} · {module.name.toUpperCase()}
          </Text>
          <Text style={[type.headlineLarge, { color: colors.onSurface }]} numberOfLines={1}>
            {module.fullName}
          </Text>
        </View>
        <GlassPillBadge label="CONNECTED" tone="success" />
      </View>

      <View style={styles.introRow}>
        <View
          style={[
            styles.introIcon,
            {
              backgroundColor: colors.primaryContainer,
              borderColor: colors.borderSubtle,
            },
          ]}
        >
          <Icon size={22} color={colors.primary} strokeWidth={2.1} />
        </View>
        <Text style={[type.bodyMedium, styles.introText, { color: colors.mutedText }]}>
          {module.description}. This workspace is connected to the canonical local seed.
        </Text>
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
          <View style={styles.shortcutRow}>
            <View
              style={[
                styles.shortcutIcon,
                { backgroundColor: withAlpha(colors.primary, isDark ? 0.22 : 0.12) },
              ]}
            >
              <Zap size={16} color={colors.primary} strokeWidth={2.1} />
            </View>
            <View style={styles.shortcutCopy}>
              <Text style={[styles.shortcutEyebrow, { color: colors.primary }]}>
                SHORTCUT RECEIVED
              </Text>
              <Text style={[type.bodySmall, { color: colors.onSurface }]}>
                {shortcutBits.join('  ·  ')}
              </Text>
            </View>
          </View>
        </LiquidGlassCard>
      ) : null}

      <View style={styles.statsRow}>
        {preview.stats.map((stat) => (
          <LiquidGlassCard key={stat.label} padding={14} radius={radii.medium} style={styles.statCard}>
            <View style={styles.statContent}>
              <Text style={[type.labelSmall, { color: colors.mutedText }]} numberOfLines={1}>
                {stat.label}
              </Text>
              <Text
                style={[styles.statValue, { color: colors.onSurface }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {stat.value}
              </Text>
            </View>
          </LiquidGlassCard>
        ))}
      </View>

      <LiquidGlassCard padding={spacing.lg} radius={radii.large}>
        <View style={styles.sectionHeader}>
          <Text style={[type.titleLarge, { color: colors.onSurface }]}>
            {preview.sectionTitle}
          </Text>
          <GlassPillBadge label="LOCAL SEED" tone="accent" />
        </View>
        <View style={styles.rowsList}>
          {preview.rows.map((row, index) => (
            <React.Fragment key={row.id}>
              {index > 0 ? <GlassDivider style={styles.rowDivider} /> : null}
              <View style={styles.previewRow}>
                <View style={styles.previewRowCopy}>
                  <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={1}>
                    {row.title}
                  </Text>
                  <Text
                    style={[type.bodySmall, { color: colors.mutedText }]}
                    numberOfLines={2}
                  >
                    {row.subtitle}
                  </Text>
                </View>
                <Text style={[type.labelSmall, styles.previewMeta, { color: colors.primary }]}>
                  {row.meta}
                </Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      </LiquidGlassCard>

      <LiquidGlassCard
        padding={spacing.md}
        radius={radii.medium}
        style={{
          borderColor: glass.border,
          backgroundColor: withAlpha(colors.primary, isDark ? 0.08 : 0.04),
        }}
      >
        <Text style={[type.bodySmall, { color: colors.mutedText }]}>
          This is the connected module preview. Full tabs, forms, filters and charts for{' '}
          {module.fullName} arrive in its dedicated module UI batch.
        </Text>
      </LiquidGlassCard>

      <GlassOutlinedButton
        label="Back to Modules Hub"
        onPress={() => safeBack('/(tabs)/modules')}
        icon={<ArrowLeft size={17} color={colors.onSurface} strokeWidth={2} />}
        fullWidth
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  topBarCopy: { flex: 1, gap: 1, minWidth: 0 },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.3,
  },
  introRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  introIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introText: { flex: 1 },

  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  shortcutIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutCopy: { flex: 1, gap: 1 },
  shortcutEyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.2,
  },

  statsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'stretch',
  },
  statCard: { flex: 1 },
  statContent: { gap: 4, minHeight: 46, justifyContent: 'center' },
  statValue: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
    letterSpacing: -0.25,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  rowsList: { marginTop: 2 },
  rowDivider: { marginVertical: spacing.xs + 2 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
  },
  previewRowCopy: { flex: 1, gap: 1, minWidth: 0 },
  previewMeta: { maxWidth: 92, textAlign: 'right' },

  missingContent: { gap: spacing.md },
});
