import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const FOCUS_PILLARS = [
  { id: 'academic', label: 'Academic Excellence' },
  { id: 'budget', label: 'Budget Discipline' },
  { id: 'internship', label: 'Internship Prep' },
  { id: 'deep-work', label: 'Deep Work' },
  { id: 'portfolio', label: 'Career Portfolio' },
  { id: 'routines', label: 'Automated Routines' },
] as const;

export type FocusPillarId = (typeof FOCUS_PILLARS)[number]['id'];

export const ASSISTANT_TONES = [
  { id: 'concise', label: 'Concise & Analytical' },
  { id: 'warm', label: 'Warm & Encouraging' },
  { id: 'executive', label: 'Executive Direct' },
] as const;

export type AssistantToneId = (typeof ASSISTANT_TONES)[number]['id'];

export interface OnboardingIdentity {
  fullName: string;
  email: string;
  university: string;
  major: string;
}

export interface ServerOnboardingSettings {
  selectedPillars?: string;
  assistantTone?: string;
  onboardingCompleted?: boolean;
  fullName?: string;
  email?: string;
}

const PILLAR_IDS = FOCUS_PILLARS.map((pillar) => pillar.id) as FocusPillarId[];
const TONE_IDS = ASSISTANT_TONES.map((tone) => tone.id) as AssistantToneId[];

function isPillarId(value: unknown): value is FocusPillarId {
  return typeof value === 'string' && (PILLAR_IDS as string[]).includes(value);
}

function normalizeAssistantTone(value: unknown): AssistantToneId | null {
  return typeof value === 'string' && (TONE_IDS as string[]).includes(value)
    ? (value as AssistantToneId)
    : null;
}

/**
 * Backend stores selected pillars as a plain string. Accept either a JSON array
 * or a comma-separated list and keep only known pillar ids.
 */
export function parseSelectedPillars(value: string | null | undefined): FocusPillarId[] {
  if (!value) return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  let raw: unknown[] = [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) raw = parsed;
    } catch {
      raw = [];
    }
  } else {
    raw = trimmed.split(',').map((part) => part.trim());
  }
  const seen = new Set<FocusPillarId>();
  for (const item of raw) {
    if (isPillarId(item)) seen.add(item);
  }
  return Array.from(seen);
}

export function serializeSelectedPillars(pillars: readonly FocusPillarId[]): string {
  return JSON.stringify(pillars);
}

interface OnboardingState extends OnboardingIdentity {
  selectedPillars: FocusPillarId[];
  assistantTone: AssistantToneId;
  onboardingCompleted: boolean;
  setIdentity: (identity: OnboardingIdentity) => void;
  togglePillar: (id: FocusPillarId) => void;
  setAssistantTone: (tone: AssistantToneId) => void;
  completeOnboarding: () => void;
  applyServerSettings: (settings: ServerOnboardingSettings) => void;
}

const DEFAULT_PILLARS: FocusPillarId[] = ['academic', 'budget', 'internship'];

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      fullName: '',
      email: '',
      university: '',
      major: '',
      selectedPillars: DEFAULT_PILLARS,
      assistantTone: 'concise',
      onboardingCompleted: false,

      setIdentity: (identity) =>
        set({
          fullName: identity.fullName.trim(),
          email: identity.email.trim().toLowerCase(),
          university: identity.university.trim(),
          major: identity.major.trim(),
        }),

      togglePillar: (id) =>
        set((state) => ({
          selectedPillars: state.selectedPillars.includes(id)
            ? state.selectedPillars.filter((pillar) => pillar !== id)
            : [...state.selectedPillars, id],
        })),

      setAssistantTone: (assistantTone) => set({ assistantTone }),
      completeOnboarding: () => set({ onboardingCompleted: true }),
      applyServerSettings: (settings) =>
        set((state) => {
          const parsedPillars =
            settings.selectedPillars !== undefined
              ? parseSelectedPillars(settings.selectedPillars)
              : [];
          const tone = normalizeAssistantTone(settings.assistantTone);
          const nextFullName =
            typeof settings.fullName === 'string' && settings.fullName.trim()
              ? settings.fullName.trim()
              : state.fullName;
          const nextEmail =
            typeof settings.email === 'string' && settings.email.trim()
              ? settings.email.trim().toLowerCase()
              : state.email;
          return {
            fullName: nextFullName,
            email: nextEmail,
            selectedPillars: parsedPillars.length > 0 ? parsedPillars : state.selectedPillars,
            assistantTone: tone ?? state.assistantTone,
            onboardingCompleted:
              settings.onboardingCompleted !== undefined
                ? settings.onboardingCompleted
                : state.onboardingCompleted,
          };
        }),
    }),
    {
      name: 'paios.onboarding.v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({
        fullName,
        email,
        university,
        major,
        selectedPillars,
        assistantTone,
        onboardingCompleted,
      }) => ({
        fullName,
        email,
        university,
        major,
        selectedPillars,
        assistantTone,
        onboardingCompleted,
      }),
    },
  ),
);
