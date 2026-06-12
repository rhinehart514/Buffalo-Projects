/**
 * MatchCard — one matched Buffalo opportunity rendered as a
 * "why you qualify" card.
 *
 * An inspectable object: it is a single Surface, never a card-in-card.
 * Calm and forensic — evidence first. Met criteria read as quiet checked
 * lines; unmet criteria are shown honestly and neutrally (no alarm), the
 * way an honest mismatch line reads, never a red warning. Blue is reserved
 * for the live/active match signal (the type badge and a near deadline).
 */

import { ArrowUpRight, Check, Minus } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Surface } from "./Surface";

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
 * Format a deadline into a short, honest label and decide urgency.
 * Returns null for unparseable input so the row simply renders the raw
 * value as quiet metadata (never invents a date).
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

export function MatchCard({
  match,
  urgentWithinDays = 14,
  className,
  ...props
}: MatchCardProps) {
  const { opportunity, fit } = match;
  const typeBadgeVariant: BadgeProps["variant"] =
    opportunity.type === "event" || opportunity.type === "hackathon"
      ? "success"
      : "secondary";

  const deadline = opportunity.deadline
    ? describeDeadline(opportunity.deadline, urgentWithinDays)
    : null;
  // Fall back to the raw deadline string when it is present but unparseable.
  const rawDeadline =
    opportunity.deadline && !deadline ? opportunity.deadline : null;

  const reasons = fit.reasons.filter(Boolean);
  const met = fit.met.filter(Boolean);
  const unmet = fit.unmet.filter(Boolean);

  const metaParts = [opportunity.org, opportunity.location].filter(Boolean);

  return (
    <Surface
      data-slot="match-card"
      variant="panel"
      radius="lg"
      padding="lg"
      className={cn("flex flex-col gap-5", className)}
      {...props}
    >
      {/* Header — title, org/location, type, deadline */}
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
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

      {/* Criteria — met (quiet, checked) and unmet (honest, neutral) */}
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

      {/* Primary action */}
      <div className="mt-1 flex">
        <a
          href={opportunity.url}
          target="_blank"
          rel="noreferrer noopener"
          className={cn(
            "group/action inline-flex h-9 items-center gap-1.5 rounded-button px-4",
            "bg-foreground text-[13px] font-medium text-background shadow-sm",
            "transition-[background-color,opacity] duration-150 hover:bg-foreground/90",
            "focus-blue",
          )}
        >
          View opportunity
          <ArrowUpRight
            aria-hidden
            className="size-4 transition-transform duration-150 group-hover/action:translate-x-0.5 group-hover/action:-translate-y-0.5"
          />
        </a>
      </div>
    </Surface>
  );
}
