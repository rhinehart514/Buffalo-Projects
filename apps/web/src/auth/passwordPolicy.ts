interface PasswordRequirement {
  label: string;
  error: string;
  test: (password: string) => boolean;
}

export const requirements: PasswordRequirement[] = [
  {
    label: "At least 8 characters",
    error: "Password must be at least 8 characters",
    test: (p) => p.length >= 8,
  },
  {
    label: "Contains uppercase letter",
    error: "Password must contain an uppercase letter",
    test: (p) => /[A-Z]/.test(p),
  },
  {
    label: "Contains lowercase letter",
    error: "Password must contain a lowercase letter",
    test: (p) => /[a-z]/.test(p),
  },
  {
    label: "Contains number",
    error: "Password must contain a number",
    test: (p) => /\d/.test(p),
  },
];

/** Placeholder and error copy for the sign-up password rule. */
export const PASSWORD_RULE_HINT =
  "8+ characters with an uppercase letter, a lowercase letter, and a number";

export function meetsPasswordRules(password: string): boolean {
  return requirements.every((req) => req.test(password));
}

export function passwordRuleError(password: string): string | null {
  return (
    requirements.find((requirement) => !requirement.test(password))?.error ??
    null
  );
}
