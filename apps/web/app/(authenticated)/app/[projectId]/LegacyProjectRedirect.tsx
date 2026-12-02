"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";

import fi from "@/profile/Instrument.module.css";
import {
  legacyProjectPath,
  type LegacyProjectRead,
} from "@/profile/legacyProjectPath";
import { profileApi } from "@/profile/profileApi";

type ReadGrid = (signal: AbortSignal) => Promise<LegacyProjectRead | null>;

/**
 * The person's own Grid and the projects they co-own: only they can read
 * which are theirs.
 */
const readGrid: ReadGrid = async () => {
  const { state, coOwned } = await profileApi.read();
  return { state, coOwned };
};

/**
 * Opens the Grid entry a stored project was tied to, or the co-owned page of
 * one someone else started, else Projects.
 */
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
 * /app/<project id> was the old project page, and is still the address the
 * public project page, the invite landing and agents hand an owner to edit
 * it. Who is asking decides whether the id means anything, so it is resolved
 * from the browser, not the server, and replaced in one step.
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
