import { requirements } from "@/auth/passwordPolicy";
import { Check } from "@/icons";
import { cn } from "@/lib/utils";

interface PasswordStrengthIndicatorProps {
  password: string;
  showRequirements?: boolean;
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
    { label: "Weak", bar: "bg-error", text: "text-error-ink" },
    { label: "Fair", bar: "bg-warn", text: "text-warn-ink" },
    { label: "Good", bar: "bg-ink/65", text: "text-ink" },
    { label: "Strong", bar: "bg-live", text: "text-link" },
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
          <span className="text-meta text-ink-2">Password strength</span>
          <span className={cn("text-meta font-medium", strengthMeta.text)}>
            {strengthMeta.label}
          </span>
        </div>
        <div className="flex gap-2" aria-hidden>
          {[1, 2, 3, 4].map((level) => (
            <div
              key={level}
              className={cn(
                "h-1 flex-1 rounded-control transition-colors duration-[var(--duration-snap)] motion-reduce:transition-none",
                level <= strength ? strengthMeta.bar : "bg-well",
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
              <li key={req.label} className="flex items-center gap-2 text-meta">
                <span
                  aria-hidden
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-control border transition-colors duration-[var(--duration-micro)] motion-reduce:transition-none",
                    passed
                      ? "border-live/35 bg-live/10 text-link"
                      : "border-line text-transparent",
                  )}
                >
                  <Check className="size-3" strokeWidth={2.2} />
                </span>
                <span className={cn(passed ? "text-ink" : "text-ink-2")}>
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
