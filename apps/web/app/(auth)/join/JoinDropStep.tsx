"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DROP — the new front door (rebuild 2026-06-15). ONE input, no workbench.
//
// Supersedes JoinWorkStep's dense two-column form. A single DropField takes
// anything (paste a link / drop a file / pick files), GitHub is a quiet
// SECONDARY affordance (never a gate), and a calm running list of what's been
// added sits beneath — text rows, no toggles, no primary radio. Curation does
// not happen here anymore; it happens once, on the BECOME surface, after
// synthesis. One button when ≥1 item: "Build my record."
//
// All the real ingest (anonymous + IP rate-limited parse/extract APIs, file
// reading, dedup) is preserved verbatim from the old work step — only the
// surface around it changed.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { type JoinCandidate } from "./JoinShared";

import { CatchItem, CatchList } from "@/components/motion";
import { Button, Display, DropField } from "@/components/ui-next";
import {
  FileText,
  Github,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  X,
} from "@/icons";
import { consumeJoinInputs } from "@/lib/joinSeed";
import { assembleNamed, type NamedDroppedFile } from "@/lib/readDroppedFiles";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { logger } from "@/utils/logger";

const EXTRACTABLE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

// PDFs/images go to paid LLM extraction individually (public quota: 10/hour
// per IP). Everything else folds into ONE text bundle and ONE parse call.
const EXTRACT_CAP = 4;

type FileJobStatus = "reading" | "extracting" | "done" | "error";

interface FileJob {
  id: string;
  name: string;
  status: FileJobStatus;
  pct: number;
  found: number;
  error?: string;
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  return (await getAuth().currentUser?.getIdToken()) ?? null;
}

function fileToBase64(
  file: File,
  onProgress: (pct: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      }
    };
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read file"));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

// One quiet glyph per source kind — calm register, never a colored badge.
function SourceGlyph({ type }: { type: ParsedArtifact["type"] }) {
  const Icon =
    type === "github"
      ? Github
      : type === "url"
        ? Globe
        : type === "image"
          ? ImageIcon
          : FileText;
  return (
    <Icon
      className="size-3.5 shrink-0 text-foreground-tertiary"
      strokeWidth={1.7}
      aria-hidden="true"
    />
  );
}

/**
 * DROP (paste-first). Collects work candidates — anonymously when no account
 * exists yet, or authenticated for returning builders. Saving happens later in
 * the orchestrator, after synthesis (BECOME) and the claim (KEEP).
 */
