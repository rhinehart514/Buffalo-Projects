"use client";

/**
 * MatchCard — one matched Buffalo opportunity, built around a single hero
 * action: APPLY WITH YOUR RECORD.
 *
 * The salvageable kernel from the killed supply-side idea: instead of a cold
 * application form, the builder routes their own living record at the
 * opportunity. It is an inspectable object — one Surface, never card-in-card —
 * and it wears a visible BETA frame so a builder reads new matching + thin
 * supply as "we're testing this", not a broken promise.
 *
 * Anatomy (top → bottom):
 *   - BETA badge + type + verified-open freshness (the trust signal)
 *   - title + org/location
 *   - why it matched (the record's own evidence)
 *   - the gap: what the target asks for that the record lacks — honest, never
 *     an error, never a judgment of the work
 *   - HERO: Apply with your record (builder-CONSENTED — a two-step confirm
 *     that shows exactly what gets shared and never sends anything in the
 *     background) · secondary: view the opportunity at its source
 *
 * Honesty rules baked in: blue is reserved for the live/active signal (a near
 * deadline, the freshness stamp); the gap is neutral, never red; nothing here
 * implies an application was sent until the builder explicitly confirms.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Minus, ShieldCheck } from "lucide-react";
import { type ComponentPropsWithoutRef, useState } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Surface } from "./Surface";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

export type MatchOpportunityType =
  | "event"
  | "grant"
  | "program"
  | "hackathon"
  | "role";

export interface MatchOpportunity {
  id: string;
  title: string;
  org: string;
  type: MatchOpportunityType;
  deadline?: string | null;
  /** ISO date ('YYYY-MM-DD') the listing was last verified open, or null. */
  lastVerified?: string | null;
  url: string;
  location?: string;
}

export interface MatchFit {
  /** Plain-language reasons this opportunity matches the builder's record. */
  reasons: string[];
  /** Criteria the record satisfies. */
  met: string[];
  /** Criteria not yet satisfied — shown honestly, not as an error. */
  unmet: string[];
}

export interface Match {
  opportunity: MatchOpportunity;
  fit: MatchFit;
}

export interface MatchCardProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  match: Match;
  /**
   * The builder's public record URL — what "apply with your record" routes at
   * the opportunity. When absent, the hero falls back to opening the
   * opportunity source (the builder still chooses to act; nothing is sent).
   */
  recordUrl?: string | null;
  /**
   * Number of days from now at or below which the deadline reads as urgent
   * (brand-blue, the active signal). Defaults to 14.
   */
  urgentWithinDays?: number;
}

const TYPE_LABELS: Record<MatchOpportunityType, string> = {
  event: "Event",
  grant: "Grant",
  program: "Program",
  hackathon: "Hackathon",
  role: "Role",
};

interface DeadlineState {
  label: string;
  urgent: boolean;
}

/**
 * Format a deadline into a short, honest label and decide urgency. Returns
 * null for unparseable input so the row renders the raw value as quiet
 * metadata (never invents a date).
 */
function describeDeadline(
  deadline: string,
  urgentWithinDays: number,
): DeadlineState | null {
  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const today = new Date();
  const startOfToday = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  const startOfDeadline = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  );
  const days = Math.round(
    (startOfDeadline - startOfToday) / (1000 * 60 * 60 * 24),
  );

  const dateLabel = parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  if (days < 0) {
    return { label: `Closed ${dateLabel}`, urgent: false };
  }
  if (days === 0) {
    return { label: "Due today", urgent: true };
  }
  if (days === 1) {
    return { label: "Due tomorrow", urgent: true };
  }
  if (days <= urgentWithinDays) {
    return { label: `${days} days left · ${dateLabel}`, urgent: true };
  }
  return { label: `Due ${dateLabel}`, urgent: false };
}

