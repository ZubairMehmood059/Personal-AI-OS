import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import AlertCircle from 'lucide-react-native/dist/esm/icons/alert-circle.mjs';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Check from 'lucide-react-native/dist/esm/icons/check.mjs';
import CheckCircle2 from 'lucide-react-native/dist/esm/icons/check-circle-2.mjs';
import ChevronLeft from 'lucide-react-native/dist/esm/icons/chevron-left.mjs';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right.mjs';
import ChevronUp from 'lucide-react-native/dist/esm/icons/chevron-up.mjs';
import Eye from 'lucide-react-native/dist/esm/icons/eye.mjs';
import Pencil from 'lucide-react-native/dist/esm/icons/pencil.mjs';
import Play from 'lucide-react-native/dist/esm/icons/play.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';
import ShieldCheck from 'lucide-react-native/dist/esm/icons/shield-check.mjs';
import ShieldOff from 'lucide-react-native/dist/esm/icons/shield-off.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import Timer from 'lucide-react-native/dist/esm/icons/timer.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import Undo2 from 'lucide-react-native/dist/esm/icons/undo-2.mjs';
import Workflow from 'lucide-react-native/dist/esm/icons/workflow.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  GlassIconButton,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  GlassSegmentedControl,
  GlassTextField,
  LiquidGlassCard,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import { AUTOMATION, type AutomationTemplate } from '@/data/mock-data';
import {
  AUTOMATION_ACTIONS,
  AUTOMATION_CONDITIONS,
  AUTOMATION_TRIGGERS,
  AUTOMATION_UNDO_WINDOW_MS,
  formatCooldownDuration,
  formatPermissionLabel,
  getActionPermissions,
  getMissingPermissions,
  getPermissionMeta,
  getPendingUndoRecord,
  getTemplateBlueprint,
  getWorkflowImpactSummary,
  type AutomationLogEntry,
  type AutomationRule,
  type AutomationUndoRecord,
} from '@/lib/automation';
import { formatRelativeTime } from '@/lib/activity';
import {
  getAutomationSummary,
  useWorkspaceStore,
} from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'active' | 'templates' | 'builder' | 'history';

const TAB_OPTIONS: { value: Tab; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'templates', label: 'Templates' },
  { value: 'builder', label: 'Builder' },
  { value: 'history', label: 'History' },
];

const COOLDOWN_OPTIONS = [
  { value: 30, label: '30s' },
  { value: 120, label: '2m' },
  { value: 300, label: '5m' },
  { value: 600, label: '10m' },
] as const;

const BUILDER_STEPS = [
  { key: 'when', label: 'WHEN', hint: 'Choose the event that starts this rule.' },
  { key: 'if', label: 'IF', hint: 'Add the condition that must hold before acting.' },
  { key: 'then', label: 'THEN', hint: 'Pick the permitted action, then review its scopes.' },
] as const;

interface RunFeedback {
  workflowId?: string;
  tone: 'success' | 'error' | 'info';
  text: string;
  recordId?: string;
}

type IconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

function getInitialTab(value: string | undefined): Tab {
  if (value === 'templates' || value === 'builder' || value === 'history' || value === 'active') {
    return value;
  }
  return 'active';
}

