import { Check } from "@/icons";
import { cn } from "@/lib/utils";

interface PasswordStrengthIndicatorProps {
  password: string;
  showRequirements?: boolean;
}

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const requirements: PasswordRequirement[] = [
  {
    label: "At least 8 characters",
    test: (p) => p.length >= 8,
  },
  {
    label: "Contains uppercase letter",
    test: (p) => /[A-Z]/.test(p),
  },
  {
    label: "Contains lowercase letter",
    test: (p) => /[a-z]/.test(p),
  },
  {
    label: "Contains number",
    test: (p) => /\d/.test(p),
  },
];

/** Placeholder and error copy for the sign-up password rule. */
export const PASSWORD_RULE_HINT =
  "8+ characters with an uppercase letter, a lowercase letter, and a number";

export function meetsPasswordRules(password: string): boolean {
  return requirements.every((req) => req.test(password));
}

export function PasswordStrengthIndicator({
  password,
  showRequirements = true,
}: PasswordStrengthIndicatorProps) {
  if (!password) {
    return null;
  }

  const strength = requirements.filter((req) => req.test(password)).length;
  const strengthMeta = [
    { label: "Weak", bar: "bg-destructive", text: "text-destructive" },
    { label: "Fair", bar: "bg-warning", text: "text-warning" },
    { label: "Good", bar: "bg-foreground/65", text: "text-foreground" },
    { label: "Strong", bar: "bg-success", text: "text-success" },
  ][Math.max(0, strength - 1)]!;

  return (
    <div
      data-slot="password-strength"
      data-strength={strengthMeta.label.toLowerCase()}
      className="mt-2 flex flex-col gap-4"
    >
      <div
        role="meter"
        aria-label={`Password strength: ${strengthMeta.label}`}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={strength}
        aria-valuetext={strengthMeta.label}
        className="flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-4">
          <span className="text-[12px] text-foreground-secondary">
            Password strength
          </span>
          <span className={cn("text-[12px] font-medium", strengthMeta.text)}>
            {strengthMeta.label}
          </span>
        </div>
        <div className="flex gap-2" aria-hidden>
          {[1, 2, 3, 4].map((level) => (
            <div
              key={level}
              className={cn(
                "h-1 flex-1 rounded-control transition-colors duration-[var(--bp-motion-state)] motion-reduce:transition-none",
                level <= strength ? strengthMeta.bar : "bg-muted",
              )}
            />
          ))}
        </div>
      </div>

      {showRequirements && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {requirements.map((req) => {
            const passed = req.test(password);
            return (
              <li
                key={req.label}
                className="flex items-center gap-2 text-[12px]"
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-control border transition-colors duration-[var(--bp-motion-micro)] motion-reduce:transition-none",
                    passed
                      ? "border-success/35 bg-success/10 text-success"
                      : "border-border text-transparent",
                  )}
                >
                  <Check className="size-3" strokeWidth={2.2} />
                </span>
                <span
                  className={cn(
                    passed ? "text-foreground" : "text-foreground-secondary",
                  )}
                >
                  {req.label}
                </span>
                <span className="sr-only">
                  {passed ? "met" : "not yet met"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
