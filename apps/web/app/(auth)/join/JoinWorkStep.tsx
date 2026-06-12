"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { JoinRecordPreview } from "./JoinRecordPreview";
import {
  JoinPrivacyNote,
  JoinStepRail,
  type JoinCandidate,
} from "./JoinShared";

import { AuthHeader } from "@/components/auth/FocusShell";
import { Badge, Button, Input, Textarea } from "@/components/ui-next";
import {
  AlertCircle,
  Check,
  FileText,
  Folder,
  Github,
  Loader2,
  Lock,
  Search,
  Upload,
  X,
} from "@/icons";
import { consumeJoinPaste } from "@/lib/joinSeed";
import {
  assembleNamed,
  namedFromDrop,
  namedFromFileList,
  type NamedDroppedFile,
} from "@/lib/readDroppedFiles";
import { detectSource } from "@/lib/sourceDetection";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { logger } from "@/utils/logger";

const EXTRACTABLE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

// Shape returned by GET /api/github/repos (kept local to avoid importing a
// route module just for its type).
interface RepoSummary {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  private: boolean;
  pushed_at: string;
  topics: string[];
  alreadyImported: boolean;
}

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

// Editorial source band: a mono index + an uppercase label over a hairline
// rule. No nested elevated panels — depth comes from the rule, not a card.
function WorkSection({
  index,
  title,
  action,
  children,
}: {
  index: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border py-6 first:border-t-0 first:pt-0">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="font-mono text-[11px] tabular-nums text-foreground-tertiary">
          {index}
        </span>
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-foreground">
          {title}
        </h3>
        {action && <div className="ml-auto flex items-center">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/**
 * Step 1 (paste-first). Collects work candidates — anonymously when no account
 * exists yet (paste + files use the public, IP rate-limited artifact APIs), or
 * authenticated for returning builders (which unlocks the GitHub repo picker).
 * Saving happens in the orchestrator after the claim step, never here.
 */
export function JoinWorkStep({
  mode,
  candidates,
  setCandidates,
  primaryId,
  setPrimaryId,
  eventName,
  justConnectedGithub,
  onContinue,
  continuing,
}: {
  mode: "anonymous" | "authed";
  candidates: JoinCandidate[];
  setCandidates: (
    update: (current: JoinCandidate[]) => JoinCandidate[],
  ) => void;
  primaryId: string | null;
  setPrimaryId: (id: string | null) => void;
  /** Resolved event name when arriving via /join?ref=[event-slug]. */
  eventName: string | null;
  justConnectedGithub?: boolean;
  onContinue: () => void;
  /** True while the orchestrator is saving (authed mode submits directly). */
  continuing: boolean;
}) {
  const idRef = useRef(0);
  const nextId = () => `c${Date.now().toString(36)}-${(idRef.current += 1)}`;

  const [githubUsername, setGithubUsername] = useState<string | null>(null);
  const [repos, setRepos] = useState<RepoSummary[] | null>(null);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState<string | null>(null);
  const [repoSearch, setRepoSearch] = useState("");
  const [connecting, setConnecting] = useState(false);
  // GitHub is one input of many, never a gate. A slow/failing repo load must
  // never trap the builder on a spinner — once dismissed, the picker collapses
  // so file/paste import stays the path forward.
  const [githubPickerDismissed, setGithubPickerDismissed] = useState(false);

  const [fileJobs, setFileJobs] = useState<FileJob[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pasteValue, setPasteValue] = useState("");
  const [parsingPaste, setParsingPaste] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
  }, []);

  // Warn before tab close if the builder is anonymous and has unsaved work.
  // The draft is sessionStorage-only — it vanishes when the tab closes.
  useEffect(() => {
    if (mode !== "anonymous") {
      return;
    }
    const hasDraft = candidates.some((c) => c.included);
    if (!hasDraft) {
      return;
    }
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [mode, candidates]);

  // Keep a valid primary at all times: default to the first included candidate.
  useEffect(() => {
    const included = candidates.filter((c) => c.included);
    if (included.length === 0) {
      if (primaryId !== null) {
        setPrimaryId(null);
      }
      return;
    }
    if (!primaryId || !included.some((c) => c.id === primaryId)) {
      setPrimaryId(included[0]!.id);
    }
  }, [candidates, primaryId, setPrimaryId]);

  const loadRepos = useCallback(async () => {
    setReposLoading(true);
    setReposError(null);
    setGithubPickerDismissed(false);
    // Cap the load: GitHub's API can hang or rate-limit, and an indefinite
    // spinner would block a builder who'd rather use files or a paste.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/github/repos", {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        repos?: RepoSummary[];
        error?: string;
      };
      if (data.ok && Array.isArray(data.repos)) {
        setRepos(data.repos);
      } else if (data.error === "github_disconnected") {
        setGithubUsername(null);
        setRepos(null);
      } else {
        setReposError("Couldn't load your repos. Try again.");
      }
    } catch (err) {
      if (controller.signal.aborted) {
        toast.warning(
          "GitHub is taking a while. Skip it and use files or a paste — you can connect repos later.",
        );
        setReposError("GitHub timed out. Skip it, or retry.");
      } else {
        logger.error("Repo list failed:", err);
        setReposError("Couldn't load your repos. Try again.");
      }
    } finally {
      clearTimeout(timeout);
      setReposLoading(false);
    }
  }, []);

  // Load the builder to know whether GitHub is already connected. Anonymous
  // visitors have no builder — skip entirely (no token round-trips).
  useEffect(() => {
    if (mode !== "authed") {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active || !res.ok) {
          return;
        }
        const data = (await res.json()) as {
          builder?: { githubUsername?: string } | null;
        };
        const username = data.builder?.githubUsername ?? null;
        if (active && username) {
          setGithubUsername(username);
          void loadRepos();
        }
      } catch (err) {
        logger.error("Builder load failed in work step:", err);
      }
    })();
    return () => {
      active = false;
    };
  }, [mode, loadRepos]);

  useEffect(() => {
    if (justConnectedGithub) {
      toast.success("GitHub connected. Pick the repos worth showing.");
    }
  }, [justConnectedGithub]);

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

  const toggleRepo = (repo: RepoSummary) => {
    setCandidates((current) => {
      const existing = current.find((c) => c.repoUrl === repo.html_url);
      if (existing) {
        return current.filter((c) => c.repoUrl !== repo.html_url);
      }
      const artifact: ParsedArtifact = {
        type: "github",
        title: repo.name,
        description: repo.description ?? "",
        sourceUrl: repo.html_url,
        metadata: repo.topics.length
          ? ({ topics: repo.topics } as ParsedArtifact["metadata"])
          : undefined,
        enriched: true,
      };
      return [
        ...current,
        {
          id: nextId(),
          source: "github",
          title: repo.name,
          artifact,
          repoUrl: repo.html_url,
          included: true,
          addedAt: new Date().toISOString(),
        },
      ];
    });
  };

  const addCandidates = (
    artifacts: ParsedArtifact[],
    source: JoinCandidate["source"],
  ) => {
    if (artifacts.length === 0) {
      return;
    }
    const normalize = (url: string | undefined) =>
      url ? url.trim().toLowerCase().replace(/\/+$/, "") : null;
    // Same link pasted/dropped twice → one entry, not duplicate API noise.
    const existing = new Set(
      candidates.map((c) => normalize(c.artifact.sourceUrl)).filter(Boolean),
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
      return;
    }
    setCandidates((current) => [
      ...current,
      ...fresh.map((artifact) => ({
        id: nextId(),
        source,
        title: artifact.title,
        artifact,
        included: true,
        addedAt: new Date().toISOString(),
      })),
    ]);
  };

  // ── File ingest ──────────────────────────────────────────────────────
  // PDFs/images go to paid LLM extraction individually (capped — the public
  // quota is 10/hour per IP). Everything else, including a whole folder,
  // folds into ONE text bundle and ONE parse call — never a call per file.
  const EXTRACT_CAP = 4;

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

  const bundleLabel = (named: NamedDroppedFile[]) => {
    if (named.length === 1) {
      return named[0]!.file.name;
    }
    const withDir = named.find((n) => n.path.includes("/"));
    const root = withDir?.path.split("/")[0];
    return root ? `${root}/ (${named.length} files)` : `${named.length} files`;
  };

  const ingestNamed = (named: NamedDroppedFile[]) => {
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
        `Reading the first ${EXTRACT_CAP} PDFs/images — drop the rest separately. The reader is rate-limited.`,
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
      bundleJob = {
        id: nextId(),
        name: bundleLabel(textish),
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

  const onFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      ingestNamed(namedFromFileList(e.target.files));
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dt = e.dataTransfer;
    if (!dt) {
      return;
    }
    // namedFromDrop walks dropped FOLDERS via the entries API; it must start
    // synchronously here — entries go stale once the handler yields. Its
    // internal fallback to dt.files also runs before any await.
    void namedFromDrop(dt).then(ingestNamed);
  };

  const parsePaste = async (rawInput?: string) => {
    const input = (rawInput ?? pasteValue).trim();
    if (!input || parsingPaste) {
      return;
    }
    setParsingPaste(true);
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
            : "Couldn't parse that. Try a link or description.",
        );
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      addCandidates([artifact], "paste");
      setPasteValue("");
    } catch (err) {
      logger.error("Paste parse failed:", err);
      toast.error("Network error. Try again.");
    } finally {
      setParsingPaste(false);
    }
  };

  // One-action entry from the landing: a visitor-typed "what I shipped"
  // seeded by the hero demo arrives here already in hand — run the same
  // parse they would have triggered by hand. consumeJoinPaste is
  // consume-once (storage cleared on read), so a remount or revisit never
  // re-parses; chips/examples never seed in the first place.
  useEffect(() => {
    const seed = consumeJoinPaste();
    if (!seed) {
      return;
    }
    setPasteValue(seed);
    void parsePaste(seed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setCandidateTitle = (id: string, title: string) =>
    setCandidates((current) =>
      current.map((c) => (c.id === id ? { ...c, title } : c)),
    );

  const toggleInclude = (id: string) =>
    setCandidates((current) =>
      current.map((c) => (c.id === id ? { ...c, included: !c.included } : c)),
    );

  const removeCandidate = (id: string) =>
    setCandidates((current) => current.filter((c) => c.id !== id));

  const includedCount = candidates.filter(
    (c) => c.included && c.title.trim(),
  ).length;
  const busyJobs = fileJobs.some(
    (j) => j.status === "reading" || j.status === "extracting",
  );
  const liveSource = detectSource(pasteValue);

  const filteredRepos = (repos ?? []).filter((repo) => {
    if (!repoSearch.trim()) {
      return true;
    }
    const q = repoSearch.trim().toLowerCase();
    return (
      repo.name.toLowerCase().includes(q) ||
      (repo.description ?? "").toLowerCase().includes(q)
    );
  });
  const selectedRepoUrls = new Set(
    candidates.filter((c) => c.repoUrl).map((c) => c.repoUrl),
  );

  return (
    <div className="flex flex-col">
      <JoinStepRail current="work" />

      <AuthHeader
        title={
          mode === "anonymous"
            ? "Add what you shipped"
            : "Pull in the work worth showing"
        }
        description={
          mode === "anonymous"
            ? "Paste a repo, a Devpost link, a doc or résumé — or describe one shipped thing. This is a draft in this tab only; create an account to save it."
            : "Connect GitHub and pick repos, drop résumés or files, or paste a link. Pick what to keep — everything lands privately."
        }
        className="mb-7 max-w-[560px]"
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:items-start lg:gap-14">
        {/* Left: source bands — flat, hairline-divided, no nested cards */}
        <div className="flex flex-col">
          <WorkSection index="01" title="Link or description">
            <Textarea
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              placeholder="A repo URL, a Devpost project, a live link, or one sentence about what you shipped…"
              rows={2}
              className="text-[13px]"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              {/* Honest live marker: client-side detection of what was typed,
                  per DESIGN.md — a text marker, never fake activity. */}
              <p
                className="min-h-4 text-[11.5px] leading-4 text-foreground-tertiary"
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
                size="sm"
                className="shrink-0"
                disabled={!pasteValue.trim() || parsingPaste}
                isLoading={parsingPaste}
                onClick={() => void parsePaste()}
              >
                Add to record
              </Button>
            </div>
          </WorkSection>

          <WorkSection index="02" title="Files & résumés">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.json,text/*,application/pdf,image/*"
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={onFileInput}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={onFileInput}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragging(false);
              }}
              onDrop={handleDrop}
              className={cn(
                "rounded-card border border-dashed p-5 text-center transition-colors",
                dragging
                  ? "border-success bg-success/5"
                  : "border-border-strong bg-transparent hover:border-border-hover",
              )}
            >
              <Upload
                className="mx-auto mb-2 size-5 text-foreground-tertiary"
                strokeWidth={1.6}
              />
              <p className="text-[13px] font-medium text-foreground">
                Drop a résumé, README, or files
              </p>
              <p className="mt-0.5 text-[11.5px] text-foreground-secondary">
                A résumé splits into separate projects. PDFs &amp; images are
                read by AI.
              </p>
              <div className="mt-3.5 flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileText className="size-3.5" strokeWidth={1.6} />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload files
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Folder className="size-3.5" strokeWidth={1.6} />}
                  onClick={() => folderInputRef.current?.click()}
                >
                  Upload folder
                </Button>
              </div>
            </div>

            {fileJobs.length > 0 && (
              <ul className="mt-4 flex flex-col divide-y divide-border">
                {fileJobs.map((job) => (
                  <li key={job.id} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[12px] text-foreground">
                        {job.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums text-foreground-secondary">
                        {job.status === "extracting" && (
                          <Loader2 className="size-3 animate-spin" />
                        )}
                        {job.status === "reading" && `Reading ${job.pct}%`}
                        {job.status === "extracting" && "Reading with AI"}
                        {job.status === "done" &&
                          `${job.found} item${job.found === 1 ? "" : "s"}`}
                        {job.status === "error" && (job.error ?? "Failed")}
                      </span>
                    </div>
                    <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-border">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-300 ease-out",
                          job.status === "error"
                            ? "bg-destructive"
                            : "bg-success",
                        )}
                        style={{
                          width:
                            job.status === "done" ||
                            job.status === "error" ||
                            job.status === "extracting"
                              ? "100%"
                              : `${Math.max(6, job.pct)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </WorkSection>

          <WorkSection
            index="03"
            title="GitHub"
            action={
              githubUsername ? (
                <Badge
                  variant="success"
                  appearance="light"
                  size="sm"
                  animated={false}
                  className="font-mono"
                >
                  @{githubUsername}
                </Badge>
              ) : null
            }
          >
            {mode === "anonymous" ? (
              <p className="text-[13px] leading-5 text-foreground-secondary">
                The full repo picker connects after you claim your record.
                Pasting a repo URL above reads the same repo now — GitHub is a
                source, never a requirement.
              </p>
            ) : !githubUsername ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-[13px] leading-5 text-foreground-secondary">
                  Pasting a URL grabs one repo. Connecting reads them all, so
                  you pick what&apos;s worth showing.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Github className="size-3.5" strokeWidth={1.6} />}
                  isLoading={connecting}
                  onClick={() => void connectGithub()}
                >
                  Connect GitHub
                </Button>
              </div>
            ) : githubPickerDismissed ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] text-foreground-secondary">
                  GitHub skipped — files and pastes still work.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void loadRepos()}
                >
                  Show repos
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-foreground-tertiary"
                    aria-hidden="true"
                  />
                  <Input
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Search repositories"
                    className="h-9 pl-8 text-[13px]"
                  />
                </div>
                <div className="max-h-[280px] overflow-y-auto rounded-card border border-border bg-card/40">
                  {reposLoading ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-6 text-[12px] text-foreground-secondary">
                      <span className="flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" /> Loading
                        repos…
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        leftIcon={<X className="size-3.5" strokeWidth={1.6} />}
                        onClick={() => setGithubPickerDismissed(true)}
                      >
                        Skip GitHub
                      </Button>
                    </div>
                  ) : reposError ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-4 text-[12px] text-foreground-secondary">
                      {reposError}
                      <span className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setGithubPickerDismissed(true)}
                        >
                          Skip
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void loadRepos()}
                        >
                          Retry
                        </Button>
                      </span>
                    </div>
                  ) : filteredRepos.length === 0 ? (
                    <p className="px-3 py-6 text-center text-[12px] text-foreground-secondary">
                      No repositories match.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {filteredRepos.map((repo) => {
                        const checked = selectedRepoUrls.has(repo.html_url);
                        return (
                          <li key={repo.id}>
                            <button
                              type="button"
                              onClick={() => toggleRepo(repo)}
                              aria-pressed={checked}
                              disabled={repo.alreadyImported}
                              className={cn(
                                "flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors",
                                repo.alreadyImported
                                  ? "cursor-not-allowed opacity-50"
                                  : checked
                                    ? "bg-success/5"
                                    : "hover:bg-muted/40",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-colors",
                                  checked
                                    ? "border-success bg-success text-success-foreground"
                                    : "border-border-strong bg-transparent",
                                )}
                              >
                                {checked && (
                                  <Check className="size-3" strokeWidth={3} />
                                )}
                              </span>
                              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="flex items-center gap-1.5">
                                  <span className="truncate font-mono text-[12.5px] text-foreground">
                                    {repo.name}
                                  </span>
                                  {repo.private && (
                                    <Lock
                                      className="size-3 text-foreground-tertiary"
                                      aria-label="Private"
                                    />
                                  )}
                                  {repo.alreadyImported && (
                                    <span className="rounded-full bg-muted px-1.5 text-[10px] text-foreground-tertiary">
                                      added
                                    </span>
                                  )}
                                </span>
                                {repo.description && (
                                  <span className="line-clamp-1 text-[11.5px] text-foreground-secondary">
                                    {repo.description}
                                  </span>
                                )}
                                {(repo.language || repo.topics.length > 0) && (
                                  <span className="flex items-center gap-2 text-[10.5px] text-foreground-tertiary">
                                    {repo.language && (
                                      <span>{repo.language}</span>
                                    )}
                                    {repo.topics.slice(0, 2).map((t) => (
                                      <span key={t}>#{t}</span>
                                    ))}
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </WorkSection>
        </div>

        {/* Right: the record preview — provenance-led, with the include gate */}
        <div className="lg:sticky lg:top-6 lg:border-l lg:border-border lg:pl-8">
          <JoinRecordPreview
            candidates={candidates}
            eventName={eventName}
            primaryId={primaryId}
            onToggleInclude={toggleInclude}
            onSetTitle={setCandidateTitle}
            onSetPrimary={(id) => setPrimaryId(id)}
            onRemove={removeCandidate}
            busyHint={busyJobs}
          />

          <JoinPrivacyNote className="mt-5" />

          <Button
            type="button"
            variant="primary"
            size="lg"
            block
            className="mt-3"
            disabled={includedCount === 0 || continuing || busyJobs}
            isLoading={continuing}
            onClick={onContinue}
          >
            {busyJobs
              ? "Reading your files…"
              : includedCount === 0
                ? "Add work to continue"
                : mode === "anonymous"
                  ? "Keep this record"
                  : `Save ${includedCount} item${includedCount === 1 ? "" : "s"} & finish`}
          </Button>
        </div>
      </div>

      {candidates.length === 0 && !busyJobs && (
        <p className="mt-4 flex items-center gap-1.5 text-[12px] text-foreground-secondary">
          <AlertCircle className="size-3.5" /> You can always add more work
          later from your workspace.
        </p>
      )}
    </div>
  );
}
