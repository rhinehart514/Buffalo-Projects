import Link from "next/link";

import { labelForSource } from "@/services/programParserService";
import type { Program } from "@/types/program";
import { PROGRAM_CATEGORY_LABELS } from "@/types/program";

interface ProgramCardProps {
  program: Program;
}

function formatDateRange(startAt?: string, endAt?: string): string | null {
  if (!startAt) {
    return null;
  }
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime())) {
    return null;
  }
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    });
  if (!endAt) {
    return fmt(start);
  }
  const end = new Date(endAt);
  if (Number.isNaN(end.getTime())) {
    return fmt(start);
  }
  const sameDay = start.toDateString() === end.toDateString();
  if (sameDay) {
    const time = start.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${fmt(start)} · ${time}`;
  }
  return `${fmt(start)} – ${fmt(end)}`;
}

export function ProgramCard({ program }: ProgramCardProps) {
  const dateLabel = formatDateRange(program.startAt, program.endAt);
  const sourceLabel = labelForSource(program.source);
  return (
    <Link
      href={`/programs/${program.id}`}
      className="group flex flex-col gap-3 bg-background p-5 transition-colors hover:bg-glass-fill md:flex-row md:items-start md:gap-6 md:p-6"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-glass-border bg-glass-fill px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
            {PROGRAM_CATEGORY_LABELS[program.category]}
          </span>
          <span className="font-mono text-[11px] text-foreground-tertiary">
            {sourceLabel}
          </span>
          {dateLabel ? (
            <span className="text-[12px] text-foreground-secondary">
              · {dateLabel}
            </span>
          ) : null}
          {program.location ? (
            <span className="text-[12px] text-foreground-secondary">
              · {program.location}
            </span>
          ) : null}
        </div>
        <h3 className="mt-3 text-[18px] font-semibold leading-[1.25] tracking-[-0.005em] text-foreground transition-colors group-hover:text-primary">
          {program.title}
        </h3>
        {program.summary ? (
          <p className="mt-2 max-w-[68ch] text-[13.5px] leading-[1.55] text-foreground-secondary">
            {program.summary.length > 220
              ? `${program.summary.slice(0, 217)}…`
              : program.summary}
          </p>
        ) : null}
        {program.host || program.postedByHandle ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] text-foreground-tertiary">
            {program.host ? <span>by {program.host}</span> : null}
            {program.postedByHandle ? (
              <span>
                posted by{" "}
                <Link
                  href={`/b/${program.postedByHandle}`}
                  className="font-mono text-foreground-secondary underline-offset-2 hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  @{program.postedByHandle}
                </Link>
              </span>
            ) : null}
            {program.extractedBy === "ai" ? (
              <span
                title={`AI-extracted${program.confidence ? ` (confidence ${Math.round(program.confidence * 100)}%)` : ""}`}
                className="rounded-md border border-glass-border bg-glass-fill px-1.5 py-0.5 font-mono text-[10px] text-foreground-secondary"
              >
                AI extracted
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </Link>
  );
}
