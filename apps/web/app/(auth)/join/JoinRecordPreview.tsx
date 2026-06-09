"use client";

import { useState } from "react";

import { candidateTrust, type JoinCandidate } from "./JoinShared";

import { Badge, Input } from "@/components/ui-next";
import { Check, Trash2 } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * The record preview shown while the (possibly anonymous) builder collects
 * work. Two honest views of the same client-side data:
 *
 * - Record: the entries as they will read on the work record, each carrying
 *   its provenance (trust label + source + when it entered the record).
 * - Agent view: the JSON-twin shape (`/b/[handle]/json`) those entries take
 *   once published — what an AI co-pilot or hiring agent actually reads.
 *
 * Nothing here is fabricated: both views derive from what the builder pasted,
 * and the agent view is labeled as a preview of a page that goes live only
 * after an explicit publish.
 */

type PreviewView = "record" | "agent";

const TRUST_LABELS: Record<string, string> = {
  sourced_from_github: "Sourced from GitHub",
  extracted_from_document: "Extracted from your document",
  linked_by_builder: "Linked source",
  described_by_builder: "Described by you",
};

function relativeAdded(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 60_000) {
    return "just now";
  }
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `${minutes}m ago` : `${Math.round(minutes / 60)}h ago`;
}

function sourceHost(url: string | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function buildAgentPreview(
  candidates: JoinCandidate[],
  eventName: string | null,
) {
  const included = candidates.filter((c) => c.included && c.title.trim());
  return {
    $preview: "This page exists only after you publish.",
    schema_version: "2026-06-01",
    record: {
      url: "buffaloprojects.com/b/your-handle/json",
      privacy: "private",
    },
    projects: included.map((candidate) => ({
      title: candidate.title.trim(),
      description: candidate.artifact.description?.trim() || null,
      source_url: candidate.artifact.sourceUrl ?? null,
      trust: candidateTrust(candidate),
      added_at: candidate.addedAt,
      ...(eventName ? { origin_event: eventName } : {}),
    })),
  };
}

export function JoinRecordPreview({
  candidates,
  eventName,
  primaryId,
  onToggleInclude,
  onSetTitle,
  onSetPrimary,
  onRemove,
  busyHint,
}: {
  candidates: JoinCandidate[];
  eventName: string | null;
  primaryId: string | null;
  onToggleInclude: (id: string) => void;
  onSetTitle: (id: string, title: string) => void;
  onSetPrimary: (id: string) => void;
  onRemove: (id: string) => void;
  /** True while files are still being read — shapes the empty-state copy. */
  busyHint: boolean;
}) {
  const [view, setView] = useState<PreviewView>("record");
  const includedCount = candidates.filter((c) => c.included).length;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-foreground">
            Your record
          </h3>
          <Badge
            variant="secondary"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            Private
          </Badge>
        </div>
        <div
          className="flex rounded-button border border-border p-0.5"
          role="tablist"
          aria-label="Preview mode"
        >
          {(
            [
              { id: "record", label: "Record" },
              { id: "agent", label: "Agent view" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              onClick={() => setView(tab.id)}
              className={cn(
                "rounded-[6px] px-2 py-1 text-[11px] font-medium transition-colors",
                view === tab.id
                  ? "bg-foreground text-background"
                  : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {eventName && (
        <p className="mb-3 flex items-center gap-1.5 text-[11.5px] text-foreground-secondary">
          <span
            aria-hidden
            className="inline-block size-1.5 rounded-full bg-success"
          />
          From {eventName} — the event stays attached as where this work
          started.
        </p>
      )}

      {candidates.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-3 py-10 text-center text-[12px] leading-5 text-foreground-secondary">
          {busyHint
            ? "Reading your files…"
            : "Paste a link, drop a file, or describe one shipped thing — your record builds here as you add."}
        </p>
      ) : view === "agent" ? (
        <div>
          <pre className="max-h-[340px] overflow-auto rounded-card border border-border bg-card/40 p-3 font-mono text-[11px] leading-[1.55] text-foreground-secondary">
            {JSON.stringify(buildAgentPreview(candidates, eventName), null, 2)}
          </pre>
          <p className="mt-2 text-[11.5px] leading-5 text-foreground-tertiary">
            What an AI agent reads at your JSON twin once you publish. Each
            entry carries its trust source — agents can tell linked work from
            claims.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {candidates.map((candidate) => {
            const host = sourceHost(candidate.artifact.sourceUrl);
            return (
              <li
                key={candidate.id}
                className={cn(
                  "flex items-start gap-2.5 py-3 transition-opacity first:pt-0",
                  !candidate.included && "opacity-45",
                )}
              >
                <button
                  type="button"
                  onClick={() => onToggleInclude(candidate.id)}
                  aria-pressed={candidate.included}
                  aria-label={candidate.included ? "Exclude" : "Include"}
                  className={cn(
                    "mt-1 flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-colors",
                    candidate.included
                      ? "border-success bg-success text-success-foreground"
                      : "border-border-strong bg-transparent",
                  )}
                >
                  {candidate.included && (
                    <Check className="size-3" strokeWidth={3} />
                  )}
                </button>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Input
                    value={candidate.title}
                    onChange={(e) => onSetTitle(candidate.id, e.target.value)}
                    aria-label="Work title"
                    className="h-7 border-transparent bg-transparent px-0 text-[13.5px] font-medium focus-visible:border-border focus-visible:bg-card focus-visible:px-2"
                  />
                  <p className="text-[10.5px] leading-4 text-foreground-tertiary">
                    {TRUST_LABELS[candidateTrust(candidate)]}
                    {host && (
                      <>
                        {" · "}
                        <span className="font-mono">{host}</span>
                      </>
                    )}
                    {" · "}
                    {relativeAdded(candidate.addedAt)}
                  </p>
                  <label
                    className={cn(
                      "flex items-center gap-1 text-[10.5px] text-foreground-tertiary",
                      candidate.included
                        ? "cursor-pointer"
                        : "cursor-not-allowed",
                      primaryId === candidate.id && "text-success",
                    )}
                  >
                    <input
                      type="radio"
                      name="primary-work"
                      checked={primaryId === candidate.id}
                      disabled={!candidate.included}
                      onChange={() => onSetPrimary(candidate.id)}
                      className="size-3 accent-success"
                    />
                    Lead work
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(candidate.id)}
                  aria-label="Remove"
                  className="mt-1 text-foreground-tertiary transition-colors hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {includedCount > 0 && (
        <p className="mt-3 text-right font-mono text-[11px] tabular-nums text-foreground-secondary">
          {includedCount} in the record
        </p>
      )}
    </div>
  );
}
