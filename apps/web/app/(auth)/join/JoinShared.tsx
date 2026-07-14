"use client";

import { Check, Lock } from "@/icons";
import { cn } from "@/lib/utils";

type JoinStep = "application" | "account";

const JOIN_STEPS: ReadonlyArray<{
  id: JoinStep;
  label: string;
}> = [
  { id: "application", label: "Your application" },
  { id: "account", label: "Contact" },
];

/** Quiet progress context for the two decisions in the cohort application. */
export function JoinStepRail({ current }: { current: JoinStep }) {
  const currentIndex = JOIN_STEPS.findIndex((step) => step.id === current);
  return (
    <div className="mb-8" aria-label="Application progress">
      <ol className="flex items-center gap-3 text-[12px] font-medium">
        {JOIN_STEPS.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li
              key={step.id}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-2",
                active ? "text-foreground" : "text-foreground-tertiary",
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full border text-[10px] tabular-nums",
                  active
                    ? "border-foreground-secondary text-foreground"
                    : "border-border text-foreground-tertiary",
                )}
              >
                {done ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              {step.label}
              {index < JOIN_STEPS.length - 1 && (
                <span className="ml-1 h-px w-8 bg-border" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function JoinPrivacyNote({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-card border border-border bg-muted/20 px-3.5 py-3",
        className,
      )}
    >
      <Lock
        className="mt-0.5 size-3.5 shrink-0 text-success"
        strokeWidth={1.9}
        aria-hidden="true"
      />
      <p className="text-[12px] leading-5 text-foreground-secondary">
        <span className="font-medium text-foreground">Private by default.</span>{" "}
        Your application is visible only to you and the Buffalo Projects team.
        Any work sample stays private until you choose to publish it.
      </p>
    </div>
  );
}
