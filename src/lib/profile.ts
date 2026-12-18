import { CANONICAL_PROFILE } from '@/data/mock-data';
import type { AuthUser } from '@/services/session';

export interface OnboardingIdentitySnapshot {
  fullName: string;
  email: string;
  university: string;
  major: string;
}

export interface ProfileIdentity {
  fullName: string;
  email: string;
  university: string;
  major: string;
  semester: string;
  initials: string;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'PA';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? first;
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

/**
 * Resolve the visible profile identity from the active auth session and the
 * onboarding draft. Onboarding identity fields are only trusted when their
 * email matches the signed-in account so a second account never inherits stale
 * local academic details.
 */
export function resolveProfileIdentity(
  user: AuthUser | null,
  onboarding: OnboardingIdentitySnapshot,
): ProfileIdentity {
  const onboardingEmail = onboarding.email.trim().toLowerCase();
  const userEmail = user?.email.trim().toLowerCase() ?? '';
  const sameAccount = Boolean(onboardingEmail && userEmail && onboardingEmail === userEmail);
  const useOnboarding = Boolean(onboardingEmail) && (!user || sameAccount);

  const fullName =
    (useOnboarding ? onboarding.fullName.trim() : '') ||
    user?.displayName.trim() ||
    CANONICAL_PROFILE.fullName;
  const email =
    user?.email.trim() ||
    (useOnboarding ? onboarding.email.trim() : '') ||
    CANONICAL_PROFILE.email;
  const university =
    (useOnboarding ? onboarding.university.trim() : '') || CANONICAL_PROFILE.university;
  const major = (useOnboarding ? onboarding.major.trim() : '') || CANONICAL_PROFILE.major;

  return {
    fullName,
    email,
    university,
    major,
    semester: CANONICAL_PROFILE.semester,
    initials: getInitials(fullName),
  };
}
