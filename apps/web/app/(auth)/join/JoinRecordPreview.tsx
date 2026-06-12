"use client";

import { useEffect, useRef, useState } from "react";

import { candidateTrust, type JoinCandidate } from "./JoinShared";

import { Badge, Input } from "@/components/ui-next";
import { Check, FileText, Github, Link2, MessageSquare, Trash2 } from "@/icons";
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

type PreviewView = "record" | "page" | "agent";

const PREVIEW_ORDER: PreviewView[] = ["record", "page", "agent"];

const TRUST_LABELS: Record<string, string> = {
  sourced_from_github: "Sourced from GitHub",
  extracted_from_document: "Extracted from your document",
  linked_by_builder: "Linked source",
  described_by_builder: "Described by you",
};

// Source-identity icons only (allowed by DESIGN.md) — never decoration.
const TRUST_ICONS: Record<string, typeof Github> = {
  sourced_from_github: Github,
  extracted_from_document: FileText,
  linked_by_builder: Link2,
  described_by_builder: MessageSquare,
};

function relativeAdded(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 60_000) {
    return "just now";
  }
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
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

/**
 * Honest, page-shaped preview of what the builder is assembling — the same
 * lead-work-first hero the public proof page renders, in miniature. Derived
 * entirely from the included candidates; nothing is fabricated and it is
 * framed (browser chrome + caption) as a page that goes live only on publish.
 */
