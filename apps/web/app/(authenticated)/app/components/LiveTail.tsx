"use client";

/**
 * LiveTail — an auto-updating event-stream rendering of the work log.
 *
 * The hub polls for new work every 60s (see useAppData) and exposes a real
 * "Updated Xs ago" label. This component is honest about that:
 *   - Entries present at mount render statically. Only entries that genuinely
 *     appear on a later refresh fade in — so the motion reflects real arrival,
 *     never a fake "everything just streamed in" on every page load.
 *   - The header shows the real refresh label and how many sources are wired
 *     to push, with a calm indicator. It does not claim real-time streaming.
 * Respects prefers-reduced-motion by rendering statically.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { Bot, Github, PenLine, Terminal } from "lucide-react";
import { useEffect, useRef } from "react";

import type { LogActorKind, LogEntry } from "../lib/workLog";

interface LiveTailProps {
  groups: Array<{ label: string; entries: LogEntry[] }>;
  projectTitleFor: (projectId?: string) => string | undefined;
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
  /** Count of sources wired to push work into the record (MCP/GitHub/CLI). */
  sourcesLive: number;
  /** Real "Updated Xs ago" label from the hub's auto-refresh loop. */
  refreshLabel?: string;
}

// ─── Time helper (copied from HomeScreen's timeAgo idiom) ────────────────
// Relative for <24h ("just now" / "12m ago" / "3h ago"); short month-day else.
function relativeTime(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ─── Actor glyph (matches HomeScreen's actorIcon) ────────────────────────
function actorIcon(kind: LogActorKind, size = 14) {
  switch (kind) {
    case "github":
      return <Github size={size} strokeWidth={1.5} />;
    case "agent":
      return <Bot size={size} strokeWidth={1.5} />;
    case "cli":
      return <Terminal size={size} strokeWidth={1.5} />;
    default:
      return <PenLine size={size} strokeWidth={1.5} />;
  }
}

function TailRow({
  entry,
  projectTitle,
  selected,
  onSelect,
  reduceMotion,
  isNew,
}: {
  entry: LogEntry;
  projectTitle?: string;
  selected: boolean;
  onSelect: () => void;
  reduceMotion: boolean;
  /** True only for entries that appeared after mount — they earn the entrance. */
  isNew: boolean;
}) {
  // Agent identity earns brand blue — it is the "an AI wrote here" signal.
  const isAgent = entry.actor.kind === "agent";
  const animateIn = isNew && !reduceMotion;

  return (
    <m.button
      type="button"
      initial={animateIn ? { opacity: 0, y: -6 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: 6 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-start gap-3 rounded-card px-3 py-2 text-left transition-colors ${
        selected
          ? "bg-primary/10 shadow-[inset_2px_0_0_0_hsl(var(--primary))]"
          : "hover:bg-muted/50"
      }`}
    >
      <span
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${
          isAgent
            ? "bg-primary/10 text-primary"
            : "bg-muted text-foreground-secondary"
        }`}
      >
        {actorIcon(entry.actor.kind)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="line-clamp-1 flex-1 text-[13px] text-foreground">
            {entry.title}
          </span>
          {entry.visibility ? (
            <span
              className={`size-1.5 shrink-0 rounded-full ${
                entry.visibility === "public"
                  ? "bg-primary"
                  : "bg-muted-foreground/50"
              }`}
              aria-label={entry.visibility === "public" ? "Public" : "Private"}
            />
          ) : null}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-foreground-secondary">
          <span className="tabular-nums">{relativeTime(entry.date)}</span>
          <span className="opacity-60">{entry.actor.label}</span>
          {projectTitle ? (
            <span className="opacity-60">→ {projectTitle}</span>
          ) : null}
        </span>
      </span>
    </m.button>
  );
}

export function LiveTail({
  groups,
  projectTitleFor,
  selectedEntryId,
  onSelectEntry,
  sourcesLive,
  refreshLabel,
}: LiveTailProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const wired = sourcesLive > 0;

  // Track which entry ids we've already shown. Entries present at mount are
  // seeded as "seen" so they render statically; only ids that appear later
  // (via the hub's 60s refresh) are treated as new and earn the entrance.
  const seenRef = useRef<Set<string> | null>(null);
  const currentIds = groups.flatMap((group) =>
    group.entries.map((entry) => entry.id),
  );
  if (seenRef.current === null) {
    seenRef.current = new Set(currentIds);
  }
  const seenAtRender = seenRef.current;
  useEffect(() => {
    for (const id of currentIds) {
      seenRef.current?.add(id);
    }
  });

  return (
    <div className="flex flex-col gap-4">
      {wired || refreshLabel ? (
        <div className="flex items-center gap-2 px-1">
          {wired ? (
            <span className="relative inline-flex size-2 items-center justify-center">
              {!reduceMotion ? (
                <m.span
                  className="absolute inset-0 rounded-full bg-primary"
                  animate={{ scale: [1, 2.2], opacity: [0.5, 0] }}
                  transition={{
                    duration: 1.6,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                  aria-hidden
                />
              ) : null}
              <span className="relative size-2 rounded-full bg-primary" />
            </span>
          ) : null}
          {wired ? (
            <span className="text-[11px] text-foreground-secondary">
              {sourcesLive} source{sourcesLive === 1 ? "" : "s"} connected
            </span>
          ) : null}
          {refreshLabel ? (
            <span className="text-[11px] text-foreground-tertiary">
              {wired ? "· " : ""}
              {refreshLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <span className="px-3 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
            {group.label}
          </span>
          <AnimatePresence initial={false}>
            {group.entries.map((entry) => (
              <TailRow
                key={entry.id}
                entry={entry}
                projectTitle={projectTitleFor(entry.projectId)}
                selected={entry.id === selectedEntryId}
                onSelect={() => onSelectEntry(entry.id)}
                reduceMotion={reduceMotion}
                isNew={!seenAtRender.has(entry.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
