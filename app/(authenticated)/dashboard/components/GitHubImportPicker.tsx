"use client";

import { IconBrandGithub, IconLock, IconX } from "@tabler/icons-react";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import type { Project } from "@/types/accelerator";

interface GitHubRepo {
  name: string;
  url: string;
  description: string | null;
  language: string | null;
  private: boolean;
  pushedAt: string;
  alreadyImported: boolean;
}

interface GitHubReposResponse {
  ok: boolean;
  repos?: Array<{
    id: number;
    name: string;
    full_name: string;
    description: string | null;
    html_url: string;
    default_branch: string;
    language: string | null;
    private: boolean;
    pushed_at: string;
    topics: string[];
    alreadyImported: boolean;
  }>;
  error?: string;
  code?: string;
  retryAfter?: number;
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

interface GitHubImportPickerProps {
  onClose: () => void;
  onImported: (projects: Project[]) => void;
}

export function GitHubImportPicker({
  onClose,
  onImported,
}: GitHubImportPickerProps) {
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  // Fetch available repos
  useEffect(() => {
    void (async () => {
      const token = await getIdToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await fetch("/api/github/repos", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as GitHubReposResponse;
        if (data.ok === false) {
          if (data.code === "RECONNECT_GITHUB") {
            toast.error("GitHub disconnected. Reconnect from Integrations.");
          } else if (data.error === "rate_limited") {
            toast.error("GitHub rate limit hit. Try again shortly.");
          }
          setRepos([]);
        } else if (data.repos) {
          setRepos(
            data.repos
              .filter((r) => !r.alreadyImported)
              .map((r) => ({
                name: r.name,
                url: r.html_url,
                description: r.description,
                language: r.language,
                private: r.private,
                pushedAt: r.pushed_at,
                alreadyImported: r.alreadyImported,
              })),
          );
        }
      }
      setLoading(false);
    })();
  }, []);

  const toggleRepo = useCallback((url: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) {
        next.delete(url);
      } else {
        next.add(url);
      }
      return next;
    });
  }, []);

  const handleImport = useCallback(async () => {
    if (selected.size === 0) {
      return;
    }
    setImporting(true);

    const token = await getIdToken();
    if (!token) {
      setImporting(false);
      return;
    }

    const selectedRepos = repos
      .filter((r) => selected.has(r.url))
      .map((r) => ({
        name: r.name,
        url: r.url,
        description: r.description,
        language: r.language,
      }));

    const res = await fetch("/api/builder/projects/github-import", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ repos: selectedRepos }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        projects: Project[];
        imported: number;
      };
      toast.success(
        `Imported ${data.imported} project${data.imported !== 1 ? "s" : ""}`,
      );
      onImported(data.projects);
      onClose();
    } else {
      toast.error("Import failed. Please try again.");
    }
    setImporting(false);
  }, [repos, selected, onImported, onClose]);

  return (
    <div className="rounded-xl border border-glass-border bg-glass-fill p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <IconBrandGithub size={18} className="text-foreground-secondary" />
          <h3 className="text-sm font-semibold text-foreground">
            Import from GitHub
          </h3>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-foreground-secondary hover:text-foreground hover:bg-secondary transition-colors"
        >
          <IconX size={16} />
        </button>
      </div>

      {loading && (
        <div className="space-y-3 py-2">
          <div className="h-14 animate-pulse rounded-lg bg-input" />
          <div className="h-14 animate-pulse rounded-lg bg-input" />
          <div className="h-14 animate-pulse rounded-lg bg-input" />
        </div>
      )}

      {!loading && repos.length === 0 && (
        <div className="py-6 text-center">
          <p className="text-sm text-foreground-secondary">
            No new repos to import.
          </p>
          <p className="mt-1 text-xs text-foreground-secondary/60">
            All your GitHub repos are already added as projects, or re-sync
            GitHub to fetch the latest.
          </p>
        </div>
      )}

      {!loading && repos.length > 0 && (
        <>
          <p className="text-xs text-foreground-secondary">
            Select repos to add as projects. They&apos;ll be imported as
            <span className="font-medium text-foreground"> private</span> — only
            you can see them until you choose to share.
          </p>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {repos.map((repo) => {
              const isSelected = selected.has(repo.url);
              return (
                <button
                  key={repo.url}
                  onClick={() => toggleRepo(repo.url)}
                  className={`w-full text-left rounded-lg border p-3 transition-all ${
                    isSelected
                      ? "border-primary/40 bg-primary/[0.04]"
                      : "border-glass-border hover:border-foreground/10"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Checkbox */}
                    <div
                      className={`mt-0.5 h-4 w-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                        isSelected
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/30"
                      }`}
                    >
                      {isSelected && (
                        <svg
                          viewBox="0 0 12 12"
                          className="h-2.5 w-2.5 text-primary-foreground"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M2 6l3 3 5-5" />
                        </svg>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground truncate">
                          {repo.name}
                        </p>
                        {repo.private && (
                          <span className="flex items-center gap-0.5 rounded-full border border-glass-border px-1.5 py-0.5 text-[10px] text-foreground-secondary shrink-0">
                            <IconLock size={10} />
                            Private
                          </span>
                        )}
                      </div>
                      {repo.description && (
                        <p className="text-xs text-foreground-secondary mt-0.5 line-clamp-1">
                          {repo.description}
                        </p>
                      )}
                      {repo.language && (
                        <span className="inline-block mt-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-foreground-secondary">
                          {repo.language}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-glass-border/50">
            <p className="text-xs text-foreground-secondary">
              {selected.size} selected
            </p>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="rounded-full border border-glass-border px-4 py-1.5 text-xs text-foreground-secondary hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleImport()}
                disabled={selected.size === 0 || importing}
                className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {importing
                  ? "Importing..."
                  : `Import ${selected.size} project${selected.size !== 1 ? "s" : ""}`}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
