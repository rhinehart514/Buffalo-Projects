"use client";

/**
 * AgentPresence — makes the agent-readable / agent-writable nature of the
 * record visible. This is the product's most differentiated surface, so it is
 * held to a strict honesty bar:
 *
 *  - Brand blue (`text-primary`) is reserved for the AI / agent identity — it
 *    means "an agent really wrote here", never decoration.
 *  - Counts are only ever real. The write count is `agentEntries.length`
 *    passed by the integrator; the read count is shown ONLY when reads are
 *    actually instrumented (`readsTracked === true`). When reads are not
 *    tracked we say so in one plain line and show no number.
 *  - With zero agent writes, the panel is an honest, inviting empty state —
 *    no fake activity, no invented metrics.
 *
 * The glyph is static. The former looping Bot pulse was removed — a looping
 * affordance implies background "intelligence" that isn't happening and is
 * banned by the Hard Rules (no pulsing affordances). The one legitimate motion
 * in this story is the ambient flash on the touched project card, fired by a
 * real SSE agent write (see WorkspaceProjects). When the live presence channel
 * is genuinely open, a quiet blue "live" marker says so — and only then.
 */

import { ArrowUpRight, Bot, FileJson, Sparkles } from "lucide-react";
import Link from "next/link";

import type { LogEntry } from "../lib/workLog";

interface AgentPresenceProps {
  /** Real entries with `actor.kind === "agent"` (last 30d). */
  agentEntries: LogEntry[];
  /** `agentEntries.length` — the real number of agent-written updates. */
  agentWriteCount: number;
  /** Whether agent reads of the /json record are instrumented. False today. */
  readsTracked: boolean;
  /** Only meaningful — and only rendered — when `readsTracked === true`. */
  agentReadCount?: number;
  /**
   * Whether the live SSE presence channel is genuinely open right now. When
   * true a quiet blue "live" marker appears — honest: presence is live ONLY
   * while the builder's agent and this tab run. Defaults to false (no marker).
   */
  presenceLive?: boolean;
}

const SETTINGS_SOURCES_HREF = "/app/settings#sources";

// Relative time, matching HomeScreen's `timeAgo` idiom: "just now" / "12m ago"
// / "3h ago" / "5d ago" / "2w ago", short month-day past four weeks.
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
  if (seconds < 604800) {
    return `${Math.floor(seconds / 86400)}d ago`;
  }
  if (seconds < 2419200) {
    return `${Math.floor(seconds / 604800)}w ago`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** The brand-blue agent glyph. Static — provenance, not a spinner. */
function AgentGlyph() {
  return (
    <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
      <Bot size={18} strokeWidth={1.5} className="relative" />
    </span>
  );
}

/** Honest reads line. Never renders a number unless reads are truly tracked. */
function ReadsLine({
  readsTracked,
  agentReadCount,
}: Pick<AgentPresenceProps, "readsTracked" | "agentReadCount">) {
  const tracked = readsTracked && typeof agentReadCount === "number";
  return (
    <div className="mt-4 flex items-start gap-2 border-t border-border/50 pt-3">
      <FileJson
        size={13}
        strokeWidth={1.5}
        className="mt-0.5 shrink-0 text-foreground-tertiary"
      />
      {tracked ? (
        <p className="text-[12px] leading-5 text-foreground-secondary">
          <span className="text-primary">{agentReadCount}</span> agent
          {agentReadCount === 1 ? " read" : " reads"} of your machine-readable{" "}
          <code className="rounded bg-muted px-1 py-px text-[11px] text-foreground-secondary">
            /json
          </code>{" "}
          record.
        </p>
      ) : (
        <p className="text-[12px] leading-5 text-foreground-tertiary">
          Agent reads of your machine-readable{" "}
          <code className="rounded bg-muted px-1 py-px text-[11px] text-foreground-secondary">
            /json
          </code>{" "}
          record aren&rsquo;t tracked yet.
        </p>
      )}
    </div>
  );
}

export function AgentPresence({
  agentEntries,
  agentWriteCount,
  readsTracked,
  agentReadCount,
  presenceLive = false,
}: AgentPresenceProps) {
  const hasWrites = agentWriteCount > 0;

  return (
    <div className="rounded-shell border border-border/60 bg-muted/30 p-5">
      {hasWrites ? (
        <>
          <div className="flex items-start gap-3">
            <AgentGlyph />
            <div className="min-w-0">
              <h3 className="flex flex-wrap items-center gap-x-2 text-[15px] font-medium leading-tight text-foreground">
                <span>
                  Your <span className="text-primary">AI co-pilot</span> logged{" "}
                  {agentWriteCount} update{agentWriteCount === 1 ? "" : "s"}
                </span>
                {presenceLive ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-primary">
                    <span
                      className="size-1.5 rounded-full bg-primary"
                      aria-hidden
                    />
                    Live
                  </span>
                ) : null}
              </h3>
              <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                Written straight into your record from your terminal and AI
                tools over MCP — no hand-editing.
              </p>
            </div>
          </div>

          <ul className="mt-4 flex flex-col divide-y divide-border/50">
            {agentEntries.slice(0, 4).map((entry) => (
              <li
                key={entry.id}
                className="flex items-baseline justify-between gap-3 py-2"
              >
                <span className="min-w-0 truncate text-[13px] text-foreground">
                  {entry.title}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-foreground-tertiary">
                  {relativeTime(
                    entry.date instanceof Date
                      ? entry.date
                      : new Date(entry.date),
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <AgentGlyph />
            <div className="min-w-0">
              <h3 className="text-[15px] font-medium leading-tight text-foreground">
                Let an agent keep this record for you
              </h3>
              <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                Connect MCP once and AI tools like Claude and Cursor can write
                your shipped work straight into this record — from the terminal,
                as it happens.
              </p>
            </div>
          </div>

          <Link
            href={SETTINGS_SOURCES_HREF}
            className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary transition-colors hover:text-primary/80"
          >
            <Sparkles size={14} strokeWidth={1.5} />
            Connect MCP
            <ArrowUpRight size={14} strokeWidth={1.5} />
          </Link>
        </>
      )}

      <ReadsLine readsTracked={readsTracked} agentReadCount={agentReadCount} />
    </div>
  );
}
