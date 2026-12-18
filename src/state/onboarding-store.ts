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

interface OnboardingState extends OnboardingIdentity {
  selectedPillars: FocusPillarId[];
  assistantTone: AssistantToneId;
  onboardingCompleted: boolean;
  setIdentity: (identity: OnboardingIdentity) => void;
  togglePillar: (id: FocusPillarId) => void;
  setAssistantTone: (tone: AssistantToneId) => void;
  completeOnboarding: () => void;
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