export function AutomationModuleScreen() {
  const { colors, glass, isDark } = useTheme();
  const params = useLocalSearchParams<{ tab?: string; focus?: string }>();
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const rawFocus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const initialTab = getInitialTab(rawTab ?? rawFocus);

  const workflows = useWorkspaceStore((state) => state.automationWorkflows);
  const logs = useWorkspaceStore((state) => state.automationLogs);
  const undoRecords = useWorkspaceStore((state) => state.automationUndoRecords);
  const toggleAutomationWorkflow = useWorkspaceStore((state) => state.toggleAutomationWorkflow);
  const toggleAutomationPermission = useWorkspaceStore(
    (state) => state.toggleAutomationPermission,
  );
  const createAutomationWorkflow = useWorkspaceStore((state) => state.createAutomationWorkflow);
  const updateAutomationWorkflow = useWorkspaceStore((state) => state.updateAutomationWorkflow);
  const deleteAutomationWorkflow = useWorkspaceStore((state) => state.deleteAutomationWorkflow);
  const runAutomationWorkflow = useWorkspaceStore((state) => state.runAutomationWorkflow);
  const undoAutomationExecution = useWorkspaceStore((state) => state.undoAutomationExecution);

  const [tab, setTab] = useState<Tab>(initialTab);
  const [now, setNow] = useState(() => Date.now());
  const [expandedImpacts, setExpandedImpacts] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<RunFeedback | null>(null);

  // Builder draft state
  const [builderStep, setBuilderStep] = useState(0);
  const [draftName, setDraftName] = useState('');
  const [draftTrigger, setDraftTrigger] = useState<string>(AUTOMATION_TRIGGERS[0]);
  const [draftCondition, setDraftCondition] = useState<string>(AUTOMATION_CONDITIONS[0]);
  const [draftAction, setDraftAction] = useState<string>(AUTOMATION_ACTIONS[0]!.value);
  const [draftCooldown, setDraftCooldown] = useState<number>(120);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AutomationRule | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const summary = useMemo(() => getAutomationSummary({ automationWorkflows: workflows }), [
    workflows,
  ]);

  const pendingUndo = useMemo(() => getPendingUndoRecord(undoRecords, now), [undoRecords, now]);
  const pendingFeedbackRecord = useMemo(() => {
    if (!feedback?.recordId) return null;
    return (
      undoRecords.find(
        (record) =>
          record.id === feedback.recordId &&
          !record.undoneAt &&
          now - record.createdAt <= AUTOMATION_UNDO_WINDOW_MS,
      ) ?? null
    );
  }, [feedback, now, undoRecords]);

  const logCounts = useMemo(
    () => ({
      applied: logs.filter((log) => log.result === 'applied').length,
      skipped: logs.filter((log) => log.result === 'skipped').length,
      undone: logs.filter((log) => log.result === 'undone').length,
    }),
    [logs],
  );

  const handleToggleImpact = useCallback((workflowId: string) => {
    setExpandedImpacts((current) => ({ ...current, [workflowId]: !current[workflowId] }));
  }, []);

  const handleRun = useCallback(
    async (workflow: AutomationRule) => {
      const result = await runAutomationWorkflow(workflow.id);
      setFeedback({
        workflowId: workflow.id,
        tone: result.ok ? 'success' : 'error',
        text: result.message,
        recordId: result.recordId,
      });

    },
    [runAutomationWorkflow],
  );

  const handleUndo = useCallback(
    (record: AutomationUndoRecord) => {
      const result = undoAutomationExecution(record.id);
      setFeedback({
        workflowId: record.workflowId,
        tone: result.ok ? 'info' : 'error',
        text: result.message,
      });
    },
    [undoAutomationExecution],
  );

  const resetBuilder = useCallback(() => {
    setEditingWorkflowId(null);
    setBuilderStep(0);
    setDraftName('');
    setDraftTrigger(AUTOMATION_TRIGGERS[0]);
    setDraftCondition(AUTOMATION_CONDITIONS[0]);
    setDraftAction(AUTOMATION_ACTIONS[0]!.value);
    setDraftCooldown(120);
    setBuilderError(null);
  }, []);

  const openBuilder = useCallback(() => {
    resetBuilder();
    setFeedback(null);
    setTab('builder');
  }, [resetBuilder]);

  const openEditWorkflow = useCallback((workflow: AutomationRule) => {
    setEditingWorkflowId(workflow.id);
    setDraftName(workflow.name);
    setDraftTrigger(workflow.trigger);
    setDraftCondition(workflow.condition);
    setDraftAction(workflow.action);
    setDraftCooldown(workflow.cooldownSeconds || 120);
    setBuilderStep(0);
    setBuilderError(null);
    setFeedback({
      workflowId: workflow.id,
      tone: 'info',
      text: `Editing "${workflow.name}". Review WHEN, IF and THEN, then save changes.`,
    });
    setTab('builder');
  }, []);

  const confirmDeleteWorkflow = useCallback(() => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    if (!deleteAutomationWorkflow(target.id)) {
      setFeedback({
        workflowId: target.id,
        tone: 'error',
        text: 'That automation rule no longer exists.',
      });
      return;
    }
    if (editingWorkflowId === target.id) resetBuilder();
    setFeedback({
      workflowId: target.id,
      tone: 'info',
      text: `Deleted "${target.name}".`,
    });
  }, [deleteAutomationWorkflow, editingWorkflowId, pendingDelete, resetBuilder]);

  const applyTemplate = useCallback((template: AutomationTemplate) => {
    const blueprint = getTemplateBlueprint(template);
    setEditingWorkflowId(null);
    setDraftName(blueprint.name);
    setDraftTrigger(blueprint.trigger);
    setDraftCondition(blueprint.condition);
    setDraftAction(blueprint.action);
    setDraftCooldown(blueprint.cooldownSeconds);
    setBuilderStep(0);
    setBuilderError(null);
    setFeedback({
      tone: 'info',
      text: `Loaded â€œ${template.name}â€ into the 3-step Builder. Review WHEN, IF and THEN, then create the rule.`,
    });
    setTab('builder');
  }, []);

  const handleBuilderNext = useCallback(() => {
    if (builderStep === 0) {
      const trimmed = draftName.trim();
      if (!trimmed) {
        setBuilderError('Give your automation a name before continuing.');
        return;
      }
      if (
        workflows.some(
          (workflow) =>
            workflow.id !== editingWorkflowId &&
            workflow.name.toLowerCase() === trimmed.toLowerCase(),
        )
      ) {
        setBuilderError('A rule with this name already exists. Choose a unique name.');
        return;
      }
      setBuilderError(null);
      setBuilderStep(1);
      return;
    }
    if (builderStep === 1) {
      setBuilderError(null);
      setBuilderStep(2);
      return;
    }

    if (editingWorkflowId) {
      const updated = updateAutomationWorkflow(editingWorkflowId, {
        name: draftName,
        trigger: draftTrigger,
        condition: draftCondition,
        action: draftAction,
        cooldownSeconds: draftCooldown,
      });
      if (!updated) {
        setBuilderError('Could not update this rule. Check the name and try again.');
        return;
      }
      setFeedback({
        workflowId: updated.id,
        tone: 'success',
        text: `Updated \u201c${updated.name}\u201d.`,
      });
      resetBuilder();
      setTab('active');
      return;
    }
    const created = createAutomationWorkflow({
      name: draftName,
      trigger: draftTrigger,
      condition: draftCondition,
      action: draftAction,
      cooldownSeconds: draftCooldown,
    });
    if (!created) {
      setBuilderError('Could not create this rule. Check the name and try again.');
      return;
    }
    setFeedback({
      workflowId: created.id,
      tone: 'success',
      text: `Created â€œ${created.name}â€. Toggle its scopes to test the Zero-Trust guard, then run it.`,
    });
    resetBuilder();
    setTab('active');
  }, [
    builderStep,
    createAutomationWorkflow,
    draftAction,
    draftCooldown,
    draftCondition,
    draftName,
    draftTrigger,
    editingWorkflowId,
    resetBuilder,
    updateAutomationWorkflow,
    workflows,
  ]);

  const bannerTone = feedback?.tone ?? 'info';
  const bannerRecord = feedback ? pendingFeedbackRecord : pendingUndo;
  const bannerText = feedback
    ? feedback.text
    : pendingUndo
      ? `Undo available Â· ${pendingUndo.workflowName}: ${pendingUndo.summary}`
      : null;
  const bannerColor =
    bannerTone === 'error'
      ? colors.error
      : bannerTone === 'success'
        ? colors.success
        : colors.primary;
  const BannerIcon: IconComponent =
    bannerTone === 'error' ? AlertCircle : bannerTone === 'success' ? CheckCircle2 : Undo2;

  const draftPermissions = useMemo(() => getActionPermissions(draftAction), [draftAction]);
  const draftImpact = useMemo(
    () =>
      getWorkflowImpactSummary({
        name: draftName.trim() || 'This rule',
        action: draftAction,
      }),
    [draftAction, draftName],
  );

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.header}>
        <GlassIconButton
          accessibilityLabel="Go back"
          onPress={() => safeBack('/(tabs)/modules')}
          size={44}
          icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
        />
        <View style={styles.headerCopy}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>M7 Â· AUTOMATION</Text>
          <Text
            style={[type.headlineLarge, { color: colors.onSurface }]}
            numberOfLines={2}
          >
            Automation Engine
          </Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>
            Module 7 Â· Permitted Agent
          </Text>
        </View>
        <GlassIconButton
          accessibilityLabel="Create automation rule"
          onPress={openBuilder}
          size={44}
          icon={<Plus size={19} color={colors.primary} strokeWidth={2.2} />}
        />
      </View>

      <GlassSegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />

      {bannerText ? (
        <View
          style={[
            styles.banner,
            {
              borderColor: withAlpha(bannerColor, 0.36),
              backgroundColor: withAlpha(bannerColor, isDark ? 0.16 : 0.08),
            },
          ]}
          accessibilityLiveRegion="polite"
        >
          <BannerIcon size={17} color={bannerColor} strokeWidth={2.1} />
          <Text style={[type.bodySmall, styles.bannerText, { color: colors.onSurface }]}>
            {bannerText}
          </Text>
          {bannerRecord ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Undo ${bannerRecord.workflowName}`}
              onPress={() => handleUndo(bannerRecord)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.bannerUndo,
                {
                  borderColor: withAlpha(colors.primary, 0.45),
                  backgroundColor: withAlpha(colors.primary, isDark ? 0.18 : 0.1),
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <Undo2 size={13} color={colors.primary} strokeWidth={2.2} />
              <Text style={[type.labelSmall, { color: colors.primary }]}>Undo</Text>
            </Pressable>
          ) : null}
          {feedback ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss message"
              onPress={() => setFeedback(null)}
              hitSlop={8}
              style={({ pressed }) => [pressed && { opacity: 0.6 }]}
            >
              <X size={15} color={colors.mutedText} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {tab === 'active' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCopy}>
                <Text style={[type.headlineMedium, { color: colors.onSurface }]}>
                  {summary.active} Active Rule{summary.active === 1 ? '' : 's'}
                </Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  Toggle scopes below to test the Zero-Trust guard
                </Text>
              </View>
              <GlassPillBadge
                label="ZERO-TRUST"
                tone="accent"
                icon={<ShieldCheck size={12} color={colors.primary} strokeWidth={2.2} />}
              />
            </View>
          </LiquidGlassCard>

          {workflows.length === 0 ? (
            <LiquidGlassCard padding={spacing.lg} contentStyle={styles.emptyContent}>
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
                ]}
              >
                <Workflow size={22} color={colors.primary} strokeWidth={2.1} />
              </View>
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>No rules yet</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText, textAlign: 'center' }]}>
                Build your first zero-trust workflow with WHEN, IF and THEN steps.
              </Text>
              <GlassOutlinedButton label="Open Builder" onPress={openBuilder} fullWidth />
            </LiquidGlassCard>
          ) : (
            <View style={styles.list}>
              {workflows.map((workflow) => (
                <RuleCard
                  key={workflow.id}
                  workflow={workflow}
                  now={now}
                  expanded={Boolean(expandedImpacts[workflow.id])}
                  onToggleImpact={handleToggleImpact}
                  onToggleEnabled={toggleAutomationWorkflow}
                  onTogglePermission={toggleAutomationPermission}
                  onEdit={openEditWorkflow}
                  onRequestDelete={setPendingDelete}
                  onRun={handleRun}
                  onUndo={handleUndo}
                  feedback={feedback}
                  pendingFeedbackRecord={pendingFeedbackRecord}
                />
              ))}
            </View>
          )}

          <View
            style={[
              styles.localNote,
              {
                borderColor: glass.border,
                backgroundColor: withAlpha(colors.primary, isDark ? 0.08 : 0.04),
              },
            ]}
          >
            <ShieldCheck size={15} color={colors.primary} strokeWidth={2.1} />
            <Text style={[type.bodySmall, styles.localNoteText, { color: colors.mutedText }]}>
              Runs are recorded on the backend for audit/history. No external action executor is configured, so no module side effects are applied.
            </Text>
          </View>
        </View>
      ) : null}

      {tab === 'templates' ? (
        <View style={styles.section}>
          <View style={styles.sectionIntro}>
            <Text style={[styles.sectionEyebrow, { color: colors.primary }]}>
              STARTER TEMPLATES
            </Text>
            <Text style={[type.titleLarge, { color: colors.onSurface }]}>
              Start from a proven workflow
            </Text>
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              Each template opens in the 3-step Builder so you can review its logic and permission
              scopes before creating it.
            </Text>
          </View>

          <View style={styles.list}>
            {AUTOMATION.templates.map((template) => (
              <TemplateCard key={template.id} template={template} onUse={applyTemplate} />
            ))}
          </View>
        </View>
      ) : null}

      {tab === 'builder' ? (
        <View style={styles.section}>
          <View
            style={[
              styles.stepTrack,
              { backgroundColor: colors.segmentedTrack, borderColor: glass.border },
            ]}
            accessibilityRole="tablist"
          >
            {BUILDER_STEPS.map((step, index) => {
              const selected = index === builderStep;
              const complete = index < builderStep;
              return (
                <Pressable
                  key={step.key}
                  onPress={() => {
                    setBuilderError(null);
                    setBuilderStep(index);
                  }}
                  accessibilityRole="tab"
                  accessibilityLabel={`Step ${index + 1}: ${step.label}`}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.stepItem,
                    selected && {
                      backgroundColor: glass.fillElevated,
                      borderColor: withAlpha(colors.primary, 0.42),
                    },
                    pressed && !selected && { opacity: 0.75 },
                  ]}
                >
                  <Text
                    style={[
                      styles.stepNumber,
                      { color: selected || complete ? colors.primary : colors.mutedText },
                    ]}
                  >
                    {complete ? 'DONE' : `STEP ${index + 1}`}
                  </Text>
                  <Text
                    style={[
                      type.titleSmall,
                      { color: selected ? colors.onSurface : colors.mutedText },
                    ]}
                    numberOfLines={1}
                  >
                    {step.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.builderCard}>
            <View style={styles.builderHeading}>
              <View
                style={[
                  styles.builderIcon,
                  { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
                ]}
              >
                <Workflow size={20} color={colors.primary} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={[styles.sectionEyebrow, { color: colors.primary }]}>
                  {`STEP ${builderStep + 1} OF 3 Â· ${BUILDER_STEPS[builderStep]!.label}`}
                </Text>
                <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                  Visual Rule Builder
                </Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {BUILDER_STEPS[builderStep]!.hint}
                </Text>
              </View>
            </View>

            {builderStep === 0 ? (
              <View style={styles.builderStepContent}>
                <GlassTextField
                  label="Rule name"
                  value={draftName}
                  onChangeText={(value) => {
                    setDraftName(value);
                    if (builderError) setBuilderError(null);
                  }}
                  placeholder="e.g. Assignment Deadline Guard"
                  autoCapitalize="words"
                  maxLength={48}
                />
                <Text style={[styles.fieldLabel, { color: colors.mutedText }]}>
                  WHEN does this rule run?
                </Text>
                <View style={styles.optionList}>
                  {AUTOMATION_TRIGGERS.map((option) => (
                    <BuilderOption
                      key={option}
                      label={option}
                      selected={draftTrigger === option}
                      onPress={() => setDraftTrigger(option)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {builderStep === 1 ? (
              <View style={styles.builderStepContent}>
                <View
                  style={[
                    styles.builderReviewMini,
                    {
                      borderColor: withAlpha(colors.primary, 0.28),
                      backgroundColor: withAlpha(colors.primary, isDark ? 0.1 : 0.05),
                    },
                  ]}
                >
                  <Text style={[styles.miniLabel, { color: colors.primary }]}>WHEN</Text>
                  <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]}>
                    {draftTrigger}
                  </Text>
                </View>
                <Text style={[styles.fieldLabel, { color: colors.mutedText }]}>
                  IF which condition must be true?
                </Text>
                <View style={styles.optionList}>
                  {AUTOMATION_CONDITIONS.map((option) => (
                    <BuilderOption
                      key={option}
                      label={option}
                      selected={draftCondition === option}
                      onPress={() => setDraftCondition(option)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {builderStep === 2 ? (
              <View style={styles.builderStepContent}>
                <View style={styles.miniStack}>
                  <View
                    style={[
                      styles.builderReviewMini,
                      {
                        borderColor: withAlpha(colors.primary, 0.28),
                        backgroundColor: withAlpha(colors.primary, isDark ? 0.1 : 0.05),
                      },
                    ]}
                  >
                    <Text style={[styles.miniLabel, { color: colors.primary }]}>WHEN</Text>
                    <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]}>
                      {draftTrigger}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.builderReviewMini,
                      {
                        borderColor: withAlpha(colors.warning, 0.3),
                        backgroundColor: withAlpha(colors.warning, isDark ? 0.12 : 0.07),
                      },
                    ]}
                  >
                    <Text style={[styles.miniLabel, { color: colors.warning }]}>IF</Text>
                    <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]}>
                      {draftCondition}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.mutedText }]}>
                  THEN which action should run?
                </Text>
                <View style={styles.optionList}>
                  {AUTOMATION_ACTIONS.map((option) => {
                    const permissionLabels = option.permissions
                      .map((permission) => getPermissionMeta(permission).label)
                      .join(' Â· ');
                    return (
                      <BuilderOption
                        key={option.value}
                        label={option.value}
                        subtitle={`Requires ${permissionLabels}`}
                        selected={draftAction === option.value}
                        onPress={() => setDraftAction(option.value)}
                      />
                    );
                  })}
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: colors.mutedText }]}>
                    Cooldown between runs
                  </Text>
                  <View style={styles.cooldownRow}>
                    {COOLDOWN_OPTIONS.map((option) => {
                      const selected = draftCooldown === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          onPress={() => setDraftCooldown(option.value)}
                          accessibilityRole="button"
                          accessibilityLabel={`Cooldown ${option.label}`}
                          accessibilityState={{ selected }}
                          style={({ pressed }) => [
                            styles.cooldownChip,
                            {
                              borderColor: selected
                                ? withAlpha(colors.primary, 0.5)
                                : glass.border,
                              backgroundColor: selected
                                ? withAlpha(colors.primary, isDark ? 0.18 : 0.09)
                                : glass.fill,
                              opacity: pressed ? 0.75 : 1,
                            },
                          ]}
                        >
                          <Timer
                            size={13}
                            color={selected ? colors.primary : colors.mutedText}
                            strokeWidth={2}
                          />
                          <Text
                            style={[
                              type.labelMedium,
                              { color: selected ? colors.primary : colors.mutedText },
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View
                  style={[
                    styles.impactPanel,
                    {
                      borderColor: withAlpha(colors.primary, 0.24),
                      backgroundColor: withAlpha(colors.primary, isDark ? 0.1 : 0.05),
                    },
                  ]}
                >
                  <Text style={[styles.miniLabel, { color: colors.primary }]}>
                    ACTION IMPACT
                  </Text>
                  {draftImpact.map((line, index) => (
                    <View key={`${line}-${index}`} style={styles.impactBulletRow}>
                      <View style={[styles.bulletDot, { backgroundColor: colors.primary }]} />
                      <Text style={[type.bodySmall, styles.impactBulletText, { color: colors.onSurface }]}>
                        {line}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: colors.mutedText }]}>
                    Permission scopes that will be granted
                  </Text>
                  <View style={styles.scopeWrap}>
                    {draftPermissions.map((permission) => (
                      <View
                        key={permission}
                        style={[
                          styles.scopeChip,
                          {
                            borderColor: withAlpha(colors.success, 0.4),
                            backgroundColor: withAlpha(colors.success, isDark ? 0.14 : 0.09),
                          },
                        ]}
                      >
                        <ShieldCheck size={15} color={colors.success} strokeWidth={2.1} />
                        <Text style={[type.labelMedium, { color: colors.success }]}>
                          {formatPermissionLabel(permission)}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                    You can revoke any scope from the Active tab after creating the rule.
                  </Text>
                </View>
              </View>
            ) : null}

            {builderError ? (
              <View
                style={[
                  styles.inlineError,
                  {
                    borderColor: withAlpha(colors.error, 0.36),
                    backgroundColor: withAlpha(colors.error, isDark ? 0.16 : 0.08),
                  },
                ]}
                accessibilityLiveRegion="polite"
              >
                <AlertCircle size={15} color={colors.error} strokeWidth={2.1} />
                <Text style={[type.bodySmall, { color: colors.error, flex: 1 }]}>
                  {builderError}
                </Text>
              </View>
            ) : null}

            <View style={styles.builderFooter}>
              {builderStep > 0 ? (
                <GlassOutlinedButton
                  label="Back"
                  onPress={() => {
                    setBuilderError(null);
                    setBuilderStep((step) => Math.max(0, step - 1));
                  }}
                  icon={<ChevronLeft size={17} color={colors.onSurface} strokeWidth={2} />}
                  style={styles.footerButton}
                />
              ) : null}
              <GlassPrimaryButton
                label={
                  builderStep < 2 ? 'Next' : editingWorkflowId ? 'Save Changes' : 'Create Rule'
                }
                onPress={handleBuilderNext}
                icon={
                  builderStep < 2 ? (
                    <ChevronRight size={17} color={colors.onPrimary} strokeWidth={2.2} />
                  ) : (
                    <Check size={17} color={colors.onPrimary} strokeWidth={2.4} />
                  )
                }
                style={styles.footerButton}
              />
            </View>
          </LiquidGlassCard>

          <Pressable
            onPress={() => {
              resetBuilder();
              setFeedback(null);
            }}
            accessibilityRole="button"
            accessibilityLabel="Reset builder draft"
            hitSlop={8}
            style={({ pressed }) => [styles.resetRow, pressed && { opacity: 0.65 }]}
          >
            <X size={13} color={colors.mutedText} strokeWidth={2} />
            <Text style={[type.labelMedium, { color: colors.mutedText }]}>
              Reset builder draft
            </Text>
          </Pressable>
        </View>
      ) : null}

      {tab === 'history' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
            <View style={styles.historyStatsRow}>
              <HistoryStat label="Applied" value={logCounts.applied} color={colors.success} />
              <View style={[styles.historyStatDivider, { backgroundColor: glass.border }]} />
              <HistoryStat label="Skipped" value={logCounts.skipped} color={colors.warning} />
              <View style={[styles.historyStatDivider, { backgroundColor: glass.border }]} />
              <HistoryStat label="Undone" value={logCounts.undone} color={colors.mutedText} />
            </View>
          </LiquidGlassCard>

          <View style={styles.sectionHead}>
            <Text style={[type.titleMedium, { color: colors.onSurface }]}>Execution History</Text>
            <GlassPillBadge
              label={`${logs.length} EVENT${logs.length === 1 ? '' : 'S'}`}
              tone="accent"
            />
          </View>

          {logs.length === 0 ? (
            <LiquidGlassCard padding={spacing.lg} contentStyle={styles.emptyContent}>
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
                ]}
              >
                <Workflow size={22} color={colors.primary} strokeWidth={2.1} />
              </View>
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>No executions yet</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText, textAlign: 'center' }]}>
                Run a permitted rule from Active and its execution log will appear here.
              </Text>
              <GlassOutlinedButton
                label="Open Active rules"
                onPress={() => setTab('active')}
                fullWidth
              />
            </LiquidGlassCard>
          ) : (
            <View style={styles.list}>
              {logs.map((log) => (
                <LogCard key={log.id} log={log} now={now} />
              ))}
            </View>
          )}
        </View>
      ) : null}

      <Modal
        visible={Boolean(pendingDelete)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDelete(null)}
      >
        <View style={styles.confirmRoot}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPendingDelete(null)}
            accessibilityRole="button"
            accessibilityLabel="Close delete rule confirmation"
          />
          <View style={styles.confirmPanel}>
            <LiquidGlassCard padding={spacing.lg} radius={radii.large} elevated>
              <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                Delete automation rule?
              </Text>
              <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: spacing.xs }]}>
                {pendingDelete
                  ? `"${pendingDelete.name}" will be removed from your account. Execution history is kept.`
                  : ''}
              </Text>
              <View style={styles.confirmActions}>
                <GlassOutlinedButton
                  label="Cancel"
                  onPress={() => setPendingDelete(null)}
                  style={styles.footerButton}
                />
                <GlassPrimaryButton
                  label="Delete rule"
                  onPress={confirmDeleteWorkflow}
                  style={styles.footerButton}
                />
              </View>
            </LiquidGlassCard>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function RuleCard({
  workflow,
  now,
  expanded,
  onToggleImpact,
  onToggleEnabled,
  onTogglePermission,
  onEdit,
  onRequestDelete,
  onRun,
  onUndo,
  feedback,
  pendingFeedbackRecord,
}: {
  workflow: AutomationRule;
  now: number;
  expanded: boolean;
  onToggleImpact: (workflowId: string) => void;
  onToggleEnabled: (workflowId: string) => void;
  onTogglePermission: (workflowId: string, permissionId: string) => void;
  onEdit: (workflow: AutomationRule) => void;
  onRequestDelete: (workflow: AutomationRule) => void;
  onRun: (workflow: AutomationRule) => void;
  onUndo: (record: AutomationUndoRecord) => void;
  feedback: RunFeedback | null;
  pendingFeedbackRecord: AutomationUndoRecord | null;
}) {
  const { colors, glass, isDark } = useTheme();
  const missing = getMissingPermissions(workflow);
  const impact = getWorkflowImpactSummary(workflow);
  const statusColor = !workflow.enabled
    ? colors.mutedText
    : missing.length > 0
      ? colors.warning
      : colors.primary;
  const statusLabel = !workflow.enabled
    ? 'Paused Â· Not running'
    : missing.length > 0
      ? `Enabled Â· ${missing.length} scope${missing.length === 1 ? '' : 's'} missing`
      : workflow.lastRunAt != null
        ? `Last run Â· ${formatRelativeTime(workflow.lastRunAt, now)}`
        : 'Ready Â· Never run';

  const cooldownRemaining =
    workflow.lastRunAt != null && workflow.cooldownSeconds > 0
      ? Math.max(0, Math.ceil((workflow.lastRunAt + workflow.cooldownSeconds * 1000 - now) / 1000))
      : 0;

  const inlineFeedback = feedback && feedback.workflowId === workflow.id ? feedback : null;
  const inlineUndo =
    inlineFeedback?.recordId != null && pendingFeedbackRecord?.id === inlineFeedback.recordId
      ? pendingFeedbackRecord
      : null;
  const inlineFeedbackColor =
    inlineFeedback?.tone === 'error'
      ? colors.error
      : inlineFeedback?.tone === 'success'
        ? colors.success
        : colors.primary;

  return (
    <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.ruleCard}>
      <View style={styles.ruleHeader}>
        <View style={styles.ruleHeaderCopy}>
          <Text style={[type.titleLarge, { color: colors.onSurface }]} numberOfLines={2}>
            {workflow.name}
          </Text>
          <Text style={[type.labelSmall, { color: statusColor }]} numberOfLines={2}>
            {statusLabel}
          </Text>
        </View>
        <View style={styles.ruleHeaderActions}>
          <GlassIconButton
            accessibilityLabel={`Edit ${workflow.name}`}
            size={36}
            onPress={() => onEdit(workflow)}
            icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />}
          />
          <GlassIconButton
            accessibilityLabel={`Delete ${workflow.name}`}
            size={36}
            onPress={() => onRequestDelete(workflow)}
            icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />}
          />
        <Pressable
          onPress={() => onToggleEnabled(workflow.id)}
          accessibilityRole="switch"
          accessibilityLabel={`${workflow.enabled ? 'Pause' : 'Enable'} ${workflow.name}`}
          accessibilityState={{ checked: workflow.enabled }}
          style={styles.switchHit}
        >
          <View
            style={[
              styles.switchTrack,
              {
                backgroundColor: workflow.enabled
                  ? colors.primary
                  : withAlpha(colors.mutedText, 0.34),
                borderColor: workflow.enabled ? withAlpha(colors.primary, 0.6) : glass.border,
              },
            ]}
          >
            <View
              style={[
                styles.switchThumb,
                {
                  transform: [{ translateX: workflow.enabled ? 20 : 0 }],
                  backgroundColor: workflow.enabled ? colors.onPrimary : colors.surface,
                },
              ]}
            />
          </View>
        </Pressable>
        </View>
      </View>

      <View
        style={[
          styles.ruleLogic,
          {
            borderColor: glass.border,
            backgroundColor: withAlpha(colors.background, isDark ? 0.44 : 0.56),
          },
        ]}
      >
        <LogicRow label="WHEN" tone={colors.primary} text={workflow.trigger} />
        <LogicRow label="IF" tone={colors.warning} text={workflow.condition} />
        <LogicRow label="THEN" tone={colors.success} text={workflow.action} />
      </View>

      <View style={styles.scopeSection}>
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>
          Permission Scopes (Tap to Grant/Revoke)
        </Text>
        <View style={styles.scopeWrap}>
          {workflow.permissions.length === 0 ? (
            <Text style={[type.bodySmall, { color: colors.mutedText }]}>
              No permission scopes required.
            </Text>
          ) : (
            workflow.permissions.map((permission) => {
              const granted = workflow.grantedPermissions.includes(permission);
              const label = formatPermissionLabel(permission);
              const tone = granted ? colors.success : colors.error;
              return (
                <Pressable
                  key={permission}
                  onPress={() => onTogglePermission(workflow.id, permission)}
                  accessibilityRole="button"
                  accessibilityLabel={`${granted ? 'Revoke' : 'Grant'} permission ${label} for ${workflow.name}`}
                  accessibilityState={{ selected: granted }}
                  style={({ pressed }) => [
                    styles.scopeChip,
                    {
                      borderColor: withAlpha(tone, 0.42),
                      backgroundColor: withAlpha(tone, isDark ? 0.14 : 0.09),
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  {granted ? (
                    <ShieldCheck size={15} color={tone} strokeWidth={2.1} />
                  ) : (
                    <ShieldOff size={15} color={tone} strokeWidth={2.1} />
                  )}
                  <Text style={[type.labelMedium, { color: tone }]}>{label}</Text>
                </Pressable>
              );
            })
          )}
        </View>
      </View>

      <View style={styles.impactRow}>
        <Pressable
          onPress={() => onToggleImpact(workflow.id)}
          accessibilityRole="button"
          accessibilityLabel={`Preview action impact for ${workflow.name}`}
          accessibilityState={{ expanded }}
          style={({ pressed }) => [styles.impactToggle, pressed && { opacity: 0.65 }]}
        >
          {expanded ? (
            <ChevronUp size={15} color={colors.primary} strokeWidth={2.2} />
          ) : (
            <Eye size={15} color={colors.primary} strokeWidth={2.1} />
          )}
          <Text style={[styles.impactLabel, { color: colors.primary }]}>
            Preview Action Impact
          </Text>
        </Pressable>
        <View style={styles.cooldownMeta}>
          <Timer size={13} color={colors.mutedText} strokeWidth={2} />
          <Text style={[type.labelSmall, { color: colors.mutedText }]} numberOfLines={1}>
            {cooldownRemaining > 0
              ? `Cooldown Â· ready in ${formatCooldownDuration(cooldownRemaining)}`
              : `Cooldown Â· ${formatCooldownDuration(workflow.cooldownSeconds)}`}
          </Text>
        </View>
      </View>

      {expanded ? (
        <View
          style={[
            styles.impactPanel,
            {
              borderColor: withAlpha(colors.primary, 0.24),
              backgroundColor: withAlpha(colors.primary, isDark ? 0.1 : 0.05),
            },
          ]}
        >
          {impact.map((line, index) => (
            <View key={`${line}-${index}`} style={styles.impactBulletRow}>
              <View style={[styles.bulletDot, { backgroundColor: colors.primary }]} />
              <Text style={[type.bodySmall, styles.impactBulletText, { color: colors.onSurface }]}>
                {line}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {inlineFeedback ? (
        <View
          style={[
            styles.ruleFeedback,
            {
              borderColor: withAlpha(inlineFeedbackColor, 0.36),
              backgroundColor: withAlpha(inlineFeedbackColor, isDark ? 0.16 : 0.08),
            },
          ]}
          accessibilityLiveRegion="polite"
        >
          <Text style={[type.bodySmall, styles.ruleFeedbackText, { color: colors.onSurface }]}>
            {inlineFeedback.text}
          </Text>
          {inlineUndo ? (
            <Pressable
              onPress={() => onUndo(inlineUndo)}
              accessibilityRole="button"
              accessibilityLabel={`Undo ${workflow.name} run`}
              hitSlop={8}
              style={({ pressed }) => [
                styles.bannerUndo,
                {
                  borderColor: withAlpha(colors.primary, 0.45),
                  backgroundColor: withAlpha(colors.primary, isDark ? 0.18 : 0.1),
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <Undo2 size={13} color={colors.primary} strokeWidth={2.2} />
              <Text style={[type.labelSmall, { color: colors.primary }]}>Undo</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <GlassPrimaryButton
        label="Run (Record)"
        onPress={() => onRun(workflow)}
        icon={<Play size={15} color={colors.onPrimary} strokeWidth={2.2} />}
        fullWidth
      />
    </LiquidGlassCard>
  );
}

function LogicRow({
  label,
  tone,
  text,
}: {
  label: string;
  tone: string;
  text: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.logicRow}>
      <View
        style={[
          styles.logicPill,
          {
            borderColor: withAlpha(tone, 0.45),
            backgroundColor: withAlpha(tone, 0.14),
          },
        ]}
      >
        <Text style={[styles.logicPillText, { color: tone }]}>{label}</Text>
      </View>
      <Text style={[type.bodyMedium, styles.logicText, { color: colors.onSurface }]}>{text}</Text>
    </View>
  );
}

function BuilderOption({
  label,
  subtitle,
  selected,
  onPress,
}: {
  label: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, glass, isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Select ${label}`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.optionCard,
        {
          borderColor: selected ? withAlpha(colors.primary, 0.5) : glass.border,
          backgroundColor: selected
            ? withAlpha(colors.primary, isDark ? 0.16 : 0.08)
            : glass.fill,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.optionRadio,
          { borderColor: selected ? colors.primary : colors.mutedText },
        ]}
      >
        {selected ? <View style={[styles.optionDot, { backgroundColor: colors.primary }]} /> : null}
      </View>
      <View style={styles.optionCopy}>
        <Text
          style={[
            type.bodyMedium,
            {
              color: selected ? colors.onSurface : colors.mutedText,
              fontFamily: selected ? fontFamily.semibold : fontFamily.regular,
            },
          ]}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text style={[type.labelSmall, { color: colors.mutedText }]}>{subtitle}</Text>
        ) : null}
      </View>
      {selected ? <Check size={16} color={colors.primary} strokeWidth={2.3} /> : null}
    </Pressable>
  );
}

