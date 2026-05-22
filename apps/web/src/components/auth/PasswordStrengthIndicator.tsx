"use client";

import { useMemo } from "react";

import { Check, X } from "@/icons";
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

export function PasswordStrengthIndicator({
  password,
  showRequirements = true,
}: PasswordStrengthIndicatorProps) {
  const strength = useMemo(() => {
    if (!password) {
      return 0;
    }

    const passed = requirements.filter((req) => req.test(password)).length;

    if (passed <= 1) {
      return 1;
    } // Weak
    if (passed <= 2) {
      return 2;
    } // Fair
    if (passed <= 3) {
      return 3;
    } // Good
    return 4; // Strong
  }, [password]);

  const strengthLabel = useMemo(() => {
    if (!password) {
      return "";
    }
    if (strength === 1) {
      return "Weak";
    }
    if (strength === 2) {
      return "Fair";
    }
    if (strength === 3) {
      return "Good";
    }
    return "Strong";
  }, [password, strength]);

  const strengthColor = useMemo(() => {
    if (strength === 1) {
      return "bg-destructive";
    }
    if (strength === 2) {
      return "bg-warning";
    }
    if (strength === 3) {
      return "bg-foreground/60";
    }
    return "bg-success";
  }, [strength]);

  const strengthTextColor = useMemo(() => {
    if (strength === 1) {
      return "text-destructive";
    }
    if (strength === 2) {
      return "text-warning";
    }
    if (strength === 3) {
      return "text-foreground";
    }
    return "text-success";
  }, [strength]);

  if (!password) {
    return null;
  }

  return (
    <div className="mt-2 flex flex-col gap-3">
      {/* Strength Meter */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-1 gap-1.5">
            {[1, 2, 3, 4].map((level) => (
              <div
                key={level}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-[background-color,opacity] duration-300",
                  level <= strength ? strengthColor : "bg-muted",
                )}
              />
            ))}
          </div>
          <span
            className={cn(
              "text-xs font-medium transition-colors duration-300",
              strengthTextColor,
            )}
          >
            {strengthLabel}
          </span>
        </div>
      </div>

      {/* Requirements Checklist */}
      {showRequirements && (
        <div className="flex flex-col gap-2">
          {requirements.map((req, index) => {
            const passed = req.test(password);
            return (
              <div
                key={index}
                className="flex items-center gap-2 text-xs transition-colors duration-200"
              >
                <div
                  className={cn(
                    "flex size-4 flex-shrink-0 items-center justify-center rounded-full transition-[background-color,color,opacity] duration-200",
                    passed
                      ? "bg-success/20 text-success"
                      : "bg-muted text-foreground-secondary",
                  )}
                >
                  {passed ? (
                    <Check className="size-3" />
                  ) : (
                    <X className="size-3" />
                  )}
                </div>
                <span
                  className={cn(
                    "transition-colors duration-200",
                    passed ? "text-foreground/70" : "text-foreground-secondary",
                  )}
                >
                  {req.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
