"use client";

/**
 * RecordSources — the first-class "filling itself" band.
 *
 * IA floor 1.6 + UXandIA Part 5: Sources are first-class on the record — the
 * visible proof it's alive and filling itself, not a setting tucked away. Each
 * source declares its REAL connection state derived from the builder's own data
 * (GitHub from `githubUsername`, MCP/agent from `hasApiKey`); the CLI shares the
 * MCP key so it never claims green off a key it doesn't have.
 *
 * Differentiated by STATE, not a banned 3-up grid of equals:
 *   - connected → alive, a checkmark + what it feeds (living proof)
 *   - idle      → an invitation to connect (not a muted dead tile)
 *
 * No fabricated "connected" green checks (the prototype's static mistake), and
 * never a pill that claims value it doesn't deliver.
 */

import {
  Check,
  GitBranch,
  Plug,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { Link } from "next-view-transitions";

import { cn } from "@/lib/utils";

type SourceState = "connected" | "idle";

interface SourceDescriptor {
  label: string;
  /** What this source feeds when connected, or the invitation when idle. */
  connectedDetail: string;
  idleDetail: string;
  icon: LucideIcon;
}

const SOURCES: SourceDescriptor[] = [
  {
    label: "GitHub",
    connectedDetail: "Commits + releases become work",
    idleDetail: "Connect it and commits log themselves",
    icon: GitBranch,
  },
  {
    label: "MCP",
    connectedDetail: "Your agent reads + writes the record",
    idleDetail: "Let your AI co-pilot fill the record",
    icon: Plug,
  },
  {
    label: "CLI",
    connectedDetail: "Log work from the terminal",
    idleDetail: "Push updates from your terminal",
    icon: Terminal,
  },
];

export function RecordSources({
  githubConnected,
  agentConnected,
}: {
  githubConnected: boolean;
  /** MCP + CLI both ride the one API key — never green off a key it lacks. */
  agentConnected: boolean;
}) {
  const stateFor = (label: string): SourceState => {
    if (label === "GitHub") {
      return githubConnected ? "connected" : "idle";
    }
    return agentConnected ? "connected" : "idle";
  };

  return (
    <section aria-label="Sources" className="flex flex-col gap-3">
      <p className="eyebrow">Sources · what fills your record</p>
      <ul className="grid gap-2 sm:grid-cols-3">
        {SOURCES.map((source) => {
          const state = stateFor(source.label);
          const Icon = source.icon;
          const connected = state === "connected";
          return (
            <li key={source.label}>
              <Link
                href="/app/settings#sources"
                className={cn(
                  "flex h-full items-start gap-3 rounded-card border p-4 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  connected
                    ? "border-border bg-card hover:border-border-hover"
                    : "border-dashed border-border bg-transparent hover:border-border-hover hover:bg-muted/30",
                )}
              >
                <Icon
                  size={16}
                  strokeWidth={1.8}
                  aria-hidden
                  className={cn(
                    "mt-0.5 shrink-0",
                    connected ? "text-primary" : "text-foreground-tertiary",
                  )}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                    {source.label}
                    {connected ? (
                      <Check
                        size={13}
                        strokeWidth={2.2}
                        className="text-primary"
                        aria-label="connected"
                      />
                    ) : null}
                  </span>
                  <span className="text-[12px] leading-snug text-foreground-secondary">
                    {connected ? source.connectedDetail : source.idleDetail}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
