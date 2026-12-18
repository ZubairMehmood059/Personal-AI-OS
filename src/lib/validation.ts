const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export const DEMO_CREDENTIALS = {
  email: 'zain.alam@university.edu',
  password: 'demo12345',
} as const;