function TemplateCard({
  template,
  onUse,
}: {
  template: AutomationTemplate;
  onUse: (template: AutomationTemplate) => void;
}) {
  const { colors, glass, isDark } = useTheme();
  const blueprint = getTemplateBlueprint(template);
  const permissions = getActionPermissions(blueprint.action);

  return (
    <LiquidGlassCard padding={spacing.lg} radius={radii.large} contentStyle={styles.templateCard}>
      <View style={styles.templateHeader}>
        <View
          style={[
            styles.templateIcon,
            { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
          ]}
        >
          <Sparkles size={19} color={colors.primary} strokeWidth={2.1} />
        </View>
        <View style={styles.templateCopy}>
          <Text style={[type.titleLarge, { color: colors.onSurface }]}>{template.name}</Text>
          <Text style={[type.bodySmall, { color: colors.mutedText }]}>
            {template.description}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.ruleLogic,
          {
            borderColor: glass.border,
            backgroundColor: withAlpha(colors.background, isDark ? 0.44 : 0.56),
          },
        ]}
      >
        <LogicRow label="WHEN" tone={colors.primary} text={blueprint.trigger} />
        <LogicRow label="IF" tone={colors.warning} text={blueprint.condition} />
        <LogicRow label="THEN" tone={colors.success} text={blueprint.action} />
      </View>

      <View style={styles.templateMetaRow}>
        <GlassPillBadge
          label={`${permissions.length} SCOPE${permissions.length === 1 ? '' : 'S'}`}
          tone="accent"
        />
        <GlassPillBadge
          label={`COOLDOWN ${formatCooldownDuration(blueprint.cooldownSeconds).toUpperCase()}`}
          tone="default"
        />
      </View>

      <GlassOutlinedButton
        label="Use template"
        onPress={() => onUse(template)}
        icon={<Sparkles size={15} color={colors.primary} strokeWidth={2.1} />}
        fullWidth
      />
    </LiquidGlassCard>
  );
}

function HistoryStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={styles.historyStat}>
      <Text style={[type.monoMedium, { color }]}>{value}</Text>
      <Text style={[type.labelSmall, { color }]}>{label}</Text>
    </View>
  );
}

function LogCard({ log, now }: { log: AutomationLogEntry; now: number }) {
  const { colors, glass, isDark } = useTheme();
  const tone =
    log.result === 'applied'
      ? colors.success
      : log.result === 'skipped'
        ? colors.warning
        : colors.mutedText;
  const ResultIcon: IconComponent =
    log.result === 'applied'
      ? CheckCircle2
      : log.result === 'skipped'
        ? AlertCircle
        : Undo2;
  const badgeTone =
    log.result === 'applied'
      ? ('success' as const)
      : log.result === 'skipped'
        ? ('warning' as const)
        : ('default' as const);

  return (
    <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
      <View style={styles.logRow}>
        <View
          style={[
            styles.logIcon,
            {
              borderColor: withAlpha(tone, 0.35),
              backgroundColor: withAlpha(tone, isDark ? 0.16 : 0.08),
            },
          ]}
        >
          <ResultIcon size={17} color={tone} strokeWidth={2.1} />
        </View>
        <View style={styles.logCopy}>
          <View style={styles.logTitleRow}>
            <Text
              style={[type.titleSmall, { color: colors.onSurface, flex: 1 }]}
              numberOfLines={1}
            >
              {log.workflowName}
            </Text>
            <GlassPillBadge label={log.result.toUpperCase()} tone={badgeTone} />
          </View>
          <Text style={[type.bodySmall, { color: colors.onSurface }]}>{log.detail}</Text>
          <Text style={[type.labelSmall, { color: colors.mutedText }]}>
            {formatRelativeTime(log.createdAt, now)}
          </Text>
        </View>
      </View>
    </LiquidGlassCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bannerText: {
    flex: 1,
  },
  bannerUndo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: 5,
  },
  section: {
    gap: spacing.md,
  },
  sectionIntro: {
    gap: 5,
    paddingHorizontal: 2,
  },
  sectionEyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.2,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  summaryCopy: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  list: {
    gap: spacing.sm,
  },
  ruleCard: {
    gap: spacing.sm,
  },
  ruleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ruleHeaderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  ruleHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  confirmRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  confirmPanel: {
    width: '100%',
    maxWidth: 420,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  switchHit: {
    minWidth: 48,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  ruleLogic: {
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  logicRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  logicPill: {
    minWidth: 56,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    marginTop: 1,
  },
  logicPillText: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.8,
  },
  logicText: {
    flex: 1,
    minWidth: 0,
  },
  scopeSection: {
    gap: spacing.xs,
  },
  scopeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  scopeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    minHeight: 44,
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  impactToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingRight: spacing.xs,
  },
  impactLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    letterSpacing: 0.1,
  },
  cooldownMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  impactPanel: {
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: spacing.sm,
    gap: 6,
  },
  impactBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    marginTop: 6,
  },
  impactBulletText: {
    flex: 1,
    minWidth: 0,
  },
  ruleFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  ruleFeedbackText: {
    flex: 1,
  },
  emptyContent: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: radii.medium,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  localNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: spacing.sm,
  },
  localNoteText: {
    flex: 1,
  },

  templateCard: {
    gap: spacing.sm,
  },
  templateHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  templateIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  templateMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },

  stepTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radii.large,
    padding: 4,
    gap: 4,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    minHeight: 56,
    borderRadius: radii.medium,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  stepNumber: {
    fontFamily: fontFamily.mono,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.4,
  },
  builderCard: {
    gap: spacing.md,
  },
  builderHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  builderIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  builderStepContent: {
    gap: spacing.sm,
  },
  fieldBlock: {
    gap: spacing.xs,
  },
  fieldLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  optionList: {
    gap: spacing.xs,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: 50,
  },
  optionRadio: {
    width: 18,
    height: 18,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  builderReviewMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  miniStack: {
    gap: spacing.xs,
  },
  miniLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.9,
  },
  cooldownRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  cooldownChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  builderFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerButton: {
    flex: 1,
  },
  resetRow: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },

  historyStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyStat: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  historyStatDivider: {
    width: 1,
    height: 30,
    opacity: 0.7,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  logIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.small,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  logTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
