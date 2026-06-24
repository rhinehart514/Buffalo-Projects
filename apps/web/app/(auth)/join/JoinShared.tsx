"use client";

import { Check, Lock } from "@/icons";
import { cn } from "@/lib/utils";

// ── Shared types ──────────────────────────────────────────────────────

// Paste-first onboarding: the visitor sees their work as a record before any
// account exists (extraction APIs are public + IP rate-limited), then claims
// it. The account is the "keep" gate, not the entrance.
export type JoinStep = "room" | "work" | "account";

// The pure record contract (candidate shape, draft storage key/shape, trust
// derivation, project payload) is owned in @/lib/joinDraft so the public
// landing hero can start a record and hand it to this flow. Re-exported here
// so existing join imports keep one local source.
export {
  JOIN_DRAFT_KEY,
  projectBodyFromCandidate,
  candidateTrust,
} from "@/lib/joinDraft";
export type { JoinCandidate, JoinDraft } from "@/lib/joinDraft";

// ── Step rail ─────────────────────────────────────────────────────────
// Editorial progress, not a SaaS circle-stepper. Mono indices + a single
// hairline track that fills — reads like a ledger, which is what the product
// is. (DESIGN.md: no numbered 1-2-3 chrome; machine-readable, not mechanical.)

const JOIN_STEPS: ReadonlyArray<{
  id: JoinStep;
  index: string;
  label: string;
}> = [
  { id: "room", index: "01", label: "Find your room" },
  { id: "work", index: "02", label: "Your work" },
  { id: "account", index: "03", label: "Claim it" },
];

export function JoinStepRail({ current }: { current: JoinStep }) {
  const currentIndex = JOIN_STEPS.findIndex((step) => step.id === current);
  const fill = `${Math.round(((currentIndex + 1) / JOIN_STEPS.length) * 100)}%`;

  return (
    <div className="mb-8" aria-label="Onboarding progress">
      <div className="flex items-baseline justify-between">
        {JOIN_STEPS.map((step, index) => {
          const state =
            index < currentIndex
              ? "done"
              : index === currentIndex
                ? "current"
                : "upcoming";
          return (
            <div key={step.id} className="flex items-baseline gap-2">
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  state === "current"
                    ? "text-foreground"
                    : state === "done"
                      ? "text-foreground-secondary"
                      : "text-foreground-tertiary",
                )}
              >
                {step.index}
              </span>
              <span
                className={cn(
                  "text-[12.5px] font-medium tracking-tight",
                  state === "upcoming"
                    ? "text-foreground-tertiary"
                    : "text-foreground",
                )}
              >
                {step.label}
              </span>
              {state === "done" && (
                <Check
                  className="size-3 text-foreground-tertiary"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 h-[2px] w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-500 ease-out"
          style={{ width: fill }}
        />
      </div>
    </div>
  );
}

// ── Privacy promise ───────────────────────────────────────────────────
// The trust spine of onboarding. Honest: nothing auto-publishes — public is
// always a deliberate, manual step, today or later. No expiry language.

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
        <span className="font-medium text-foreground">
          Private by default — and it stays that way.
        </span>{" "}
        Nothing you add here is ever public until you publish it yourself.
        There&apos;s no auto-sharing, now or later; going public is always a
        deliberate step you take.
      </p>
    </div>
  );
}
