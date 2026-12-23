import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import CircleCheck from 'lucide-react-native/dist/esm/icons/circle-check.mjs';
import CircleX from 'lucide-react-native/dist/esm/icons/circle-x.mjs';
import FileText from 'lucide-react-native/dist/esm/icons/file-text.mjs';

import {
  GlassChip,
  GlassOutlinedButton,
  GlassPillBadge,
  GlassPrimaryButton,
  LiquidGlassCard,
  SkeletonGlassBlock,
} from '@/components/glass';
import {
  MODULE_BY_ID,
  type AssistantDecisionStatus,
  type AssistantMessage,
  type AssistantProposal,
} from '@/data/mock-data';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

export interface AssistantProposalCardProps {
  proposal: AssistantProposal;
  status: 'pending' | AssistantDecisionStatus;
  auto: boolean;
  onApprove: () => void;
  onDecline: () => void;
  disabled?: boolean;
}

export function AssistantProposalCard({
  proposal,
  status,
  auto,
  onApprove,
  onDecline,
  disabled = false,
}: AssistantProposalCardProps) {
  const { colors, glass, isDark } = useTheme();
  const moduleMeta = MODULE_BY_ID[proposal.module];
  const isHighRisk = proposal.risk === 'high';
  const approved = status === 'approved';
  const statusColor = approved ? colors.success : colors.error;

  return (
    <LiquidGlassCard
      padding={spacing.md}
      radius={radii.medium}
      style={styles.proposalCard}
      accessibilityLabel={`Action proposal: ${proposal.title}`}
    >
      <View style={styles.proposalTopRow}>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>
          ACTION PROPOSAL · {moduleMeta.code}
        </Text>
        <GlassPillBadge
          label={isHighRisk ? 'CONFIRM REQUIRED' : 'LOW RISK'}
          tone={isHighRisk ? 'warning' : 'success'}
        />
      </View>

      <Text style={[type.titleMedium, { color: colors.onSurface }]}>{proposal.title}</Text>
      <Text style={[type.bodySmall, { color: colors.mutedText }]}>{proposal.detail}</Text>

      <View
        style={[
          styles.impactBox,
          {
            backgroundColor: withAlpha(colors.primary, isDark ? 0.12 : 0.06),
            borderColor: glass.border,
          },
        ]}
      >
        {proposal.impact.map((row, index) => (
          <View
            key={row.label}
            style={[
              styles.impactRow,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.borderSubtle,
                paddingTop: 6,
                marginTop: 6,
              },
            ]}
          >
            <Text style={[styles.impactLabel, { color: colors.mutedText }]}>
              {row.label.toUpperCase()}
            </Text>
            <Text
              style={[type.labelMedium, styles.impactValue, { color: colors.onSurface }]}
              numberOfLines={2}
            >
              {row.value}
            </Text>
          </View>
        ))}
      </View>

      {status === 'pending' ? (
        <>
          <Text style={[type.labelSmall, { color: colors.mutedText }]}>
            {isHighRisk
              ? 'Financial and high-impact actions always require explicit approval.'
              : 'Nothing changes until you approve.'}
          </Text>
          <View style={styles.proposalActions}>
            <GlassOutlinedButton
              label="Decline"
              onPress={onDecline}
              disabled={disabled}
              style={styles.actionButton}
            />
            <GlassPrimaryButton
              label="Approve"
              onPress={onApprove}
              disabled={disabled}
              style={styles.actionButton}
            />
          </View>
        </>
      ) : (
        <View
          style={[
            styles.decisionBanner,
            {
              borderColor: withAlpha(statusColor, 0.4),
              backgroundColor: withAlpha(statusColor, isDark ? 0.14 : 0.08),
            },
          ]}
        >
          {approved ? (
            <CircleCheck size={18} color={statusColor} strokeWidth={2.1} />
          ) : (
            <CircleX size={18} color={statusColor} strokeWidth={2.1} />
          )}
          <View style={styles.decisionCopy}>
            <Text style={[type.labelMedium, { color: statusColor }]}>
              {approved ? (auto ? 'Auto-approved · low risk' : 'Approved') : 'Declined'}
            </Text>
            <Text style={[type.labelSmall, { color: colors.mutedText }]}>
              {approved
                ? `Applied to ${moduleMeta.fullName} · local preview`
                : 'No changes were made.'}
            </Text>
          </View>
        </View>
      )}
    </LiquidGlassCard>
  );
}