/** "as of Jun 12" from an ISO date; null when unparseable (never invented). */
function describeVerified(lastVerified: string): string | null {
  const parsed = new Date(lastVerified);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function MatchCard({
  match,
  recordUrl,
  urgentWithinDays = 14,
  className,
  ...props
}: MatchCardProps) {
  const { opportunity, fit } = match;
  const reduce = useReducedMotion() ?? false;
  // Two-step consent: the hero reveals what gets shared before it opens the
  // opportunity. Nothing is ever sent in the background.
  const [consenting, setConsenting] = useState(false);

  const typeBadgeVariant: BadgeProps["variant"] =
    opportunity.type === "event" || opportunity.type === "hackathon"
      ? "success"
      : "secondary";

  const deadline = opportunity.deadline
    ? describeDeadline(opportunity.deadline, urgentWithinDays)
    : null;
  const rawDeadline =
    opportunity.deadline && !deadline ? opportunity.deadline : null;

  const verifiedLabel = opportunity.lastVerified
    ? describeVerified(opportunity.lastVerified)
    : null;

  const reasons = fit.reasons.filter(Boolean);
  const met = fit.met.filter(Boolean);
  const unmet = fit.unmet.filter(Boolean);

  const metaParts = [opportunity.org, opportunity.location].filter(Boolean);
  const canApplyWithRecord = Boolean(recordUrl);

  return (
    <Surface
      data-slot="match-card"
      variant="panel"
      radius="lg"
      padding="lg"
      className={cn("flex flex-col gap-5", className)}
      {...props}
    >
      {/* Header — BETA + type + freshness, then title/org */}
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="info" appearance="outline" size="xs">
            Beta
          </Badge>
          <Badge variant={typeBadgeVariant} appearance="light" size="sm">
            {TYPE_LABELS[opportunity.type]}
          </Badge>
          {deadline ? (
            <span
              className={cn(
                "inline-flex items-center text-[11px] font-medium leading-none",
                deadline.urgent ? "text-success" : "text-foreground-secondary",
              )}
            >
              {deadline.label}
            </span>
          ) : rawDeadline ? (
            <span className="text-[11px] font-medium leading-none text-foreground-secondary">
              {rawDeadline}
            </span>
          ) : null}
        </div>
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold leading-snug tracking-normal text-foreground [text-wrap:balance]">
            {opportunity.title}
          </h3>
          {metaParts.length > 0 && (
            <p className="mt-1 truncate text-[13px] text-foreground-secondary">
              {metaParts.join(" · ")}
            </p>
          )}
        </div>
        {/* Verified-open freshness — the trust signal. Blue, because it asserts
            something live and true. Renders only when we actually have a date. */}
        {verifiedLabel ? (
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium leading-none text-success">
            <ShieldCheck aria-hidden className="size-3.5" />
            Verified open as of {verifiedLabel}
          </span>
        ) : null}
      </div>

      {/* Why you — plain-language match reasons */}
      {reasons.length > 0 && (
        <div className="min-w-0">
          <p className="eyebrow-strong">Why you</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {reasons.map((reason) => (
              <li
                key={reason}
                className="text-[13px] leading-5 text-foreground"
              >
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Criteria — met (quiet, checked) and the gap (honest, neutral) */}
      {(met.length > 0 || unmet.length > 0) && (
        <div className="grid min-w-0 gap-1.5">
          {met.map((criterion) => (
            <div
              key={`met-${criterion}`}
              className="flex min-w-0 items-start gap-2"
            >
              <Check
                aria-hidden
                className="mt-0.5 size-3.5 shrink-0 text-success"
              />
              <span className="text-[13px] leading-5 text-foreground-secondary">
                {criterion}
              </span>
            </div>
          ))}
          {unmet.map((criterion) => (
            <div
              key={`unmet-${criterion}`}
              className="flex min-w-0 items-start gap-2"
            >
              <Minus
                aria-hidden
                className="mt-0.5 size-3.5 shrink-0 text-foreground-tertiary"
              />
              <span className="text-[13px] leading-5 text-foreground-tertiary">
                {criterion}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Hero action — apply WITH YOUR RECORD, builder-consented. */}
      <div className="mt-1 flex flex-col gap-3">
        <AnimatePresence mode="wait" initial={false}>
          {consenting && canApplyWithRecord ? (
            <m.div
              key="consent"
              variants={ANIMATIONS.move.resolve(reduce)}
              initial="initial"
              animate="animate"
              exit="exit"
              className="flex flex-col gap-2.5 rounded-card border border-border bg-muted/30 p-3"
            >
              <p className="text-[12.5px] leading-5 text-foreground-secondary">
                We&apos;ll open this opportunity and bring your living record so
                you apply as yourself — not a cold form. Your public record link
                is what gets shared. Nothing is sent until you choose to.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={opportunity.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={() => setConsenting(false)}
                  className={cn(
                    "group/action inline-flex h-9 items-center gap-1.5 rounded-button px-4",
                    "bg-foreground text-[13px] font-medium text-background shadow-sm",
                    "transition-[background-color] duration-150 hover:bg-foreground/90",
                    "focus-blue",
                  )}
                >
                  Open with my record
                  <ArrowUpRight
                    aria-hidden
                    className="size-4 transition-transform duration-150 group-hover/action:translate-x-0.5 group-hover/action:-translate-y-0.5 motion-reduce:transition-none"
                  />
                </a>
                <button
                  type="button"
                  onClick={() => setConsenting(false)}
                  className="inline-flex h-9 items-center rounded-button px-3 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground focus-blue"
                >
                  Not now
                </button>
              </div>
            </m.div>
          ) : (
            <m.div
              key="actions"
              variants={ANIMATIONS.move.resolve(reduce)}
              initial="initial"
              animate="animate"
              exit="exit"
              className="flex flex-wrap items-center gap-2"
            >
              {canApplyWithRecord ? (
                <button
                  type="button"
                  onClick={() => setConsenting(true)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-button px-4",
                    "bg-foreground text-[13px] font-medium text-background shadow-sm",
                    "transition-[background-color] duration-150 hover:bg-foreground/90",
                    "focus-blue",
                  )}
                >
                  Apply with your record
                </button>
              ) : null}
              <a
                href={opportunity.url}
                target="_blank"
                rel="noreferrer noopener"
                className={cn(
                  "group/view inline-flex h-9 items-center gap-1.5 rounded-button px-3 text-[13px] font-medium",
                  canApplyWithRecord
                    ? "text-foreground-secondary transition-colors hover:text-foreground"
                    : "bg-foreground text-background shadow-sm transition-[background-color] hover:bg-foreground/90",
                  "focus-blue",
                )}
              >
                View opportunity
                <ArrowUpRight
                  aria-hidden
                  className="size-4 transition-transform duration-150 group-hover/view:translate-x-0.5 group-hover/view:-translate-y-0.5 motion-reduce:transition-none"
                />
              </a>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Surface>
  );
}
