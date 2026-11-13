"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";

import { clientRequest } from "@/lib/http/clientRequest";
import fi from "@/profile/Instrument.module.css";
import { legacyProjectPath } from "@/profile/legacyProjectPath";

type ReadProject = (
  projectId: string,
  signal: AbortSignal,
) => Promise<{ githubRepoUrl?: string | undefined } | null>;

/** The server answers only for projects the viewer may read. */
const readProject: ReadProject = async (projectId, signal) =>
  (
    await clientRequest<{ project?: { githubRepoUrl?: string } }>(
      `/api/builder/projects/${encodeURIComponent(projectId)}`,
      { signal },
    )
  ).project ?? null;

/** Opens the repository page a stored project names, else Projects. */
export function OpenLegacyProject({
  projectId,
  read,
  replace,
}: {
  projectId: string;
  read: ReadProject;
  replace: (path: string) => void;
}) {
  useEffect(() => {
    const controller = new AbortController();
    read(projectId, controller.signal)
      .then((project) => replace(legacyProjectPath(project) ?? "/app"))
      .catch(() => {
        if (!controller.signal.aborted) {
          replace("/app");
        }
      });
    return () => controller.abort();
  }, [projectId, read, replace]);
  return (
    <p role="status" className={fi["mono"]}>
      Opening…
    </p>
  );
}

/**
 * /app/<project id> was the old project page. Who is asking decides whether
 * the id means anything, so it is resolved from the browser, not the server.
 */
export function LegacyProjectRedirect({ projectId }: { projectId: string }) {
  const router = useRouter();
  const replace = useCallback((path: string) => router.replace(path), [router]);
  return (
    <OpenLegacyProject
      projectId={projectId}
      read={readProject}
      replace={replace}
    />
  );
}
