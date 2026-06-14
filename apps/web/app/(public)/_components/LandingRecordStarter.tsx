"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useTransitionRouter } from "next-view-transitions";
import { type KeyboardEvent, useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge, Button, Textarea } from "@/components/ui-next";
import {
  ArrowRight,
  Check,
  FileText,
  Github,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
} from "@/icons";
import { EASE } from "@/lib/animations";
import {
  candidateTrust,
  JOIN_DRAFT_KEY,
  type JoinCandidate,
  type JoinDraft,
} from "@/lib/joinDraft";
import { detectSource } from "@/lib/sourceDetection";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { COLOR_PRIMITIVES } from "@/tokens/primitives/colors";
import { logger } from "@/utils/logger";

// Trust vocabulary, mirroring the join preview and the live JSON twin. The
// landing shows the same honest provenance the record will carry — a linked
// source is never dressed up as a sourced one.
const TRUST_LABELS: Record<string, string> = {
  sourced_from_github: "Sourced from GitHub",
  extracted_from_document: "Extracted from your document",
  linked_by_builder: "Linked source",
  described_by_builder: "Described by you",
};

const TRUST_ICONS: Record<string, typeof Github> = {
  sourced_from_github: Github,
  extracted_from_document: FileText,
  linked_by_builder: Link2,
  described_by_builder: MessageSquare,
};

