"use client";

import { useRouter } from "next/navigation";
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

import { JoinPrivacyNote, JoinStepRail } from "./JoinShared";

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
  Trash2,
  Upload,
  X,
} from "@/icons";
import { readFileList } from "@/lib/readDroppedFiles";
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

interface Candidate {
  id: string;
  source: "github" | "file" | "paste";
  title: string;
  artifact: ParsedArtifact;
  /** github candidates carry the repo url so we can dedupe against the picker. */
  repoUrl?: string;
  included: boolean;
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

function projectBodyFromCandidate(candidate: Candidate, skillCap = 8) {
  const isGithub = candidate.artifact.type === "github";
  const source = candidate.artifact.sourceUrl;
  const topics = candidate.artifact.metadata?.topics ?? [];
  return {
    title: candidate.title.trim(),
    description: candidate.artifact.description?.trim() || undefined,
    githubRepoUrl: isGithub ? source : undefined,
    projectUrl: !isGithub ? source : undefined,
    privacy: "private" as const,
    primarySkills: topics.slice(0, skillCap),
    evidenceBindings: {
      customUrls: (candidate.artifact.evidenceLinks ?? []).filter(Boolean),
    },
  };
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

export function JoinWorkStep({
  handle,
  justConnectedGithub,
  onBack,
}: {
  handle: string;
  justConnectedGithub?: boolean;
  onBack?: () => void;
}) {
  const router = useRouter();
  const idRef = useRef(0);
  const nextId = () => `c${(idRef.current += 1)}`;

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

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
  }, []);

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
  }, [candidates, primaryId]);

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

  // Load the builder to know whether GitHub is already connected.
  useEffect(() => {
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
  }, [loadRepos]);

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
        },
      ];
    });
  };

  const addCandidates = (
    artifacts: ParsedArtifact[],
    source: Candidate["source"],
  ) => {
    if (artifacts.length === 0) {
      return;
    }
    setCandidates((current) => [
      ...current,
      ...artifacts.map((artifact) => ({
        id: nextId(),
        source,
        title: artifact.title,
        artifact,
        included: true,
      })),
    ]);
  };

  // ── File ingest with per-file progress ──────────────────────────────
  const processFile = async (file: File, jobId: string) => {
    const patch = (next: Partial<FileJob>) =>
      setFileJobs((jobs) =>
        jobs.map((j) => (j.id === jobId ? { ...j, ...next } : j)),
      );

    try {
      if (EXTRACTABLE_TYPES.has(file.type)) {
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
          patch({ status: "error", error: d.error ?? "Couldn't read file." });
          return;
        }
        const { artifacts } = (await res.json()) as {
          artifacts: ParsedArtifact[];
        };
        addCandidates(artifacts, "file");
        patch({ status: "done", found: artifacts.length });
        return;
      }

      // Text-like file (README, .md, code): read locally then parse to one item.
      patch({ status: "reading", pct: 50 });
      const list = new DataTransfer();
      list.items.add(file);
      const read = await readFileList(list.files);
      if (!read.text) {
        patch({ status: "error", error: "No readable text." });
        return;
      }
      patch({ status: "extracting", pct: 100 });
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: read.text.slice(0, 4096) }),
      });
      if (!res.ok) {
        patch({ status: "error", error: "Couldn't parse file." });
        return;
      }
      const { artifact } = (await res.json()) as { artifact: ParsedArtifact };
      addCandidates([artifact], "file");
      patch({ status: "done", found: 1 });
    } catch (err) {
      logger.error("File processing failed:", err);
      patch({ status: "error", error: "Couldn't read file." });
    }
  };

  const ingestFiles = (files: File[]) => {
    const jobs: FileJob[] = files.map((file) => ({
      id: nextId(),
      name: file.name,
      status: "reading",
      pct: 0,
      found: 0,
    }));
    setFileJobs((current) => [...current, ...jobs]);
    files.forEach((file, index) => {
      void processFile(file, jobs[index]!.id);
    });
  };

  const onFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      ingestFiles(Array.from(e.target.files));
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) {
      ingestFiles(Array.from(e.dataTransfer.files));
    }
  };

  const parsePaste = async () => {
    const input = pasteValue.trim();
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
        toast.error("Couldn't parse that. Try a link or description.");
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

  const includedCount = candidates.filter((c) => c.included).length;
  const busyJobs = fileJobs.some(
    (j) => j.status === "reading" || j.status === "extracting",
  );

  const submit = async () => {
    const included = candidates.filter((c) => c.included && c.title.trim());
    if (submitting) {
      return;
    }
    // Backstop the disabled submit button: never redirect to /app with zero
    // work items, and say why instead of failing silently.
    if (included.length === 0) {
      toast.error("Select at least one work item to continue.");
      return;
    }
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        setSubmitting(false);
        return;
      }
      const authHeaders = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };

      const primary = included.find((c) => c.id === primaryId) ?? included[0]!;
      const rest = included.filter((c) => c.id !== primary.id);

      // Primary goes through /api/builder so it becomes the default work page
      // (sets defaultProjectId + first work entry) on the freshly-created builder.
      let primaryProjectId: string | null = null;
      const primaryRes = await fetch("/api/builder", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          handle,
          mode: "solo",
          ownershipIntent: "owned",
          artifact: {
            type: primary.artifact.type,
            title: primary.title.trim(),
            description: primary.artifact.description,
            sourceUrl: primary.artifact.sourceUrl,
            rawInput: primary.title.trim(),
            metadata: primary.artifact.metadata,
          },
        }),
      });
      if (primaryRes.ok) {
        const data = (await primaryRes.json().catch(() => ({}))) as {
          defaultProject?: { id?: string };
        };
        primaryProjectId = data.defaultProject?.id ?? null;
      } else {
        const d = (await primaryRes.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(d.error ?? "Couldn't save your primary work.");
        setSubmitting(false);
        return;
      }

      // The rest become additional projects.
      const results = await Promise.allSettled(
        rest.map((candidate) =>
          fetch("/api/builder/projects", {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify(projectBodyFromCandidate(candidate)),
          }),
        ),
      );
      const failed = results.filter(
        (r) =>
          r.status === "rejected" || (r.status === "fulfilled" && !r.value.ok),
      ).length;

      if (failed > 0) {
        toast.warning(
          `Saved your work. ${failed} item${failed === 1 ? "" : "s"} didn't import — add ${failed === 1 ? "it" : "them"} from your workspace.`,
        );
      } else {
        toast.success(
          `Saved ${included.length} work item${included.length === 1 ? "" : "s"} privately.`,
        );
      }
      router.push(primaryProjectId ? `/app/${primaryProjectId}` : "/app");
    } catch (err) {
      logger.error("Work step submit failed:", err);
      toast.error("Couldn't save your work. Try again.");
      setSubmitting(false);
    }
  };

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
        title="Pull in the work worth showing"
        description="Connect GitHub and pick repos, drop résumés or files, or paste a link. Pick what to keep — everything lands privately."
        className="mb-7 max-w-[560px]"
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:items-start lg:gap-10">
        {/* Left: source bands — flat, hairline-divided, no nested cards */}
        <div className="flex flex-col">
          <WorkSection
            index="01"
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
            {!githubUsername ? (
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
                              className={cn(
                                "flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors",
                                checked ? "bg-success/5" : "hover:bg-muted/40",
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

          <WorkSection index="03" title="Link or description">
            <Textarea
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              placeholder="A live URL, or one sentence about what you shipped…"
              rows={2}
              className="text-[13px]"
            />
            <div className="mt-2 flex justify-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!pasteValue.trim() || parsingPaste}
                isLoading={parsingPaste}
                onClick={() => void parsePaste()}
              >
                Add
              </Button>
            </div>
          </WorkSection>
        </div>

        {/* Right: review + finish — flat column, work items as hairline rows */}
        <div className="lg:sticky lg:top-6 lg:border-l lg:border-border lg:pl-8">
          <div className="mb-4 flex items-baseline justify-between">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-foreground">
              Your work
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-foreground-secondary">
              {includedCount} selected
            </span>
          </div>

          {candidates.length === 0 ? (
            <p className="rounded-card border border-dashed border-border px-3 py-10 text-center text-[12px] leading-5 text-foreground-secondary">
              {busyJobs
                ? "Reading your files…"
                : "Connect GitHub, upload, or paste — what you select shows here."}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {candidates.map((candidate) => (
                <li
                  key={candidate.id}
                  className={cn(
                    "flex items-start gap-2.5 py-3 transition-opacity first:pt-0",
                    !candidate.included && "opacity-45",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleInclude(candidate.id)}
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
                      onChange={(e) =>
                        setCandidateTitle(candidate.id, e.target.value)
                      }
                      aria-label="Work title"
                      className="h-7 border-transparent bg-transparent px-0 text-[13.5px] font-medium focus-visible:border-border focus-visible:bg-card focus-visible:px-2"
                    />
                    <div className="flex items-center gap-2.5 text-[10.5px] text-foreground-tertiary">
                      <span className="font-mono uppercase tracking-wide">
                        {candidate.source}
                      </span>
                      <label
                        className={cn(
                          "flex items-center gap-1",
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
                          onChange={() => setPrimaryId(candidate.id)}
                          className="size-3 accent-success"
                        />
                        Lead work
                      </label>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCandidate(candidate.id)}
                    aria-label="Remove"
                    className="mt-1 text-foreground-tertiary transition-colors hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <JoinPrivacyNote className="mt-5" />

          <Button
            type="button"
            variant="primary"
            size="lg"
            block
            className="mt-3"
            disabled={includedCount === 0 || submitting}
            isLoading={submitting}
            onClick={() => void submit()}
          >
            {includedCount === 0
              ? "Select work to continue"
              : `Save ${includedCount} item${includedCount === 1 ? "" : "s"} & finish`}
          </Button>

          {onBack && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="mt-1 w-full text-[12px] hover:bg-transparent"
            >
              ← Back
            </Button>
          )}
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
