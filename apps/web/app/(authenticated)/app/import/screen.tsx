"use client";

import {
  Bot,
  CheckCircle2,
  FileText,
  Folder,
  Github,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import {
  Badge,
  Button,
  Input,
  PageShell,
  Select,
  Surface,
  Textarea,
} from "@/components/ui-next";
import {
  readDataTransfer,
  readFileList,
  type DroppedTextResult,
} from "@/lib/readDroppedFiles";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { useAuthStore } from "@/stores/authStore";
import type { AITool, Availability, Builder } from "@/types/domain";
import { logger } from "@/utils/logger";

const EXTRACTABLE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const AI_TOOL_OPTIONS: Array<{ value: AITool; label: string }> = [
  { value: "claude", label: "Claude" },
  { value: "chatgpt", label: "ChatGPT" },
  { value: "copilot", label: "Copilot" },
  { value: "cursor", label: "Cursor" },
  { value: "v0", label: "v0" },
  { value: "replit", label: "Replit" },
  { value: "gemini", label: "Gemini" },
  { value: "other", label: "Other" },
];

const OPEN_TO_OPTIONS = [
  { value: "hiring", label: "Hiring" },
  { value: "collab", label: "Collaborating" },
  { value: "mentoring", label: "Mentoring" },
  { value: "feedback", label: "Feedback" },
] as const;

type OpenToValue = (typeof OPEN_TO_OPTIONS)[number]["value"];

interface ParsedProjectDraft {
  title: string;
  description: string;
  repoUrl: string;
  liveUrl: string;
  firstWorkEntry: string;
}

// Subset of GET /api/github/repos response used by the repo importer.
interface GitHubRepoSummary {
  id: number;
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  alreadyImported: boolean;
}

const MAX_REPOS_PER_IMPORT = 10;

function splitList(value: string) {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinList(value: readonly string[] | undefined) {
  return (value ?? []).join(", ");
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read file."));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  return (await getAuth().currentUser?.getIdToken()) ?? null;
}

function draftFromArtifact(artifact: ParsedArtifact): ParsedProjectDraft {
  const sourceUrl = artifact.sourceUrl ?? "";
  return {
    title: artifact.title ?? "",
    description: artifact.description ?? "",
    repoUrl: artifact.type === "github" ? sourceUrl : "",
    liveUrl: artifact.type !== "github" ? sourceUrl : "",
    firstWorkEntry:
      artifact.description?.trim() ||
      (artifact.title ? `Imported ${artifact.title}` : ""),
  };
}

function StatusLine({
  done,
  label,
  detail,
}: {
  done: boolean;
  label: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span
        className={`mt-1 size-2 rounded-full ${done ? "bg-success" : "bg-foreground/25"}`}
      />
      <div>
        <p className="text-[13px] font-medium text-foreground">{label}</p>
        <p className="text-[12px] leading-5 text-foreground-secondary">
          {detail}
        </p>
      </div>
    </div>
  );
}

function TogglePill({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-control border px-3 py-1.5 text-[12px] font-medium transition-colors ${
        selected
          ? "border-success/50 bg-success/10 text-foreground"
          : "border-border bg-background text-foreground-secondary hover:border-border-hover hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function ImportHubScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [builder, setBuilder] = useState<Partial<Builder> | null>(null);
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [school, setSchool] = useState("");
  const [major, setMajor] = useState("");
  const [gradYear, setGradYear] = useState("");
  const [skills, setSkills] = useState("");
  const [targetRoles, setTargetRoles] = useState("");
  const [availability, setAvailability] = useState<Availability | "">("");
  const [openTo, setOpenTo] = useState<OpenToValue[]>([]);
  const [aiTools, setAiTools] = useState<AITool[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const [sourceInput, setSourceInput] = useState("");
  const [sourceNote, setSourceNote] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [artifact, setArtifact] = useState<ParsedArtifact | null>(null);
  const [projectDraft, setProjectDraft] = useState<ParsedProjectDraft>({
    title: "",
    description: "",
    repoUrl: "",
    liveUrl: "",
    firstWorkEntry: "",
  });
  const [creatingProject, setCreatingProject] = useState(false);
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);

  const [repos, setRepos] = useState<GitHubRepoSummary[] | null>(null);
  const [reposLoading, setReposLoading] = useState(false);
  const [selectedRepoIds, setSelectedRepoIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [importingRepos, setImportingRepos] = useState(false);

  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      router.replace("/signin?redirect=/app/import");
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
        if (!active) {
          return;
        }
        if (!res.ok) {
          setLoading(false);
          return;
        }
        const data = (await res.json()) as {
          builder?: Partial<Builder> | null;
        };
        const next = data.builder ?? null;
        setBuilder(next);
        setName(next?.name ?? "");
        setOneLiner(next?.oneLiner ?? "");
        setSchool(next?.schoolName ?? "");
        setMajor(next?.major ?? "");
        setGradYear(next?.gradYear ? String(next.gradYear) : "");
        setSkills(joinList(next?.tags));
        setTargetRoles(joinList(next?.targetRoles));
        setAvailability(next?.availability ?? "");
        setOpenTo(next?.openTo ?? []);
        setAiTools(next?.aiTools ?? []);
      } catch (err) {
        logger.error("Import hub load failed:", err);
        toast.error("Could not load your workspace.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, router, user]);

  const applyDroppedText = (result: DroppedTextResult) => {
    if (!result.text) {
      setSourceNote(
        result.skipped.length
          ? `Skipped ${result.skipped.slice(0, 3).join(", ")}`
          : "No readable text found.",
      );
      return;
    }
    setSourceInput(result.text);
    setArtifact(null);
    setCreatedProjectId(null);
    setSourceNote(
      `Read ${result.included.length} file${result.included.length === 1 ? "" : "s"}${result.truncated ? " · trimmed" : ""}`,
    );
  };

  const extractFile = async (file: File) => {
    setExtracting(true);
    setSourceNote(null);
    setArtifact(null);
    setCreatedProjectId(null);
    try {
      const data = await fileToBase64(file);
      const res = await fetch("/api/artifacts/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data,
          mimeType: file.type,
          filename: file.name,
        }),
      });
      if (!res.ok) {
        const error = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(error.error ?? "Could not read that file.");
        return;
      }
      const parsed = (await res.json()) as { artifact: ParsedArtifact };
      setArtifact(parsed.artifact);
      setSourceInput(
        [
          parsed.artifact.title,
          parsed.artifact.description,
          ...(parsed.artifact.evidenceLinks ?? []),
        ]
          .filter(Boolean)
          .join("\n"),
      );
      setProjectDraft(draftFromArtifact(parsed.artifact));
      setSourceNote(`Read ${file.name}`);
    } catch (err) {
      logger.error("Import hub extraction failed:", err);
      toast.error("Could not read that file.");
    } finally {
      setExtracting(false);
    }
  };

  const ingestFiles = async (files: FileList) => {
    const extractable = Array.from(files).find((file) =>
      EXTRACTABLE_TYPES.has(file.type),
    );
    if (extractable) {
      await extractFile(extractable);
      return;
    }
    applyDroppedText(await readFileList(files));
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const extractable = Array.from(event.dataTransfer.files).find((file) =>
      EXTRACTABLE_TYPES.has(file.type),
    );
    if (extractable) {
      await extractFile(extractable);
      return;
    }
    applyDroppedText(await readDataTransfer(event.dataTransfer));
  };

  const parseSource = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const input = sourceInput.trim();
    if (!input || parsing || extracting) {
      return;
    }
    setParsing(true);
    setArtifact(null);
    setCreatedProjectId(null);
    try {
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: input.slice(0, 4096) }),
      });
      if (!res.ok) {
        const error = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(error.error ?? "Could not parse that source.");
        return;
      }
      const data = (await res.json()) as { artifact: ParsedArtifact };
      setArtifact(data.artifact);
      setProjectDraft(draftFromArtifact(data.artifact));
      setSourceNote("Source parsed");
    } catch (err) {
      logger.error("Import hub parse failed:", err);
      toast.error("Could not parse that source.");
    } finally {
      setParsing(false);
    }
  };

  const saveProfile = async () => {
    if (!builder) {
      toast.error("Import a project to create this profile.");
      return;
    }
    setSavingProfile(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(profilePayload()),
      });
      if (!res.ok) {
        const error = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(error.error ?? "Could not save profile.");
        return;
      }
      toast.success("Profile intake saved");
    } catch (err) {
      logger.error("Import hub profile save failed:", err);
      toast.error("Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const createProject = async () => {
    if (!projectDraft.title.trim() || creatingProject) {
      return;
    }
    setCreatingProject(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const evidenceUrls = [
        ...(artifact?.evidenceLinks ?? []),
        artifact?.sourceUrl,
      ].filter((url): url is string =>
        Boolean(url && /^https?:\/\//i.test(url)),
      );
      if (!builder) {
        const res = await fetch("/api/builder", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...profilePayload(),
            projectTitle: projectDraft.title.trim(),
            projectDescription: projectDraft.description.trim(),
            artifact: artifact
              ? { ...artifact, rawInput: sourceInput.trim().slice(0, 4096) }
              : undefined,
          }),
        });
        if (!res.ok) {
          const error = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(error.error ?? "Could not create profile.");
          return;
        }
        const data = (await res.json()) as {
          builder?: Partial<Builder>;
          defaultProject?: { id?: string };
        };
        setBuilder(data.builder ?? null);
        setCreatedProjectId(data.defaultProject?.id ?? null);
        toast.success("Profile and project imported");
        return;
      }

      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: projectDraft.title.trim(),
          description: projectDraft.description.trim(),
          githubRepoUrl: projectDraft.repoUrl.trim() || undefined,
          projectUrl: projectDraft.liveUrl.trim() || undefined,
          privacy: "link",
          primarySkills: splitList(skills).slice(0, 8),
          evidenceBindings: {
            customUrls: evidenceUrls.filter(
              (url) =>
                url !== projectDraft.repoUrl.trim() &&
                url !== projectDraft.liveUrl.trim(),
            ),
          },
        }),
      });
      if (!res.ok) {
        toast.error("Could not create project.");
        return;
      }
      const data = (await res.json()) as { project?: { id?: string } };
      const projectId = data.project?.id;
      if (projectId && projectDraft.firstWorkEntry.trim()) {
        await fetch("/api/builder/work-entries", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            projectId,
            title: projectDraft.firstWorkEntry.trim(),
            annotation: projectDraft.description.trim(),
            visibility: "private",
          }),
        });
      }
      setCreatedProjectId(projectId ?? null);
      toast.success("Project imported");
    } catch (err) {
      logger.error("Import hub project create failed:", err);
      toast.error("Could not create project.");
    } finally {
      setCreatingProject(false);
    }
  };

  const connectGithub = async () => {
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch(
        `/api/github/connect?returnTo=${encodeURIComponent("/app/import")}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = (await res.json().catch(() => ({}))) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error("Could not start GitHub connection.");
      }
    } catch {
      toast.error("Could not start GitHub connection.");
    }
  };

  const loadGithubRepos = useCallback(async () => {
    setReposLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/github/repos", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        repos?: GitHubRepoSummary[];
      };
      if (data.ok && Array.isArray(data.repos)) {
        setRepos(data.repos);
      }
    } catch (err) {
      logger.error("Import hub repo list failed:", err);
    } finally {
      setReposLoading(false);
    }
  }, []);

  // Once GitHub is connected, surface the repos so they can be imported as
  // projects. Without this, connecting only synced invisible stats — repos
  // never became project records outside the one-time join onboarding step.
  useEffect(() => {
    if (builder?.githubUsername) {
      void loadGithubRepos();
    }
  }, [builder?.githubUsername, loadGithubRepos]);

  const toggleRepo = (id: number) => {
    setSelectedRepoIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      if (next.size >= MAX_REPOS_PER_IMPORT) {
        toast.warning(`Import up to ${MAX_REPOS_PER_IMPORT} repos at a time.`);
        return current;
      }
      next.add(id);
      return next;
    });
  };

  const importSelectedRepos = async () => {
    if (!repos || selectedRepoIds.size === 0 || importingRepos) {
      return;
    }
    const chosen = repos.filter((repo) => selectedRepoIds.has(repo.id));
    setImportingRepos(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch("/api/builder/projects/github-import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repos: chosen.map((repo) => ({
            name: repo.name,
            url: repo.html_url,
            description: repo.description,
            language: repo.language,
          })),
        }),
      });
      if (!res.ok) {
        const error = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(error.error ?? "Could not import repos.");
        return;
      }
      const data = (await res.json()) as { imported?: number };
      const count = data.imported ?? chosen.length;
      toast.success(
        `Imported ${count} repo${count === 1 ? "" : "s"} as private projects.`,
      );
      setSelectedRepoIds(new Set());
      await loadGithubRepos();
    } catch (err) {
      logger.error("Import hub repo import failed:", err);
      toast.error("Could not import repos.");
    } finally {
      setImportingRepos(false);
    }
  };

  const generateApiKey = async () => {
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch("/api/builder/api-key", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => ({}))) as { apiKey?: string };
      if (data.apiKey) {
        await navigator.clipboard?.writeText(data.apiKey);
        toast.success("MCP key copied");
      } else {
        toast.error("Could not generate key.");
      }
    } catch {
      toast.error("Could not generate key.");
    }
  };

  const toggleOpenTo = (value: OpenToValue) => {
    setOpenTo((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  };

  const toggleAiTool = (value: AITool) => {
    setAiTools((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  };

  const profilePayload = () => {
    const parsedGradYear = gradYear.trim() ? Number(gradYear) : null;
    return {
      name: name.trim(),
      oneLiner: oneLiner.trim(),
      school: school.trim(),
      major: major.trim(),
      tags: splitList(skills).slice(0, 10),
      targetRoles: splitList(targetRoles).slice(0, 5),
      ...(typeof parsedGradYear === "number" && Number.isFinite(parsedGradYear)
        ? { gradYear: parsedGradYear }
        : {}),
      ...(availability ? { availability } : {}),
      openTo,
      aiTools,
    };
  };

  if (loading || authLoading) {
    return (
      <PageShell contentClassName="max-w-[980px]">
        <Surface className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" />
          <p className="text-[13px] text-foreground-secondary">
            Loading import hub
          </p>
        </Surface>
      </PageShell>
    );
  }

  const profileReady = Boolean(name.trim() && oneLiner.trim());
  const sourceReady = Boolean(artifact);
  const projectReady = Boolean(projectDraft.title.trim());
  const connectionsReady = Boolean(
    builder?.githubUsername || builder?.hasApiKey,
  );

  return (
    <PageShell contentClassName="max-w-[1120px] pb-24">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/app"
            className="mb-3 inline-flex text-[13px] font-medium text-foreground-secondary hover:text-foreground"
          >
            Back to workspace
          </Link>
          <h1 className="text-[28px] font-semibold tracking-normal text-foreground">
            Import student work
          </h1>
          <p className="mt-2 max-w-[680px] text-[14px] leading-6 text-foreground-secondary">
            Bring profile details, files, links, folders, projects, and source
            connections into one private Buffalo Projects review.
          </p>
        </div>
        <Badge variant="secondary" appearance="light" size="lg">
          Nothing publishes automatically
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          <Surface variant="panel" radius="lg" padding="lg">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="size-4 text-foreground-secondary" />
              <h2 className="text-[16px] font-semibold text-foreground">
                Profile intake
              </h2>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label="One-liner"
                value={oneLiner}
                onChange={(e) => setOneLiner(e.target.value)}
                placeholder="What you build, in one line"
              />
              <Input
                label="School"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
              />
              <Input
                label="Major"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
              />
              <Input
                label="Graduation year"
                value={gradYear}
                inputMode="numeric"
                onChange={(e) => setGradYear(e.target.value)}
              />
              <Select
                label="Availability"
                value={availability}
                onChange={(e) =>
                  setAvailability(e.target.value as Availability)
                }
              >
                <option value="">Choose</option>
                <option value="internship">Internship</option>
                <option value="full-time">Full-time</option>
                <option value="freelance">Freelance</option>
                <option value="not-looking">Not looking</option>
              </Select>
              <Input
                label="Skills"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="React, Firebase, research"
                containerClassName="md:col-span-2"
              />
              <Input
                label="Target roles"
                value={targetRoles}
                onChange={(e) => setTargetRoles(e.target.value)}
                placeholder="Software intern, AI builder"
                containerClassName="md:col-span-2"
              />
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-[13px] font-medium text-foreground">
                  Open to
                </p>
                <div className="flex flex-wrap gap-2">
                  {OPEN_TO_OPTIONS.map((option) => (
                    <TogglePill
                      key={option.value}
                      selected={openTo.includes(option.value)}
                      onClick={() => toggleOpenTo(option.value)}
                    >
                      {option.label}
                    </TogglePill>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-foreground">
                  AI tools
                </p>
                <div className="flex flex-wrap gap-2">
                  {AI_TOOL_OPTIONS.map((option) => (
                    <TogglePill
                      key={option.value}
                      selected={aiTools.includes(option.value)}
                      onClick={() => toggleAiTool(option.value)}
                    >
                      {option.label}
                    </TogglePill>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <Button
                type="button"
                variant="secondary"
                disabled={savingProfile || !builder}
                onClick={() => void saveProfile()}
              >
                {savingProfile
                  ? "Saving..."
                  : builder
                    ? "Save profile intake"
                    : "Profile saves with project"}
              </Button>
            </div>
          </Surface>

          <Surface variant="panel" radius="lg" padding="lg">
            <div className="mb-4 flex items-center gap-2">
              <Upload className="size-4 text-foreground-secondary" />
              <h2 className="text-[16px] font-semibold text-foreground">
                Source intake
              </h2>
            </div>
            <form onSubmit={(event) => void parseSource(event)}>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.json,text/*,application/pdf,image/*"
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) {
                    void ingestFiles(event.target.files);
                  }
                  event.target.value = "";
                }}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) {
                    void readFileList(event.target.files).then(
                      applyDroppedText,
                    );
                  }
                  event.target.value = "";
                }}
              />
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => void handleDrop(event)}
                className={`rounded-card border ${dragging ? "border-success bg-success/5" : "border-border bg-background/45"} p-3`}
              >
                <Textarea
                  label="Link, resume text, README, notes, or folder contents"
                  value={sourceInput}
                  onChange={(event) => {
                    setSourceInput(event.target.value);
                    setArtifact(null);
                    setCreatedProjectId(null);
                  }}
                  rows={6}
                  placeholder="Paste a repo, live URL, resume excerpt, project notes, or drop files here."
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<FileText />}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={parsing || extracting}
                  >
                    Add resume / files
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Folder />}
                    onClick={() => folderInputRef.current?.click()}
                    disabled={parsing || extracting}
                  >
                    Add folder
                  </Button>
                  {sourceNote && (
                    <span className="text-[12px] text-foreground-secondary">
                      {sourceNote}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <Button
                  type="submit"
                  disabled={!sourceInput.trim() || parsing || extracting}
                  isLoading={parsing || extracting}
                  leftIcon={<Sparkles />}
                >
                  {extracting
                    ? "Reading"
                    : parsing
                      ? "Parsing"
                      : "Parse source"}
                </Button>
              </div>
            </form>
          </Surface>

          <Surface variant="panel" radius="lg" padding="lg">
            <div className="mb-4 flex items-center gap-2">
              <Plus className="size-4 text-foreground-secondary" />
              <h2 className="text-[16px] font-semibold text-foreground">
                Project review
              </h2>
            </div>
            {artifact ? (
              <div className="mb-4 flex flex-wrap gap-2">
                <Badge variant="success" appearance="light">
                  {artifact.type}
                </Badge>
                {artifact.sourceUrl && (
                  <Badge variant="secondary" appearance="light">
                    Source attached
                  </Badge>
                )}
              </div>
            ) : null}
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                label="Project title"
                value={projectDraft.title}
                onChange={(e) =>
                  setProjectDraft((draft) => ({
                    ...draft,
                    title: e.target.value,
                  }))
                }
              />
              <Input
                label="Repo URL"
                value={projectDraft.repoUrl}
                onChange={(e) =>
                  setProjectDraft((draft) => ({
                    ...draft,
                    repoUrl: e.target.value,
                  }))
                }
              />
              <Input
                label="Live URL"
                value={projectDraft.liveUrl}
                onChange={(e) =>
                  setProjectDraft((draft) => ({
                    ...draft,
                    liveUrl: e.target.value,
                  }))
                }
              />
              <Input
                label="First work entry"
                value={projectDraft.firstWorkEntry}
                onChange={(e) =>
                  setProjectDraft((draft) => ({
                    ...draft,
                    firstWorkEntry: e.target.value,
                  }))
                }
              />
              <Textarea
                label="Description"
                value={projectDraft.description}
                onChange={(e) =>
                  setProjectDraft((draft) => ({
                    ...draft,
                    description: e.target.value,
                  }))
                }
                rows={4}
                containerClassName="md:col-span-2"
              />
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {createdProjectId && (
                <Button asChild variant="secondary">
                  <Link href={`/app/${createdProjectId}`}>Open project</Link>
                </Button>
              )}
              <Button
                type="button"
                disabled={!projectDraft.title.trim() || creatingProject}
                isLoading={creatingProject}
                onClick={() => void createProject()}
              >
                {createdProjectId ? "Import another copy" : "Import project"}
              </Button>
            </div>
          </Surface>
        </div>

        <aside className="flex flex-col gap-4">
          <Surface variant="accent" radius="lg" padding="lg">
            <h2 className="mb-4 text-[15px] font-semibold text-foreground">
              Intake status
            </h2>
            <div className="flex flex-col gap-4">
              <StatusLine
                done={profileReady}
                label="Profile"
                detail={
                  profileReady
                    ? "Core identity saved or ready."
                    : "Add name and one-liner."
                }
              />
              <StatusLine
                done={sourceReady}
                label="Source"
                detail={
                  sourceReady
                    ? "A source is parsed."
                    : "Parse a file, folder, link, or notes."
                }
              />
              <StatusLine
                done={projectReady}
                label="Project"
                detail={
                  projectReady
                    ? "Project draft is ready."
                    : "Confirm the imported title."
                }
              />
              <StatusLine
                done={connectionsReady}
                label="Connections"
                detail={
                  connectionsReady
                    ? "GitHub or MCP is connected."
                    : "Optional source automation can be connected."
                }
              />
            </div>
          </Surface>

          <Surface variant="panel" radius="lg" padding="lg">
            <div className="mb-3 flex items-center gap-2">
              <Github className="size-4 text-foreground-secondary" />
              <h2 className="text-[15px] font-semibold text-foreground">
                GitHub
              </h2>
            </div>
            <p className="mb-3 text-[12px] leading-5 text-foreground-secondary">
              {builder?.githubUsername
                ? `Connected as @${builder.githubUsername}. Pick repos to import as projects.`
                : "Connect commits and releases after the import."}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void connectGithub()}
            >
              {builder?.githubUsername ? "Reconnect GitHub" : "Connect GitHub"}
            </Button>

            {builder?.githubUsername && (
              <div className="mt-4 border-t border-border pt-4">
                {reposLoading && !repos ? (
                  <p className="text-[12px] text-foreground-secondary">
                    Loading your repos…
                  </p>
                ) : repos && repos.length > 0 ? (
                  <>
                    <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                      {repos.map((repo) => {
                        const selected = selectedRepoIds.has(repo.id);
                        return (
                          <label
                            key={repo.id}
                            className={`flex items-start gap-2 rounded-control border px-2.5 py-2 text-[12px] ${
                              repo.alreadyImported
                                ? "cursor-default border-border bg-background/50 opacity-60"
                                : selected
                                  ? "cursor-pointer border-success/50 bg-success/10"
                                  : "cursor-pointer border-border bg-background hover:border-border-hover"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              disabled={repo.alreadyImported}
                              checked={repo.alreadyImported || selected}
                              onChange={() => toggleRepo(repo.id)}
                            />
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-foreground">
                                {repo.name}
                              </span>
                              {repo.description && (
                                <span className="block truncate text-foreground-secondary">
                                  {repo.description}
                                </span>
                              )}
                              {repo.alreadyImported && (
                                <span className="text-[11px] text-foreground-tertiary">
                                  Already imported
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="mt-3"
                      disabled={selectedRepoIds.size === 0 || importingRepos}
                      isLoading={importingRepos}
                      onClick={() => void importSelectedRepos()}
                    >
                      {selectedRepoIds.size > 0
                        ? `Import ${selectedRepoIds.size} repo${selectedRepoIds.size === 1 ? "" : "s"}`
                        : "Select repos to import"}
                    </Button>
                  </>
                ) : repos ? (
                  <p className="text-[12px] text-foreground-secondary">
                    No repos found on your GitHub.
                  </p>
                ) : null}
              </div>
            )}
          </Surface>

          <Surface variant="panel" radius="lg" padding="lg">
            <div className="mb-3 flex items-center gap-2">
              <Bot className="size-4 text-foreground-secondary" />
              <h2 className="text-[15px] font-semibold text-foreground">MCP</h2>
            </div>
            <p className="mb-3 text-[12px] leading-5 text-foreground-secondary">
              {builder?.hasApiKey
                ? "An MCP key is active."
                : "Generate a key for Codex, Claude Code, or another agent host."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void generateApiKey()}
              >
                {builder?.hasApiKey ? "Regenerate key" : "Generate key"}
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/developers">Setup</Link>
              </Button>
            </div>
          </Surface>

          <Surface variant="panel" radius="lg" padding="lg">
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="size-4 text-foreground-secondary" />
              <h2 className="text-[15px] font-semibold text-foreground">
                Review boundary
              </h2>
            </div>
            <p className="text-[12px] leading-5 text-foreground-secondary">
              Imported records stay private or link-only until the student
              chooses otherwise. Opportunity matching and routing are not active
              product surfaces.
            </p>
          </Surface>

          <Surface variant="ghost" padding="none" className="text-[12px]">
            <Link
              href="/app/settings#sources"
              className="inline-flex items-center gap-1.5 text-foreground-secondary hover:text-foreground"
            >
              <Link2 className="size-3.5" />
              Connection settings
            </Link>
          </Surface>
        </aside>
      </div>
    </PageShell>
  );
}
