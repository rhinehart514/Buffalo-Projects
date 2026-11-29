"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";

import fi from "@/profile/Instrument.module.css";
import { legacyProjectPath } from "@/profile/legacyProjectPath";
import { profileApi } from "@/profile/profileApi";
import type { ImportState } from "@/projectImport/model";

type ReadGrid = (
  signal: AbortSignal,
) => Promise<Pick<ImportState, "workProjectIds"> | null>;

/** The person's own Grid: only they can read which entries are theirs. */
const readGrid: ReadGrid = async () => (await profileApi.read()).state;

/** Opens the Grid entry a stored project was tied to, else Projects. */
export function OpenLegacyProject({
  projectId,
  read,
  replace,
}: {
  projectId: string;
  read: ReadGrid;
  replace: (path: string) => void;
}) {
  useEffect(() => {
    const controller = new AbortController();
    read(controller.signal)
      .then((grid) => replace(legacyProjectPath(projectId, grid) ?? "/app"))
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
      read={readGrid}
      replace={replace}
    />
  );
}
