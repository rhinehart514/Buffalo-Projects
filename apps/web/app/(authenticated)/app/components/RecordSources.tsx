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

import { Check } from "lucide-react";
import { Link } from "next-view-transitions";

import { getTrackKit, type EvidenceTrack } from "../lib/trackKit";

import { cn } from "@/lib/utils";

export function RecordSources({
  evidenceTrack,
  githubConnected,
  agentConnected,
  hasSiteUrl,
}: {
  /** The builder's track — code fills from GitHub/agent/CLI; operators don't. */
  evidenceTrack?: EvidenceTrack;
  githubConnected: boolean;
  /** MCP + CLI both ride the one API key — never green off a key it lacks. */
  agentConnected: boolean;
  /** A project carries a live store/site URL (operator "connected" signal). */
  hasSiteUrl?: boolean;
}) {
  const kit = getTrackKit(evidenceTrack, {
    githubConnected,
    agentConnected,
    hasSiteUrl: Boolean(hasSiteUrl),
  });

  return (
    <section aria-label="Sources" className="flex flex-col gap-3">
      <p className="eyebrow">Sources · what fills your record</p>
      <ul className="grid gap-2 sm:grid-cols-3">
        {kit.sources.map((source) => {
          const Icon = source.icon;
          const connected = source.state === "connected";
          return (
            <li key={source.label}>
              <Link
                href={source.href}
                className="-mx-3 flex h-full items-start gap-3 rounded-overlay px-3 py-2.5 transition-colors hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
                    {source.detail}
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
