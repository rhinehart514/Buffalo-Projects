import type { ReactNode } from "react";
import { z } from "zod";

import type { BuilderItem } from "../types";

import { SectionHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import type { FacePerson } from "@/components/ui/Face";
import { cn } from "@/lib/utils";
import { githubPhoto, initials } from "@/profile/modelShared";

// Admin is an operator's tool: sections lie flat on the canvas under their
// heading, records are rows on a hairline, and nothing is a card in a card.
export const ADMIN_ROW_CLASS = "min-w-0 border-b border-line py-3";

// A dense table: a quiet header on one hairline, 40px rows on another.
export const ADMIN_TABLE_CLASS = "w-full text-left text-body";
export const ADMIN_HEAD_ROW_CLASS =
  "border-b border-line text-meta whitespace-nowrap text-ink-3";
export const ADMIN_TH_CLASS = "h-8 pr-4 font-medium last:pr-0";
export const ADMIN_TR_CLASS =
  "border-b border-line transition-colors hover:bg-hover";
export const ADMIN_TD_CLASS = "py-2 pr-4 align-top last:pr-0";

/** A part of a section: its heading, how many it holds, a note, the rows. */
export function AdminSection({
  id,
  title,
  count,
  aside = null,
  note = null,
  busy = false,
  children,
  className,
}: {
  id: string;
  title: string;
  count?: number | undefined;
  aside?: ReactNode;
  note?: ReactNode;
  busy?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      aria-busy={busy || undefined}
      className={cn("min-w-0 font-sans", className)}
    >
      <SectionHead id={id} title={title} count={count} aside={aside} />
      {note ? (
        <p className="mt-1 max-w-(--page-measure) text-body text-ink-2">
          {note}
        </p>
      ) : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** The line above a list: what it holds on the left, its filters on the right. */
export function AdminToolbar({
  children,
  controls = null,
}: {
  children: ReactNode;
  controls?: ReactNode;
}) {
  return (
    <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2 font-sans">
      <p className="text-body text-ink-2 tabular-nums">{children}</p>
      {controls}
    </div>
  );
}

/** Loading, a failure with a retry, or nothing to show: one quiet line. */
export function AdminStatus({
  kind,
  children,
  onRetry,
}: {
  kind: "loading" | "error" | "empty";
  children: ReactNode;
  onRetry?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-y border-line py-3 font-sans">
      <p
        role={
          kind === "error" ? "alert" : kind === "loading" ? "status" : undefined
        }
        className={cn(
          "text-body",
          kind === "error" ? "text-error-ink" : "text-ink-2",
        )}
      >
        {children}
      </p>
      {kind === "error" && onRetry ? (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/** A line of figures, each under its label. Neutral ink: blue is for live. */
export function AdminStats({
  stats,
}: {
  stats: readonly (readonly [label: string, value: number])[];
}) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3 font-sans">
      {stats.map(([label, value]) => (
        <div key={label} className="grid gap-0.5">
          <dt className="text-meta text-ink-3">{label}</dt>
          <dd className="font-display text-title tabular-nums text-ink">
            {value.toLocaleString("en-US")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function IconAction({
  label,
  onClick,
  icon,
  destructive = false,
}: {
  label: string;
  onClick: () => void;
  icon: ReactNode;
  destructive?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(destructive && "text-error-ink hover:bg-error/10")}
    >
      {icon}
    </Button>
  );
}

export function builderVisibilityLabel(builder: BuilderItem): string {
  if (builder.privacy === "link") {
    return "Link-only";
  }
  if (builder.privacy === "public") {
    return builder.showInDirectory === false ? "Public, unlisted" : "Public";
  }
  if (builder.privacy === "encrypted") {
    return "Encrypted";
  }
  return "Private";
}

export function builderVouchPolicy(builder: BuilderItem): string {
  return builder.openTo?.includes("feedback") ? "Open" : "Approved only";
}

export function formatTimestamp(iso: string | null): string {
  if (!iso) {
    return "";
  }
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/**
 * A person as a Face draws them: their own picture when their record holds
 * one (their avatar, else their GitHub picture), else their initials.
 */
export function adminFace(
  name: string,
  picture: { avatarUrl?: string | null; githubUsername?: string | null } = {},
): FacePerson {
  const photo =
    picture.avatarUrl ??
    (picture.githubUsername ? githubPhoto(picture.githubUsername) : null);
  return { name, initials: initials(name) || "?", photo };
}

/** "just now", "12 min ago", "5 h ago", "3 d ago", then the date. */
export function relativeTime(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  if (!iso) {
    return "";
  }
  const at = Date.parse(iso);
  if (Number.isNaN(at)) {
    return "";
  }
  const minutes = Math.max(0, Math.floor((nowMs - at) / 60_000));
  if (minutes < 2) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 14) {
    return `${days} d ago`;
  }
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/** Records a read could not parse and left out: said once, never hidden. */
export function SkippedNote({
  count,
  what,
  consequence = "left out",
}: {
  count: number;
  /** What could not be read, singular and plural. */
  what: readonly [one: string, many: string];
  /** What became of it: "left out" says "and is left out". */
  consequence?: string;
}) {
  if (count <= 0) {
    return null;
  }
  return (
    <p role="status" className="text-meta text-warn-ink tabular-nums">
      {count.toLocaleString("en-US")} {count === 1 ? what[0] : what[1]} could
      not be read
      {consequence === "left out"
        ? ` and ${count === 1 ? "is" : "are"} left out.`
        : `; ${consequence}.`}
    </p>
  );
}

/** A stored time as ISO: a string, a Date, or a serialized Timestamp. */
const storedTimeSchema = z.union([
  z.string(),
  z.date().transform((date) => date.toISOString()),
  z
    .object({ seconds: z.number().optional(), _seconds: z.number().optional() })
    .transform((stamp) => {
      const seconds = stamp.seconds ?? stamp._seconds;
      return seconds === undefined
        ? null
        : new Date(seconds * 1000).toISOString();
    }),
]);

export function isoOf(
  value: string | Date | { seconds?: number; _seconds?: number } | undefined,
): string | null {
  const parsed = storedTimeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** An account status as its tone: fine is quiet, stopped is red. */
export function builderStatusWord(
  status: string | undefined,
): "idle" | "failed" | "building" {
  if (status === "suspended" || status === "deleted") {
    return "failed";
  }
  if (status === "disabled") {
    return "building";
  }
  return "idle";
}