// Best-guess icon for the pending row, from the client-side source detection —
// so the row that lands the instant you hit Add already looks like the thing
// you pasted, before the parse resolves.
function pendingIcon(kind: string): typeof Github {
  if (kind === "github") {
    return Github;
  }
  if (kind === "resume" || kind === "document") {
    return FileText;
  }
  if (kind === "text") {
    return MessageSquare;
  }
  return Link2;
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

function normKey(raw: string): string {
  const t = raw.trim().toLowerCase();
  const url = t.replace(/\/+$/, "");
  return /^https?:\/\//.test(t) || /\b[\w-]+\.\w{2,}\b/.test(t)
    ? url
    : `text:${t.replace(/\s+/g, " ")}`;
}

// View-model for a row in the record. A pending row lands optimistically the
// instant the builder hits Add; it resolves into a ready row when the real
// parse returns (or is dropped on error). Only ready rows carry into the draft.
type Entry =
  | {
      kind: "pending";
      id: string;
      key: string;
      raw: string;
      sourceKind: string;
    }
  | { kind: "ready"; id: string; key: string; candidate: JoinCandidate };

/**
 * The landing hero, as a tool instead of a pitch. A visitor pastes a link or
 * describes one shipped thing; it parses through the public, IP rate-limited
 * artifact API (the same path /join uses anonymously — no new surface), and
 * the record assembles in view — the paste lands instantly as a pending row,
 * then resolves with its title and provenance snapping into place. "Keep this
 * record" hands the already-parsed candidates to /join via the shared
 * sessionStorage draft, so the account is the keep-gate and nothing is
 * re-parsed on the way in.
 */
export function LandingRecordStarter() {
  const router = useTransitionRouter();
  const reduce = useReducedMotion();

  const [entries, setEntries] = useState<Entry[]>([]);
  const [pasteValue, setPasteValue] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [handingOff, setHandingOff] = useState(false);

  const idRef = useRef(0);
  const nextId = () => `c${Date.now().toString(36)}-${(idRef.current += 1)}`;

  const liveSource = detectSource(pasteValue);
  const ready = entries.filter(
    (e): e is Extract<Entry, { kind: "ready" }> => e.kind === "ready",
  );
  const pendingCount = entries.length - ready.length;
  const readyCount = ready.length;

  const parsePaste = useCallback(async () => {
    const input = pasteValue.trim();
    if (!input) {
      return;
    }

    const key = normKey(input);
    if (entries.some((e) => e.key === key)) {
      toast.info("Already in your record — skipped the duplicate.");
      return;
    }

    // Optimistic: the row lands immediately, the input clears, the parse runs
    // in the background. The record responds before the network does.
    const id = nextId();
    const sourceKind = liveSource.kind === "empty" ? "text" : liveSource.kind;
    setEntries((cur) => [
      ...cur,
      { kind: "pending", id, key, raw: input, sourceKind },
    ]);
    setPasteValue("");

    try {
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: input.slice(0, 4096) }),
      });
      if (!res.ok) {
        setEntries((cur) => cur.filter((e) => e.id !== id));
        toast.error(
          res.status === 429
            ? "Busy right now — give it a minute and try again."
            : "Couldn't read that. Try a link or a short description.",
        );
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      const candidate: JoinCandidate = {
        id,
        source: "paste",
        title: artifact.title,
        artifact,
        included: true,
        addedAt: new Date().toISOString(),
      };
      setEntries((cur) =>
        cur.map((e) =>
          e.id === id
            ? {
                kind: "ready",
                id,
                key: normKey(artifact.sourceUrl ?? artifact.title),
                candidate,
              }
            : e,
        ),
      );
      setFlashId(id);
      setTimeout(() => setFlashId((f) => (f === id ? null : f)), 1200);
    } catch (err) {
      logger.error("Landing paste parse failed:", err);
      setEntries((cur) => cur.filter((e) => e.id !== id));
      toast.error("Network hiccup. Try again.");
    }
  }, [pasteValue, entries, liveSource.kind]);

  const removeEntry = (id: string) =>
    setEntries((cur) => cur.filter((e) => e.id !== id));

  // Hand the assembled record to /join. Everything is already parsed, so the
  // claim flow restores it instantly and goes straight to "keep it."
  const keepRecord = useCallback(() => {
    if (readyCount === 0 || pendingCount > 0 || handingOff) {
      return;
    }
    setHandingOff(true);
    try {
      const candidates = ready.map((e) => e.candidate);
      const draft: JoinDraft = {
        candidates,
        primaryId: candidates[0]?.id ?? null,
        ref: null,
      };
      sessionStorage.setItem(JOIN_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Storage blocked — /join still loads. Push anyway.
    }
    router.push("/join");
  }, [ready, readyCount, pendingCount, handingOff, router]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void parsePaste();
    }
  };

  const hasRows = entries.length > 0;

  return (
    <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-[1fr_minmax(360px,440px)] lg:items-start lg:gap-12">
      {/* Left: the question, the command surface, the keep-gate */}
      <div className="flex flex-col">
        <Textarea
          value={pasteValue}
          onChange={(e) => setPasteValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="A repo, a Devpost link, a live URL, a doc — or one sentence about what you shipped…"
          rows={2}
          aria-label="What you're building"
          className="text-[14px]"
        />

        <div className="mt-2.5 flex items-center justify-between gap-3">
          {/* Honest live marker: client-side detection of what was typed
              (DESIGN.md) — a text marker, never fabricated activity. */}
          <p
            className="min-h-4 text-[12px] leading-4 text-foreground-tertiary"
            aria-live="polite"
          >
            {pasteValue.trim() && liveSource.kind !== "empty" && (
              <>
                <span
                  className={cn(
                    "font-medium",
                    liveSource.variant === "success"
                      ? "text-success"
                      : "text-foreground-secondary",
                  )}
                >
                  {liveSource.label} detected
                </span>
                {" — "}
                {liveSource.helper}
              </>
            )}
          </p>
          <Button
            type="button"
            variant={pasteValue.trim() ? "primary" : "secondary"}
            size="md"
            className="shrink-0"
            disabled={!pasteValue.trim()}
            rightIcon={
              pasteValue.trim() ? (
                <kbd className="ml-0.5 rounded-[4px] border border-current/25 px-1 font-mono text-[10px] leading-none opacity-70">
                  ↵
                </kbd>
              ) : undefined
            }
            onClick={() => void parsePaste()}
          >
            {hasRows ? "Add another" : "Add to record"}
          </Button>
        </div>

        {readyCount > 0 ? (
          <div className="mt-7 flex flex-col gap-3">
            <Button
              type="button"
              size="lg"
              rightIcon={<ArrowRight />}
              isLoading={handingOff}
              disabled={pendingCount > 0}
              onClick={keepRecord}
            >
              {pendingCount > 0
                ? "Reading…"
                : `Keep ${readyCount === 1 ? "this record" : `${readyCount} items`}`}
            </Button>
            <p className="flex items-center gap-1.5 text-[12.5px] text-foreground-secondary">
              <Lock
                className="size-3.5 shrink-0 text-success"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              Claim it to keep — it stays private until you publish.
            </p>
          </div>
        ) : (
          <p className="mt-5 max-w-[46ch] text-[13.5px] leading-[1.55] text-foreground-secondary">
            No account needed to start. Watch it become a record you can send —
            for vouches, mentors, and opportunities. Works for anything you
            build: code, hardware, research, design, civic.
          </p>
        )}
      </div>

      {/* Right: the record, assembling in view */}
      <RecordPreview
        entries={entries}
        readyCount={readyCount}
        flashId={flashId}
        reduce={!!reduce}
        onRemove={removeEntry}
      />
    </div>
  );
}