function PagePreview({
  candidates,
  primaryId,
}: {
  candidates: JoinCandidate[];
  primaryId: string | null;
}) {
  const included = candidates.filter((c) => c.included && c.title.trim());
  const lead = included.find((c) => c.id === primaryId) ?? included[0] ?? null;
  const rest = included.filter((c) => c.id !== lead?.id);
  const leadHost = sourceHost(lead?.artifact.sourceUrl);

  return (
    <div>
      <div className="overflow-hidden rounded-card border border-border bg-card/40">
        {/* Browser chrome — signals "this is the webpage your paste becomes." */}
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <span aria-hidden className="flex gap-1">
            <span className="size-1.5 rounded-full bg-border-strong" />
            <span className="size-1.5 rounded-full bg-border-strong" />
            <span className="size-1.5 rounded-full bg-border-strong" />
          </span>
          <span className="truncate font-mono text-[10px] text-foreground-tertiary">
            buffaloprojects.com/b/your-handle
          </span>
        </div>
        <div className="p-4">
          {lead ? (
            <>
              <p className="eyebrow">Lead work</p>
              <h4 className="mt-1 text-[15px] font-semibold leading-snug text-foreground">
                {lead.title}
              </h4>
              {lead.artifact.description?.trim() && (
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-foreground-secondary">
                  {lead.artifact.description.trim()}
                </p>
              )}
              {leadHost && (
                <Badge
                  variant="secondary"
                  appearance="light"
                  size="sm"
                  animated={false}
                  className="mt-2.5 font-mono"
                >
                  {leadHost}
                </Badge>
              )}
              {rest.length > 0 && (
                <div className="mt-4 border-t border-border pt-3">
                  <p className="eyebrow-strong">Also in your record</p>
                  <ul className="mt-2 flex flex-col gap-2">
                    {rest.map((candidate) => {
                      const trust = candidateTrust(candidate);
                      const TrustIcon = TRUST_ICONS[trust] ?? Link2;
                      return (
                        <li
                          key={candidate.id}
                          className="flex items-center gap-2"
                        >
                          <TrustIcon
                            className="size-3 shrink-0 text-foreground-tertiary"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <span className="truncate text-[12px] text-foreground">
                            {candidate.title}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <p className="py-6 text-center text-[12px] text-foreground-secondary">
              Add work and pick a lead — your page hero builds from it.
            </p>
          )}
        </div>
      </div>
      <p className="mt-2 text-[11.5px] leading-5 text-foreground-tertiary">
        A preview of your public page, built from what you added. It stays
        private and goes live only when you publish.
      </p>
    </div>
  );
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
  // Same contract as the continue button: blank-titled items don't count.
  const includedCount = candidates.filter(
    (c) => c.included && c.title.trim(),
  ).length;

  // Flash a freshly parsed entry as it lands — the small "it worked" payoff
  // that makes pasting feel like it *built* something, not just appended a
  // row. Purely visual, derived from real ids. A restored draft (first mount)
  // seeds the seen-set without flashing, so reloads stay calm.
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      candidates.forEach((c) => seenIdsRef.current.add(c.id));
      return;
    }
    const fresh = candidates
      .map((c) => c.id)
      .filter((id) => !seenIdsRef.current.has(id));
    candidates.forEach((c) => seenIdsRef.current.add(c.id));
    if (fresh.length === 0) {
      return;
    }
    setFlashIds(new Set(fresh));
    const timer = setTimeout(() => setFlashIds(new Set()), 1100);
    return () => clearTimeout(timer);
  }, [candidates]);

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
          onKeyDown={(e) => {
            // ARIA tabs keyboard contract: arrows cycle through the tabs.
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              setView((v) => {
                const i = PREVIEW_ORDER.indexOf(v);
                const step = e.key === "ArrowRight" ? 1 : -1;
                return PREVIEW_ORDER[
                  (i + step + PREVIEW_ORDER.length) % PREVIEW_ORDER.length
                ]!;
              });
            }
          }}
        >
          {(
            [
              { id: "record", label: "Record" },
              { id: "page", label: "Page" },
              { id: "agent", label: "Agent view" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              tabIndex={view === tab.id ? 0 : -1}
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
        <p className="mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-foreground-secondary">
            <span
              aria-hidden
              className="inline-block size-1.5 rounded-full bg-success"
            />
            From {eventName}
          </span>
          <span className="mt-1.5 block text-[11px] leading-4 text-foreground-tertiary">
            The event stays attached as where this work started.
          </span>
        </p>
      )}

      {candidates.length === 0 ? (
        <div className="rounded-card border border-dashed border-border px-4 py-6">
          {/* Static ghost of the record shape — not a fake loading state. */}
          <div aria-hidden className="flex flex-col gap-3 opacity-50">
            <div className="flex items-center gap-2.5">
              <div className="size-[18px] rounded-[6px] border border-border" />
              <div className="h-2.5 w-2/3 rounded-full bg-muted" />
            </div>
            <div className="ml-[28px] h-2 w-1/2 rounded-full bg-muted/70" />
            <div className="mt-1 flex items-center gap-2.5">
              <div className="size-[18px] rounded-[6px] border border-border" />
              <div className="h-2.5 w-1/2 rounded-full bg-muted" />
            </div>
            <div className="ml-[28px] h-2 w-2/5 rounded-full bg-muted/70" />
          </div>
          <p className="mt-4 text-center text-[12px] leading-5 text-foreground-secondary">
            {busyHint
              ? "Reading your files…"
              : "Paste a link, drop a file, or describe one shipped thing — your record builds here as you add."}
          </p>
        </div>
      ) : view === "agent" ? (
        <div>
          <pre className="max-h-[340px] overflow-y-auto whitespace-pre-wrap break-words rounded-card border border-border bg-card/40 p-3 font-mono text-[11px] leading-[1.55] text-foreground-secondary">
            {JSON.stringify(buildAgentPreview(candidates, eventName), null, 2)}
          </pre>
          <p className="mt-2 text-[11.5px] leading-5 text-foreground-tertiary">
            The shape your JSON twin takes once saved. Agents can read it once
            you make the record public. Each entry carries its trust source —
            agents can tell linked work from claims.
          </p>
        </div>
      ) : view === "page" ? (
        <PagePreview candidates={candidates} primaryId={primaryId} />
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {candidates.map((candidate) => {
            const host = sourceHost(candidate.artifact.sourceUrl);
            const trust = candidateTrust(candidate);
            const TrustIcon = TRUST_ICONS[trust] ?? Link2;
            return (
              <li
                key={candidate.id}
                className={cn(
                  "-mx-2 flex items-start gap-2.5 rounded-md px-2 py-3 transition-[opacity,background-color] duration-700 first:pt-0",
                  !candidate.included && "opacity-45",
                  flashIds.has(candidate.id) && "bg-success/[0.07]",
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
                  <p className="flex items-center gap-1 text-[10.5px] leading-4 text-foreground-tertiary">
                    <TrustIcon
                      className="size-3 shrink-0"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {TRUST_LABELS[trust]}
                      {host && (
                        <>
                          {" · "}
                          <span className="font-mono">{host}</span>
                        </>
                      )}
                      {" · "}
                      {relativeAdded(candidate.addedAt)}
                    </span>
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
