"use client";

import Link from "next/link";
import { Suspense } from "react";

import { Icon } from "@/components/ui/Icon";
import styles from "@/profile/Instrument.module.css";
import { ProfileShell } from "@/profile/ProfileShell";
import { ProjectScreen } from "@/profile/ProjectScreen";
import { ProjectsScreen } from "@/profile/ProjectsScreen";
import { Standby } from "@/profile/Standby";
import { useProfile } from "@/profile/useProfile";

/** What each screen names when its read is loading or fails. */
const STANDBY_WHAT = {
  projects: "your projects",
  project: "this project",
} as const;

/** The last read failed: say so in one line, over what was last read. */
function Stale({
  problem,
  onRetry,
}: {
  problem: string | null;
  onRetry: () => void;
}) {
  return problem ? (
    <p className={styles["muted"]} role="status">
      {problem} Showing what you had.{" "}
      <button type="button" className={styles["quiet"]} onClick={onRetry}>
        Try now
      </button>
    </p>
  ) : null;
}

/**
 * /app and /app/project/owner/name: the Projects workspace, drawn from one
 * read. From 1024px an open project sits beside a narrow list of the rest;
 * narrower, the project has the page to itself and a way back to the list.
 */
export function ProfileRoute({
  screen = "projects",
  projectId,
  publicOpen = false,
}: {
  screen?: "projects" | "project";
  /** For the one-project screen: which project. */
  projectId?: string;
  /** Whether public pages are open (PUBLIC_PROFILES_OPEN), read by the server. */
  publicOpen?: boolean;
}) {
  return (
    <ProfileShell publicOpen={publicOpen}>
      <ProfileScreens screen={screen} projectId={projectId} />
    </ProfileShell>
  );
}

function ProfileScreens({
  screen,
  projectId,
}: {
  screen: "projects" | "project";
  projectId: string | undefined;
}) {
  const profile = useProfile();
  if (profile.status !== "ready") {
    return (
      <Standby
        status={profile.status}
        what={STANDBY_WHAT[screen]}
        detail={profile.problem}
        exits
        onRetry={profile.retry}
      />
    );
  }
  const { model, actions } = profile;
  const stale = <Stale problem={profile.problem} onRetry={profile.retry} />;
  if (screen === "projects") {
    return (
      <>
        {stale}
        {/* ?new=1 is read from the address, which needs a boundary. */}
        <Suspense fallback={null}>
          <ProjectsScreen model={model} actions={actions} />
        </Suspense>
      </>
    );
  }
  const row = model.rows.find(
    (item) =>
      item.projectId === projectId ||
      (item.coOwnerOf !== undefined && item.id === projectId),
  );
  return (
    <div className={styles["workspace"]}>
      <div className={styles["workspaceList"]}>
        <Suspense fallback={null}>
          <ProjectsScreen
            model={model}
            actions={actions}
            openId={row?.id ?? projectId ?? ""}
          />
        </Suspense>
      </div>
      <div className={styles["workspaceItem"]}>
        <Link href="/app" className={styles["workspaceBack"]}>
          <Icon name="chevronLeft" size={14} />
          Projects
        </Link>
        {stale}
        {row ? (
          <ProjectScreen
            key={row.id}
            row={row}
            model={model}
            actions={actions}
          />
        ) : (
          <div className={styles["states"]}>
            <p className={styles["statement"]}>
              That project isn’t here. It may have been removed, or the link is
              wrong.
            </p>
            <div className={styles["actions"]}>
              <Link href="/app" className={styles["primary"]}>
                Back to projects
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
