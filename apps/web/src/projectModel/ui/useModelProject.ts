"use client";

import { projectsResponseSchema } from "@buffalo/schema";
import { useEffect, useState } from "react";

import { authenticatedFetch } from "@/lib/http/clientFetch";

/** "owner/repo" from a GitHub address, lower-cased; null for any other address. */
export function repoOf(address: string | null | undefined): string | null {
  if (!address) {
    return null;
  }
  try {
    const url = new URL(address);
    if (!/^(www\.)?github\.com$/i.test(url.hostname)) {
      return null;
    }
    const [owner, name] = url.pathname.split("/").filter(Boolean);
    return owner && name
      ? `${owner}/${name.replace(/\.git$/i, "")}`.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

/**
 * The Project record behind a repository the grid imported: the one whose
 * GitHub address is that repository. A repository with no such record has no
 * model to show, and neither does something added by its address or its name.
 */
export function useModelProject(repo: string | null): string | null {
  const [found, setFound] = useState<{
    readonly repo: string;
    readonly id: string | null;
  } | null>(null);
  useEffect(() => {
    if (!repo) {
      return undefined;
    }
    let live = true;
    void (async () => {
      try {
        const response = await authenticatedFetch("/api/builder/projects");
        const parsed = response?.ok
          ? projectsResponseSchema.safeParse(await response.json())
          : null;
        const match = parsed?.success
          ? parsed.data.projects.find(
              (project) => repoOf(project.githubRepoUrl) === repo.toLowerCase(),
            )
          : undefined;
        if (live) {
          setFound({ repo, id: match?.id ?? null });
        }
      } catch {
        if (live) {
          setFound({ repo, id: null });
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [repo]);
  return found && found.repo === repo ? found.id : null;
}
