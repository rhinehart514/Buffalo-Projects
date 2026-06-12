/**
 * OwnerVouchPanel — the builder's private view of their vouches.
 *
 * A vouch is the un-fakeable provenance layer for non-code work: someone who
 * watched you build, on the record. Until now the builder requested one and
 * never saw what happened next. This panel closes that loop — pending requests
 * ("awaiting <name>'s response") and completed vouches (who, how they know you,
 * what they witnessed), with a clear way to request another.
 *
 * Owner-only surface, so a single honest next step on empty is allowed (the
 * public record still shows nothing when there's nothing). Pending and completed
 * are visually distinct but both calm — no pulsing, no chrome shouting.
 */

"use client";

import { Check, Clock } from "lucide-react";
import { type ReactNode } from "react";

import { Badge } from "./Badge";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "./Skeleton";
import { Surface } from "./Surface";

import { cn } from "@/lib/utils";

export interface OwnerVouchItem {
  id: string;
  /** "pending" = requested, awaiting the voucher. "completed" = on the record. */
  status: "pending" | "completed";
  /** When the request was sent. ISO string; may be null on sparse data. */
  requestedAt: string | null;
  /** When the voucher submitted. ISO string; null while pending. */
  completedAt: string | null;
  /** Voucher's name — present once completed. */
  authorName: string | null;
  /** Voucher's role, e.g. "Mentor at UB" (optional even when completed). */
  authorRole: string | null;
  /** How the voucher knows the builder, e.g. "Mentor", "Teammate". */
  relationship: string | null;
  /** What they witnessed the builder build or contribute. */
  contribution: string | null;
  /** Why it mattered / what changed (optional). */
  outcome: string | null;
}

export interface OwnerVouchPanelProps {
  /** The builder's vouches, pending and completed. */
  vouches: OwnerVouchItem[];
  /** Fired when the builder asks for a new vouch (parent creates the link). */
  onRequestVouch?: () => void;
  /** True while a new vouch link is being created. */
  isRequesting?: boolean;
  /** True before the first load resolves — renders quiet skeleton rows. */
  isLoading?: boolean;
  className?: string;
}

function formatDate(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PrivacyMeta({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-foreground-tertiary">
      {children}
    </span>
  );
}

function PendingVouchRow({ vouch }: { vouch: OwnerVouchItem }) {
  const requested = formatDate(vouch.requestedAt);
  return (
    <Surface
      variant="panel"
      radius="md"
      padding="md"
      className="flex items-start gap-3"
    >
      <span
        aria-hidden
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-transparent text-foreground-tertiary [&_svg]:size-4"
      >
        <Clock />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning" appearance="light" size="sm">
            Pending
          </Badge>
          <p className="text-sm font-medium text-foreground">
            Awaiting response
          </p>
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-foreground-secondary">
          The link is out. It lands here the moment they fill it in.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <PrivacyMeta>Only you can see this</PrivacyMeta>
          {requested && (
            <PrivacyMeta>
              <span aria-hidden>·</span> Requested {requested}
            </PrivacyMeta>
          )}
        </div>
      </div>
    </Surface>
  );
}

function CompletedVouchRow({ vouch }: { vouch: OwnerVouchItem }) {
  const completed = formatDate(vouch.completedAt);
  const name = vouch.authorName ?? "A voucher";
  const knownBy = [vouch.relationship, vouch.authorRole]
    .filter((v): v is string => Boolean(v))
    .join(" · ");

  return (
    <Surface
      variant="panel"
      radius="md"
      padding="md"
      className="flex items-start gap-3"
    >
      <span
        aria-hidden
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control border border-success/30 bg-transparent text-success [&_svg]:size-4"
      >
        <Check />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="success"
            appearance="light"
            size="sm"
            className="border-success/30 bg-transparent text-success"
          >
            On the record
          </Badge>
          <p className="text-sm font-medium text-foreground">{name}</p>
        </div>
        {knownBy && (
          <p className="mt-0.5 text-[12px] text-foreground-secondary">
            {knownBy}
          </p>
        )}
        {vouch.contribution && (
          <p className="mt-2 text-[13px] leading-relaxed text-foreground">
            {vouch.contribution}
          </p>
        )}
        {vouch.outcome && (
          <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-secondary">
            {vouch.outcome}
          </p>
        )}
        {completed && (
          <p className="mt-2 text-[11px] text-foreground-tertiary">
            Vouched {completed}
          </p>
        )}
      </div>
    </Surface>
  );
}

export function OwnerVouchPanel({
  vouches,
  onRequestVouch,
  isRequesting = false,
  isLoading = false,
  className,
}: OwnerVouchPanelProps) {
  const pending = vouches.filter((v) => v.status === "pending");
  const completed = vouches.filter((v) => v.status === "completed");

  const requestButton = onRequestVouch ? (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={onRequestVouch}
      disabled={isRequesting}
      isLoading={isRequesting}
    >
      {isRequesting ? "Creating link" : "Request a vouch"}
    </Button>
  ) : null;

  return (
    <section
      className={cn("flex flex-col gap-4", className)}
      aria-label="Your vouches"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow-strong">Vouches</p>
          <p className="mt-1 text-[13px] leading-relaxed text-foreground-secondary">
            People who watched you build, on the record.
          </p>
        </div>
        {requestButton}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2.5">
          {[0, 1].map((i) => (
            <Skeleton key={i} variant="row" className="h-[78px]" />
          ))}
        </div>
      ) : vouches.length === 0 ? (
        <EmptyState
          size="sm"
          title="No vouches yet"
          description="Ask someone who saw you build — a mentor, teammate, or client. One real vouch beats ten claims."
          action={requestButton ?? undefined}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {pending.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {pending.map((v) => (
                <PendingVouchRow key={v.id} vouch={v} />
              ))}
            </div>
          )}
          {completed.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {completed.map((v) => (
                <CompletedVouchRow key={v.id} vouch={v} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