export function JoinDropStep({
  mode,
  candidates,
  setCandidates,
  eventName,
  justConnectedGithub,
  onBuild,
  onSeedsParsed,
  onSkipToAccount,
  building,
}: {
  mode: "anonymous" | "authed";
  candidates: JoinCandidate[];
  setCandidates: (
    update: (current: JoinCandidate[]) => JoinCandidate[],
  ) => void;
  /** Resolved event name when arriving via /join?ref=[event-slug]. */
  eventName: string | null;
  justConnectedGithub?: boolean;
  /** Fire synthesis + advance to BECOME. */
  onBuild: () => void;
  /** Landing seeds finished parsing — lets the orchestrator auto-advance. */
  onSeedsParsed?: () => void;
  /** "Nothing to show yet" — jump straight to the claim step (bare account). */
  onSkipToAccount?: () => void;
  /** True while the orchestrator is busy (authed returning builders save here). */
  building: boolean;
}) {
  const idRef = useRef(0);
  const nextId = () => `c${Date.now().toString(36)}-${(idRef.current += 1)}`;

  const [value, setValue] = useState("");
  const [parsing, setParsing] = useState(false);
  const [fileJobs, setFileJobs] = useState<FileJob[]>([]);
  const [connecting, setConnecting] = useState(false);
  // True when the visitor arrived here from the landing composer (seeds in
  // hand). The landing already did the composing, so /join leads with the
  // record + build, NOT a second "start here" composer hero. A cold arrival
  // (nav, direct link, event ?ref) keeps the composer as the entry. Seeded on
  // first mount and stays sticky for this DROP session.
  const [seeded, setSeeded] = useState(false);

  // Defer composer autofocus on a COLD arrival so the editorial headline lands
  // first (and the mobile keyboard doesn't pop over the hero before it's read).
  // On a wide pointer-fine viewport we focus after first paint; on small/touch
  // viewports we never auto-pop the keyboard.
  const [autoFocusComposer, setAutoFocusComposer] = useState(false);
  useEffect(() => {
    if (seeded || typeof window === "undefined") {
      return;
    }
    let wideFinePointer = true;
    try {
      const mq = window.matchMedia?.("(min-width: 768px) and (pointer: fine)");
      if (mq && typeof mq.matches === "boolean") {
        wideFinePointer = mq.matches;
      }
    } catch {
      // matchMedia unavailable (e.g. jsdom) — fall through and focus.
    }
    if (!wideFinePointer) {
      return;
    }
    const t = window.setTimeout(() => setAutoFocusComposer(true), 220);
    return () => window.clearTimeout(t);
  }, [seeded]);

  // Warn before tab close if anonymous with unsaved work — the draft is
  // sessionStorage-only and vanishes when the tab closes.
  useEffect(() => {
    if (mode !== "anonymous" || candidates.length === 0) {
      return;
    }
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [mode, candidates]);

  // Same link pasted/dropped twice → one entry, not duplicate API noise. Every
  // added candidate is `included` (curation now happens once, on BECOME).
  const addCandidates = useCallback(
    (artifacts: ParsedArtifact[], source: JoinCandidate["source"]) => {
      if (artifacts.length === 0) {
        return;
      }
      const normalize = (url: string | undefined) =>
        url ? url.trim().toLowerCase().replace(/\/+$/, "") : null;
      setCandidates((current) => {
        const existing = new Set(
          current.map((c) => normalize(c.artifact.sourceUrl)).filter(Boolean),
        );
        const fresh = artifacts.filter((artifact) => {
          const key = normalize(artifact.sourceUrl);
          if (key && existing.has(key)) {
            return false;
          }
          if (key) {
            existing.add(key);
          }
          return true;
        });
        if (fresh.length < artifacts.length) {
          toast.info("Already in your record — skipped the duplicate.");
        }
        if (fresh.length === 0) {
          return current;
        }
        return [
          ...current,
          ...fresh.map((artifact) => ({
            id: nextId(),
            source,
            title: artifact.title,
            artifact,
            ...(source === "github" && artifact.sourceUrl
              ? { repoUrl: artifact.sourceUrl }
              : {}),
            included: true,
            addedAt: new Date().toISOString(),
          })),
        ];
      });
    },
    [setCandidates],
  );

  const removeCandidate = (id: string) =>
    setCandidates((current) => current.filter((c) => c.id !== id));

  // ── Paste / describe ───────────────────────────────────────────────────
  // Core parse: one raw input → one candidate. No `value`/`parsing` coupling, so
  // it is safe to await in a loop (the landing hands off several at once).
  const parseInput = useCallback(
    async (raw: string) => {
      const input = raw.trim();
      if (!input) {
        return;
      }
      try {
        const res = await fetch("/api/artifacts/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: input.slice(0, 4096) }),
        });
        if (!res.ok) {
          toast.error(
            res.status === 429
              ? "Rate limit hit — wait a minute and try again."
              : "Couldn't read that. Try a link or a short description.",
          );
          return;
        }
        const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
        const detectedSource: JoinCandidate["source"] =
          artifact.type === "github" ? "github" : "paste";
        addCandidates([artifact], detectedSource);
      } catch (err) {
        logger.error("Paste parse failed:", err);
        toast.error("Network error. Try again.");
      }
    },
    [addCandidates],
  );

  const parsePaste = useCallback(
    async (rawInput?: string) => {
      const input = (rawInput ?? value).trim();
      if (!input || parsing) {
        return;
      }
      setParsing(true);
      try {
        await parseInput(input);
        setValue("");
      } finally {
        setParsing(false);
      }
    },
    [value, parsing, parseInput],
  );

  // One-action entry from the landing composer: the visitor's stack of raw
  // sources arrives in hand and is parsed here (never on the landing), so each
  // item lands in the record as its read resolves. consumeJoinInputs is
  // consume-once.
  const seedConsumedRef = useRef(false);
  useEffect(() => {
    // One-shot: StrictMode double-invokes effects in dev, which would parse the
    // seeds twice (the dedup catches it, but the toast is noise). The ref makes
    // consumption strictly idempotent.
    if (seedConsumedRef.current) {
      return;
    }
    seedConsumedRef.current = true;
    const seeds = consumeJoinInputs();
    if (seeds.length === 0) {
      return;
    }
    setSeeded(true);
    setParsing(true);
    void (async () => {
      for (const seed of seeds) {
        await parseInput(seed);
      }
      setParsing(false);
      // The landing's sources are now in the record — tell the orchestrator so
      // it advances into synthesis without a manual click (the seam collapse).
      onSeedsParsed?.();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── File ingest ──────────────────────────────────────────────────────
  const patchJob = (jobId: string) => (next: Partial<FileJob>) =>
    setFileJobs((jobs) =>
      jobs.map((j) => (j.id === jobId ? { ...j, ...next } : j)),
    );

  const processExtractable = async (file: File, jobId: string) => {
    const patch = patchJob(jobId);
    try {
      patch({ status: "reading", pct: 0 });
      const data = await fileToBase64(file, (pct) => patch({ pct }));
      patch({ status: "extracting", pct: 100 });
      const token = await getIdToken();
      const res = await fetch("/api/artifacts/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          data,
          mimeType: file.type,
          filename: file.name,
          multi: true,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        patch({
          status: "error",
          error:
            res.status === 429
              ? "Rate limit hit — try again in an hour."
              : (d.error ?? "Couldn't read file."),
        });
        return;
      }
      const { artifacts } = (await res.json()) as {
        artifacts: ParsedArtifact[];
      };
      addCandidates(artifacts, "file");
      patch({ status: "done", found: artifacts.length });
    } catch (err) {
      logger.error("File extraction failed:", err);
      patch({ status: "error", error: "Couldn't read file." });
    }
  };

  const processTextBundle = async (
    named: NamedDroppedFile[],
    jobId: string,
  ) => {
    const patch = patchJob(jobId);
    try {
      patch({ status: "reading", pct: 40 });
      const read = await assembleNamed(named);
      if (!read.text) {
        patch({
          status: "error",
          error:
            named.length === 1
              ? "No readable text."
              : "No readable text in these files.",
        });
        return;
      }
      patch({ status: "extracting", pct: 100 });
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: read.text.slice(0, 4096) }),
      });
      if (!res.ok) {
        patch({
          status: "error",
          error:
            res.status === 429
              ? "Rate limit hit — wait a minute and try again."
              : "Couldn't parse these files.",
        });
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      addCandidates([artifact], "file");
      patch({ status: "done", found: 1 });
      if (read.skipped.length > 0) {
        toast.info(
          `Read ${read.included.length} file${read.included.length === 1 ? "" : "s"}; skipped ${read.skipped.length} without readable text.`,
        );
      }
    } catch (err) {
      logger.error("File bundle parse failed:", err);
      patch({ status: "error", error: "Couldn't read these files." });
    }
  };

  const ingestFiles = (files: File[]) => {
    // DropField hands back a File[]; keep any folder-relative paths a picker set.
    const named: NamedDroppedFile[] = files.map((file) => ({
      file,
      path: file.webkitRelativePath || file.name,
    }));
    if (named.length === 0) {
      toast.info("Nothing readable in that drop.");
      return;
    }
    const extractables = named.filter((n) =>
      EXTRACTABLE_TYPES.has(n.file.type),
    );
    const textish = named.filter((n) => !EXTRACTABLE_TYPES.has(n.file.type));

    const toExtract = extractables.slice(0, EXTRACT_CAP);
    if (extractables.length > toExtract.length) {
      toast.warning(
        `Reading the first ${EXTRACT_CAP} PDFs/images — add the rest separately. The reader is rate-limited.`,
      );
    }

    const jobs: FileJob[] = toExtract.map(({ file }) => ({
      id: nextId(),
      name: file.name,
      status: "reading",
      pct: 0,
      found: 0,
    }));
    let bundleJob: FileJob | null = null;
    if (textish.length > 0) {
      const withDir = textish.find((n) => n.path.includes("/"));
      const root = withDir?.path.split("/")[0];
      const label =
        textish.length === 1
          ? textish[0]!.file.name
          : root
            ? `${root}/ (${textish.length} files)`
            : `${textish.length} files`;
      bundleJob = {
        id: nextId(),
        name: label,
        status: "reading",
        pct: 0,
        found: 0,
      };
      jobs.push(bundleJob);
    }
    setFileJobs((current) => [...current, ...jobs]);

    toExtract.forEach(({ file }, index) => {
      void processExtractable(file, jobs[index]!.id);
    });
    if (bundleJob) {
      void processTextBundle(textish, bundleJob.id);
    }
  };

  // ── GitHub — quiet secondary affordance, never a gate ──────────────────
  const connectGithub = async () => {
    setConnecting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        setConnecting(false);
        return;
      }
      const res = await fetch(
        `/api/github/connect?returnTo=${encodeURIComponent("/join?github=connected")}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        },
      );
      const data = (await res.json().catch(() => ({}))) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error("Couldn't start GitHub connection.");
        setConnecting(false);
      }
    } catch {
      toast.error("Couldn't start GitHub connection.");
      setConnecting(false);
    }
  };

  useEffect(() => {
    if (justConnectedGithub) {
      toast.success("GitHub connected — paste a repo URL to add it.");
    }
  }, [justConnectedGithub]);

  const busyJobs = fileJobs.some(
    (j) => j.status === "reading" || j.status === "extracting",
  );
  const activeJobs = fileJobs.filter(
    (j) => j.status !== "done" || j.found === 0,
  );
  const count = candidates.length;

  let githubAffordance: ReactNode = null;
  if (mode === "anonymous") {
    githubAffordance = (
      <p className="text-[12px] leading-5 text-foreground-tertiary">
        <Github
          className="mr-1.5 inline size-3.5 -translate-y-px"
          strokeWidth={1.7}
          aria-hidden="true"
        />
        Pasting a repo URL reads it now. The full GitHub picker connects after
        you claim — GitHub is a source, never a requirement.
      </p>
    );
  } else {
    githubAffordance = (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        leftIcon={<Github className="size-3.5" strokeWidth={1.7} />}
        isLoading={connecting}
        onClick={() => void connectGithub()}
      >
        Connect GitHub
      </Button>
    );
  }

  const alive = count > 0 || activeJobs.length > 0;

  // The composer. A COLD arrival leads with it (it's the entry); a SEEDED
  // arrival (came through the landing composer) demotes it to a quiet "add
  // another" sitting below the record they already have — /join never asks the
  // landing's question twice.
  const composerBlock = (
    <div className="w-full max-w-[560px] text-left">
      {seeded && (
        <p className="mb-2 text-[12px] font-medium text-foreground-secondary">
          Add another source
        </p>
      )}
      <DropField
        value={value}
        onValueChange={setValue}
        onSubmit={() => void parsePaste()}
        onFiles={ingestFiles}
        allowFolders
        isLoading={parsing}
        submitLabel="Add"
        autoFocus={autoFocusComposer}
        rows={seeded ? 2 : 3}
        placeholder="Paste a repo, a link, a doc — or describe what you're building…"
        ariaLabel="What you shipped — paste a repo or link, drop a file, or describe it"
      />
      <div className="mt-3 flex items-center justify-center gap-3">
        {githubAffordance}
      </div>
    </div>
  );

  // The record — materializes as work is added (cold), or arrives already
  // populated from the landing's seeds (seeded). Same card language, calm.
  const recordBlock = (
    <div
      className={cn(
        "w-full max-w-[560px] rounded-2xl border bg-card px-5 pb-2 pt-4 text-left transition-colors duration-500",
        alive ? "border-border-strong" : "border-border",
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full transition-colors duration-500",
              // Neutral ink, not blue — the rationed blue light is reserved for
              // the synthesis climax (BECOME), never the cold collection step.
              alive ? "bg-foreground-secondary" : "bg-border-strong",
            )}
          />
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground-secondary">
            A record you can send
          </span>
        </div>
        <span className="flex items-center gap-2 font-mono text-[10.5px] text-foreground-tertiary">
          {count > 0 && (
            <span className="tabular-nums">
              {count} item{count === 1 ? "" : "s"}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Lock className="size-3" strokeWidth={1.9} aria-hidden="true" />
            Private
          </span>
        </span>
      </div>

      {!alive ? (
        // Aspirational rest state — not inert filler. A ghosted skeleton of the
        // shape a filled record takes, so the empty frame STATES what becomes of
        // the work rather than narrating itself. No-filler: this is structure,
        // never system copy claiming value it doesn't have.
        <div aria-hidden className="flex flex-col border-t border-border pt-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 border-b border-border/50 py-2.5 last:border-b-0"
              style={{ opacity: 1 - i * 0.28 }}
            >
              <span className="size-3.5 shrink-0 rounded-sm bg-muted" />
              <span
                className="h-2.5 rounded-full bg-muted"
                style={{ width: `${64 - i * 12}%` }}
              />
            </div>
          ))}
        </div>
      ) : (
        <CatchList as="ul" className="flex flex-col">
          {/* Each parsed item LANDS into the record — the flow's first "work
                caught" moment. The parse is the user's own paste, so the catch
                is neutral (no blue presence beat / TrustMarker). */}
          {candidates.map((c) => (
            <CatchItem
              as="li"
              key={c.id}
              className="group flex items-center gap-3 border-t border-border py-2.5"
            >
              <SourceGlyph type={c.artifact.type} />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                {c.title}
              </span>
              {c.artifact.sourceUrl && (
                <span className="hidden max-w-[42%] truncate font-mono text-[11px] text-foreground-tertiary sm:block">
                  {c.artifact.sourceUrl.replace(/^https?:\/\//, "")}
                </span>
              )}
              <button
                type="button"
                onClick={() => removeCandidate(c.id)}
                aria-label={`Remove ${c.title}`}
                className="shrink-0 rounded-button p-1 text-foreground-tertiary opacity-0 transition-opacity hover:text-foreground focus-blue group-hover:opacity-100"
              >
                <X className="size-3.5" strokeWidth={1.8} />
              </button>
            </CatchItem>
          ))}
          {/* In-flight reads — deterministic, real progress. Plain rows: only
                a settled, parsed item performs the Catch. */}
          {activeJobs.map((job) => (
            <li
              key={job.id}
              className="flex items-center gap-3 border-t border-border py-2.5"
            >
              {job.status === "error" ? (
                <X
                  className="size-3.5 shrink-0 text-destructive"
                  strokeWidth={1.8}
                />
              ) : (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-foreground-tertiary" />
              )}
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-foreground-secondary">
                {job.name}
              </span>
              <span
                className={cn(
                  "shrink-0 text-[11px] tabular-nums",
                  job.status === "error"
                    ? "text-destructive"
                    : "text-foreground-tertiary",
                )}
              >
                {job.status === "reading" && `Reading ${job.pct}%`}
                {job.status === "extracting" && "Reading with AI"}
                {job.status === "error" && (job.error ?? "Failed")}
              </span>
            </li>
          ))}
        </CatchList>
      )}
    </div>
  );

  return (
    <div className="flex flex-col items-center text-center">
      {/* Eyebrow, then the question — one voice with the landing. */}
      <p className="mb-6 font-mono text-[11px] uppercase tracking-[0.2em] text-foreground-tertiary">
        {eventName ?? "Buffalo, NY"}
      </p>
      {/* /join is the CLAIM door, not a second front door — the headline reads
          as "make this real / continue", distinct from the landing's opening
          question, so a cold arrival never feels like starting over. */}
      <Display as="h1" size="lg" className="max-w-[18ch] text-balance">
        {seeded ? "Here's what we read." : "Show what you've shipped."}
      </Display>
      <p className="mt-5 max-w-[48ch] text-[14px] leading-relaxed text-foreground-secondary">
        {seeded
          ? "Add anything else you want on the record — or build it now."
          : "Paste a repo, a link, a doc or résumé — or describe one thing you built. We read it into a record you can send. No account needed yet."}
      </p>

      {/* Cold: compose first, the record fills in beneath. Seeded: the record
          they already built on the landing leads; the composer demotes to a
          quiet "add another" — /join continues the flow, never restarts it. */}
      <div className="mt-8 flex w-full flex-col items-center gap-7">
        {seeded ? (
          <>
            {recordBlock}
            {composerBlock}
          </>
        ) : (
          <>
            {composerBlock}
            {recordBlock}
          </>
        )}
      </div>

      <Button
        type="button"
        variant="primary"
        size="lg"
        block
        // Deliberate "armed, waiting" disabled treatment (matches AuthSubmitButton):
        // a dimmed-but-legible muted slab, never the washed near-white opacity-50
        // slab that out-shouts the live content and fails APCA on its label.
        className="mt-6 max-w-[560px] disabled:bg-muted disabled:text-foreground-secondary disabled:opacity-100"
        disabled={count === 0 || building || busyJobs}
        isLoading={building}
        onClick={onBuild}
      >
        {busyJobs
          ? "Reading your files…"
          : count === 0
            ? "Add work to continue"
            : "Build my record"}
      </Button>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-[12px] text-foreground-secondary">
        <Lock
          className="size-3.5 shrink-0 text-foreground-tertiary"
          strokeWidth={1.9}
          aria-hidden="true"
        />
        Private until you publish — going public is always your call.
      </p>

      {/* The folded-in "just make an account" door (D). Only before any work is
          added — once there's work, the path is Build, not skip. */}
      {mode === "anonymous" && onSkipToAccount && count === 0 && (
        <button
          type="button"
          onClick={onSkipToAccount}
          className="focus-blue mt-5 text-[12.5px] text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Nothing to show yet? Just claim your handle &rarr;
        </button>
      )}
    </div>
  );
}
