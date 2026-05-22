import Link from "next/link";

import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui-next";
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
    <Card variant="interactive" padding="lg">
      <CardHeader className="mb-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" appearance="light" size="sm">
            {PROGRAM_CATEGORY_LABELS[program.category]}
          </Badge>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-foreground-tertiary">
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
        <CardTitle as="h3" className="text-[18px]">
          <Link
            href={`/programs/${program.id}`}
            className="underline-offset-4 hover:text-foreground-secondary hover:underline"
          >
            {program.title}
          </Link>
        </CardTitle>
        {program.summary ? (
          <CardDescription className="max-w-[68ch] text-[13.5px]">
            {program.summary.length > 220
              ? `${program.summary.slice(0, 217)}…`
              : program.summary}
          </CardDescription>
        ) : null}
        {program.host || program.postedByHandle ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-foreground-tertiary">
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
              <Badge
                title={`AI-extracted${program.confidence ? ` (confidence ${Math.round(program.confidence * 100)}%)` : ""}`}
                variant="secondary"
                appearance="light"
                size="xs"
                className="font-mono"
              >
                AI extracted
              </Badge>
            ) : null}
          </div>
        ) : null}
      </CardHeader>
    </Card>
  );
}
