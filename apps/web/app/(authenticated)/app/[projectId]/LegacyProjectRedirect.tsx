"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import fi from "@/profile/Instrument.module.css";
import { legacyProjectPath } from "@/profile/legacyProjectPath";
import { profileApi } from "@/profile/profileApi";
type ReadGrid = (signal: AbortSignal) => Promise<{
  readonly state: Parameters<typeof legacyProjectPath>[1];
  readonly own: Parameters<typeof legacyProjectPath>[2];
}>;

/** The person's own Grid and projects: only they can read which are theirs. */
const readGrid: ReadGrid = async () => await profileApi.read();

/**
 * Opens the Grid entry a stored project was tied to. An id that is none of
 * the person's projects says so, with the way back, instead of dropping them
 * on the board as if they had asked for it.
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
  const [missing, setMissing] = useState<"gone" | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setMissing(null);
    read(controller.signal).then(
      (read) => {
        const path = legacyProjectPath(projectId, read.state, read.own);
        if (path) {
          replace(path);
        } else {
          setMissing("gone");
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setMissing("failed");
        }
      },
    );
    return () => controller.abort();
  }, [projectId, read, replace, attempt]);
  if (missing) {
    return (
      <div className={fi["states"]}>
        <p className={fi["statement"]} role="status">
          {missing === "gone"
            ? "That project isn’t one of yours. It may have been removed, or the link is wrong."
            : "Couldn’t open that project."}
        </p>
        <div className={fi["actions"]}>
          {missing === "failed" ? (
            <Button
              variant="move-quiet"
              onClick={() => setAttempt((now) => now + 1)}
            >
              Try again
            </Button>
          ) : null}
          <Link href="/app" className={fi["primary"]}>
            Back to projects
          </Link>
        </div>
      </div>
    );
  }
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