export interface AssistantMessageBubbleProps {
  message: AssistantMessage;
  text: string;
  streaming?: boolean;
  thinking?: boolean;
  proposalStatus?: 'pending' | AssistantDecisionStatus;
  proposalAuto?: boolean;
  onApprove?: () => void;
  onDecline?: () => void;
  onFollowUp?: (prompt: string) => void;
  interactionsDisabled?: boolean;
}

export function AssistantMessageBubble({
  message,
  text,
  streaming = false,
  thinking = false,
  proposalStatus = 'pending',
  proposalAuto = false,
  onApprove,
  onDecline,
  onFollowUp,
  interactionsDisabled = false,
}: AssistantMessageBubbleProps) {
  const { colors } = useTheme();

  if (message.role === 'user') {
    return (
      <View style={styles.userRow}>
        <View
          style={[
            styles.userBubble,
            { backgroundColor: colors.primary, borderColor: colors.primary },
          ]}
        >
          {message.attachment ? (
            <View style={styles.userAttachment}>
              <FileText size={13} color={colors.onPrimary} strokeWidth={2} />
              <Text
                style={[type.labelSmall, styles.userAttachmentText, { color: colors.onPrimary }]}
                numberOfLines={1}
              >
                {message.attachment.title} · {message.attachment.category}
              </Text>
            </View>
          ) : null}
          <Text style={[type.bodyMedium, { color: colors.onPrimary }]}>{message.text}</Text>
        </View>
      </View>
    );
  }

  const showProposal = !streaming && Boolean(message.proposal) && Boolean(onApprove && onDecline);
  const showFollowUps = !streaming && (message.followUps?.length ?? 0) > 0 && Boolean(onFollowUp);

  return (
    <View style={styles.assistantGroup}>
      <LiquidGlassCard
        padding={spacing.md}
        radius={radii.medium}
        style={styles.assistantBubble}
      >
        {thinking ? (
          <View style={styles.thinkingWrap} accessibilityLabel="Assistant is thinking">
            <Text style={[type.labelMedium, { color: colors.mutedText }]}>
              Thinking across your modules…
            </Text>
            <SkeletonGlassBlock width="88%" height={12} />
            <SkeletonGlassBlock width="72%" height={12} />
            <SkeletonGlassBlock width="54%" height={12} />
          </View>
        ) : (
          <Text style={[type.bodyLarge, { color: colors.onSurface }]}>{text}</Text>
        )}
      </LiquidGlassCard>

      {showProposal && message.proposal ? (
        <AssistantProposalCard
          proposal={message.proposal}
          status={proposalStatus}
          auto={proposalAuto}
          onApprove={onApprove!}
          onDecline={onDecline!}
          disabled={interactionsDisabled}
        />
      ) : null}

      {showFollowUps && message.followUps ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.followUpScroll}
          contentContainerStyle={styles.followUpRow}
        >
          {message.followUps.map((prompt) => (
            <GlassChip
              key={prompt}
              label={prompt}
              compact
              onPress={interactionsDisabled ? undefined : () => onFollowUp?.(prompt)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  userBubble: {
    maxWidth: '88%',
    borderRadius: radii.medium,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  userAttachment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.extraSmall,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: spacing.xs,
    paddingVertical: 5,
  },
  userAttachmentText: {
    flex: 1,
  },
  assistantGroup: {
    gap: spacing.xs + 2,
  },
  assistantBubble: {
    width: '100%',
  },
  thinkingWrap: {
    gap: spacing.xs,
  },
  followUpScroll: {
    marginHorizontal: -2,
  },
  followUpRow: {
    gap: spacing.xs,
    paddingHorizontal: 2,
    paddingRight: spacing.md,
  },
  proposalCard: {
    width: '100%',
    gap: spacing.xs,
  },
  proposalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.2,
    flex: 1,
  },
  impactBox: {
    borderRadius: radii.small,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  impactLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 0.9,
    paddingTop: 1,
  },
  impactValue: {
    flex: 1,
    textAlign: 'right',
  },
  proposalActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: 2,
  },
  actionButton: {
    flex: 1,
  },
  decisionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.small,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  decisionCopy: {
    flex: 1,
    gap: 1,
  },
});