function RecordPreview({
  entries,
  readyCount,
  flashId,
  reduce,
  onRemove,
}: {
  entries: Entry[];
  readyCount: number;
  flashId: string | null;
  reduce: boolean;
  onRemove: (id: string) => void;
}) {
  const alive = entries.length > 0;
  return (
    <div
      className={cn(
        "rounded-shell border bg-card p-4 transition-colors duration-500 sm:p-5",
        alive ? "border-border-strong" : "border-border",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {/* Live dot: brand blue once the record is alive, quiet otherwise. */}
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full transition-colors duration-500",
              alive ? "bg-success" : "bg-border-strong",
            )}
          />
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
        {readyCount > 0 && (
          <span className="relative font-mono text-[11px] tabular-nums text-foreground-secondary">
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={readyCount}
                initial={reduce ? false : { y: -8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduce ? { opacity: 0 } : { y: 8, opacity: 0 }}
                transition={{ duration: 0.18, ease: EASE.out }}
                className="inline-block"
              >
                {readyCount} item{readyCount === 1 ? "" : "s"}
              </m.span>
            </AnimatePresence>
          </span>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-card border border-dashed border-border px-4 py-7">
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
          <p className="mt-4 text-center text-[12.5px] leading-5 text-foreground-secondary">
            Your record builds here as you add work.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          <AnimatePresence initial={false}>
            {entries.map((entry) => (
              <m.li
                key={entry.id}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={
                  reduce
                    ? { opacity: 0 }
                    : { opacity: 0, y: -6, transition: { duration: 0.16 } }
                }
                transition={{ duration: 0.24, ease: EASE.out }}
                className={cn(
                  "-mx-2 flex items-start gap-2.5 rounded-control px-2 py-3 transition-[background-color] duration-700 first:pt-0",
                  flashId === entry.id && "bg-success/[0.08]",
                )}
              >
                <EntryRow entry={entry} reduce={reduce} onRemove={onRemove} />
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

function EntryRow({
  entry,
  reduce,
  onRemove,
}: {
  entry: Entry;
  reduce: boolean;
  onRemove: (id: string) => void;
}) {
  if (entry.kind === "pending") {
    const Icon = pendingIcon(entry.sourceKind);
    return (
      <>
        <Icon
          className="mt-0.5 size-4 shrink-0 text-foreground-tertiary"
          strokeWidth={1.8}
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="truncate text-[13.5px] font-medium leading-snug text-foreground/55">
            {entry.raw}
          </p>
          {/* Provenance-incoming: a real "reading" state tied to the in-flight
              parse, not ambient animation. */}
          <span className="flex items-center gap-1.5 text-[10.5px] leading-4 text-foreground-tertiary">
            <Loader2
              className="size-3 shrink-0 animate-spin"
              aria-hidden="true"
            />
            Reading the source…
          </span>
        </div>
      </>
    );
  }

  const { candidate } = entry;
  const host = sourceHost(candidate.artifact.sourceUrl);
  const trust = candidateTrust(candidate);
  const TrustIcon = TRUST_ICONS[trust] ?? Link2;
  return (
    <>
      {/* Trust icon confirms blue for a beat as it lands, then settles. */}
      <m.span
        initial={reduce ? false : { color: COLOR_PRIMITIVES.blue[500] }}
        animate={{ color: COLOR_PRIMITIVES.neutral[500] }}
        transition={{ duration: 1.1, ease: EASE.gentle, delay: 0.15 }}
        className="mt-0.5 shrink-0"
        aria-hidden="true"
      >
        <TrustIcon className="size-4" strokeWidth={1.8} />
      </m.span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <m.p
          initial={reduce ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE.out }}
          className="truncate text-[13.5px] font-medium leading-snug text-foreground"
        >
          {candidate.title}
        </m.p>
        {/* Provenance snaps in a beat after the title — the "system confirmed
            a fact" reveal. */}
        <m.p
          initial={reduce ? false : { opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.26, ease: EASE.gentle, delay: 0.12 }}
          className="flex items-center gap-1 truncate text-[10.5px] leading-4 text-foreground-tertiary"
        >
          <Check
            className="size-3 shrink-0 text-success"
            strokeWidth={2.4}
            aria-hidden="true"
          />
          {TRUST_LABELS[trust] ?? "Linked source"}
          {host && (
            <>
              {" · "}
              <span className="font-mono">{host}</span>
            </>
          )}
        </m.p>
      </div>
      <button
        type="button"
        onClick={() => onRemove(entry.id)}
        aria-label={`Remove ${candidate.title}`}
        className="mt-0.5 text-[11px] text-foreground-tertiary transition-colors hover:text-destructive"
      >
        Remove
      </button>
    </>
  );
}
