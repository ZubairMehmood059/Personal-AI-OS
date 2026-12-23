import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ArrowUpRight from 'lucide-react-native/dist/esm/icons/arrow-up-right.mjs';
import Briefcase from 'lucide-react-native/dist/esm/icons/briefcase.mjs';
import FolderKanban from 'lucide-react-native/dist/esm/icons/folder-kanban.mjs';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap.mjs';
import ListChecks from 'lucide-react-native/dist/esm/icons/list-checks.mjs';
import Sparkles from 'lucide-react-native/dist/esm/icons/sparkles.mjs';
import Wallet from 'lucide-react-native/dist/esm/icons/wallet.mjs';
import Workflow from 'lucide-react-native/dist/esm/icons/workflow.mjs';

import { GlassChip, LiquidGlassCard } from '@/components/glass';
import type { ModuleId } from '@/data/mock-data';
import { fontFamily, fontSizes, lineHeights, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

const PROMPTS = [
  'Plan my study week around exams',
  'Summarise this month’s spending',
  'Draft a project update for my portfolio',
  'What should I focus on tomorrow?',
];

const MODULE_SHORTCUTS: {
  id: ModuleId;
  label: string;
  route: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}[] = [
  { id: 'finance', label: 'Finance', route: '/module/finance', icon: Wallet },
  { id: 'productivity', label: 'Tasks', route: '/module/productivity', icon: ListChecks },
  { id: 'study', label: 'Study', route: '/module/study', icon: GraduationCap },
  { id: 'career', label: 'Career', route: '/module/career', icon: Briefcase },
  { id: 'workspace', label: 'Files', route: '/module/workspace', icon: FolderKanban },
  { id: 'automation', label: 'Automations', route: '/module/automation', icon: Workflow },
];

export interface QuickCommandSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectPrompt: (prompt: string) => void;
  onOpenAssistant: () => void;
}

/** Long-press orb overlay — quick natural-language prompts and module shortcuts. */
export function QuickCommandSheet({
  visible,
  onClose,
  onSelectPrompt,
  onOpenAssistant,
}: QuickCommandSheetProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const openRoute = (route: string) => {
    onClose();
    router.push(route);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss quick commands"
        />
        <View
          style={[
            styles.sheetWrap,
            {
              top: Math.max(insets.top, spacing.md) + spacing.xs,
              paddingBottom: insets.bottom + spacing.md,
            },
          ]}
        >
          <LiquidGlassCard
            radius={radii.extraLarge}
            padding={spacing.lg}
            elevated
            style={styles.sheetCard}
            contentStyle={styles.sheetCardContent}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetContent}
            >
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>QUICK COMMAND</Text>
                  <Text style={[type.titleLarge, { color: colors.onSurface }]}>
                    What should the assistant do?
                  </Text>
                </View>
                <View
                  style={[
                    styles.orbChip,
                    { backgroundColor: colors.primaryContainer, borderColor: colors.borderSubtle },
                  ]}
                >
                  <Sparkles size={18} color={colors.primary} strokeWidth={2} />
                </View>
              </View>

              <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>QUICK PROMPTS</Text>
              <View style={styles.prompts}>
                {PROMPTS.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => onSelectPrompt(prompt)}
                    style={({ pressed }) => [
                      styles.promptRow,
                      { borderColor: colors.borderSubtle, backgroundColor: colors.glassSurface },
                      pressed && { opacity: 0.75 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={prompt}
                  >
                    <Text style={[type.bodyMedium, styles.promptText, { color: colors.onSurface }]}>
                      {prompt}
                    </Text>
                    <ArrowUpRight size={16} color={colors.mutedText} strokeWidth={2} />
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.sectionLabel, { color: colors.mutedText }]}>JUMP TO MODULE</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shortcutsRow}
              >
                {MODULE_SHORTCUTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => openRoute(item.route)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${item.label}`}
                      style={({ pressed }) => [
                        styles.shortcut,
                        {
                          borderColor: colors.borderSubtle,
                          backgroundColor: withAlpha(colors.primary, isDark ? 0.12 : 0.06),
                        },
                        pressed && { opacity: 0.72 },
                      ]}
                    >
                      <Icon size={18} color={colors.primary} strokeWidth={2} />
                      <Text style={[type.labelMedium, { color: colors.onSurface }]}>{item.label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.footer}>
                <GlassChip label="Open full assistant" tone="accent" onPress={onOpenAssistant} />
                <GlassChip label="Close" onPress={onClose} />
              </View>
            </ScrollView>
          </LiquidGlassCard>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'rgba(4, 10, 18, 0.45)' },
  sheetWrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: 0,
    justifyContent: 'flex-end',
  },
  sheetCard: { maxHeight: '100%', flexShrink: 1 },
  sheetCardContent: { flexShrink: 1 },
  sheetScroll: { flexShrink: 1 },
  sheetContent: { paddingBottom: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: 4 },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.4,
  },
  orbChip: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    fontFamily: fontFamily.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    letterSpacing: 1.1,
  },
  prompts: { gap: spacing.xs },
  promptRow: {
    minHeight: 48,
    borderRadius: radii.small,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  promptText: { flex: 1 },
  shortcutsRow: { gap: spacing.xs, paddingRight: spacing.xs },
  shortcut: {
    minWidth: 84,
    borderRadius: radii.medium,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: 6,
  },
  footer: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md, flexWrap: 'wrap' },
});
