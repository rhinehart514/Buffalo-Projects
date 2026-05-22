"use client";

import { Github, Lock, X } from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import {
  Badge,
  Button,
  ChoiceCard,
  Skeleton,
  Surface,
} from "@/components/ui-next";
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
            toast.error("GitHub disconnected. Reconnect from Sources.");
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
    } else {
      toast.error("Import failed. Please try again.");
    }
    setImporting(false);
  }, [repos, selected, onImported]);

  return (
    <Surface
      variant="panel"
      radius="lg"
      padding="lg"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Github
            size={18}
            strokeWidth={1.5}
            className="text-foreground-secondary"
          />
          <h3 className="text-sm font-semibold text-foreground">
            Import from GitHub
          </h3>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Close GitHub import"
        >
          <X size={16} strokeWidth={1.5} />
        </Button>
      </div>

      {loading && (
        <div className="flex flex-col gap-3 py-2">
          <Skeleton className="h-14 rounded-card bg-input" />
          <Skeleton className="h-14 rounded-card bg-input" />
          <Skeleton className="h-14 rounded-card bg-input" />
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

          <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
            {repos.map((repo) => {
              const isSelected = selected.has(repo.url);
              return (
                <ChoiceCard
                  key={repo.url}
                  selected={isSelected}
                  indicatorVariant="checkbox"
                  title={
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{repo.name}</span>
                      {repo.private && (
                        <Badge
                          variant="secondary"
                          appearance="light"
                          size="xs"
                          className="shrink-0 gap-0.5"
                        >
                          <Lock strokeWidth={1.5} />
                          Private
                        </Badge>
                      )}
                    </span>
                  }
                  description={repo.description}
                  onClick={() => toggleRepo(repo.url)}
                >
                  {repo.language && (
                    <Badge
                      variant="secondary"
                      appearance="ghost"
                      size="xs"
                      className="mt-1 font-mono"
                    >
                      {repo.language}
                    </Badge>
                  )}
                </ChoiceCard>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-border/50 pt-2">
            <p className="text-xs text-foreground-secondary">
              {selected.size} selected
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleImport()}
                disabled={selected.size === 0 || importing}
              >
                {importing
                  ? "Importing..."
                  : `Import ${selected.size} project${selected.size !== 1 ? "s" : ""}`}
              </Button>
            </div>
          </div>
        </>
      )}
    </Surface>
  );
}
