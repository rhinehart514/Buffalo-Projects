"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Link } from "@/components/common/Link";
import { Icon } from "@/components/ui/Icon";
import styles from "@/profile/Instrument.module.css";
import { projectPath } from "@/profile/paths";
import { ProfileShell } from "@/profile/ProfileShell";
import { ProjectScreen } from "@/profile/ProjectScreen";
import { ProjectsScreen } from "@/profile/ProjectsScreen";
import { Standby } from "@/profile/Standby";
import { useProfile } from "@/profile/useProfile";
import { WorkspaceDivider } from "@/profile/WorkspaceDivider";
import { WorkspaceList } from "@/profile/WorkspaceList";
import list from "@/profile/WorkspaceList.module.css";
import { latestProject, listRows } from "@/profile/WorkspaceModel";

/** What each screen names when its read is loading or fails. */
const STANDBY_WHAT = {
  projects: "your projects",
  project: "this project",
} as const;

/** Where the list and the open project sit side by side. */
const WIDE = "(min-width: 1024px)";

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
 * Wide, /app opens a project beside the list; narrow, the list is the page.
 * Re-checked when the window crosses the width.
 */
function useOpenBeside(to: string | null) {
  const router = useRouter();
  useEffect(() => {
    if (!to) {
      return undefined;
    }
    const wide = window.matchMedia(WIDE);
    const go = () => {
      if (wide.matches) {
        router.replace(to);
      }
    };
    go();
    wide.addEventListener("change", go);
    return () => wide.removeEventListener("change", go);
  }, [router, to]);
}

/**
 * /app and /app/project/owner/name: the Projects workspace, drawn from one
 * read. From 1024px the list sits beside the open project, and /app opens the
 * one that moved last. Narrower, /app is the list and a project has the page
 * to itself with a way back. /app?display=results lays every project out by
 * what its checks say.
 */
export function ProfileRoute({
  screen = "projects",
  projectId,
  display,
  startNew = false,
  publicOpen = false,
}: {
  screen?: "projects" | "project";
  /** For the one-project screen: which project. */
  projectId?: string;
  /** `results`: Projects laid out by its checks. */
  display?: "results" | undefined;
  /** /app?new=1: the list opens with a new project's name field ready. */
  startNew?: boolean;
  /** Whether public pages are open (PUBLIC_PROFILES_OPEN), read by the server. */
  publicOpen?: boolean;
}) {
  return (
    <ProfileShell publicOpen={publicOpen}>
      <ProfileScreens
        screen={screen}
        projectId={projectId}
        display={display}
        startNew={startNew}
      />
    </ProfileShell>
  );
}

function ProfileScreens({
  screen,
  projectId,
  display,
  startNew,
}: {
  screen: "projects" | "project";
  projectId: string | undefined;
  display: "results" | undefined;
  startNew: boolean;
}) {
  const profile = useProfile();
  const ready = profile.status === "ready";
  const latest =
    ready && screen === "projects" && !display && !startNew
      ? latestProject(profile.model.rows)
      : null;
  useOpenBeside(latest ? projectPath(latest) : null);

  if (!ready) {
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
  if (screen === "projects" && display === "results") {
    return (
      <>
        {stale}
        <ProjectsScreen model={model} actions={actions} />
      </>
    );
  }
  if (screen === "projects") {
    return (
      <div className={styles["workspace"]}>
        <div className={styles["workspaceList"]}>
          {stale}
          <WorkspaceList
            model={model}
            actions={actions}
            heading="h1"
            startNew={startNew}
          />
        </div>
        <WorkspaceDivider />
        <div className={styles["workspaceItem"]}>
          {listRows(model.rows).length === 0 ? (
            <p className={list["empty"]}>No projects yet.</p>
          ) : null}
        </div>
      </div>
    );
  }
  const row = model.rows.find(
    (item) =>
      item.projectId === projectId ||
      (item.coOwnerOf !== undefined && item.id === projectId),
  );
  return (
    <div className={styles["workspace"]} data-open="">
      <div className={styles["workspaceList"]}>
        <WorkspaceList
          model={model}
          actions={actions}
          openId={row?.id ?? projectId ?? ""}
          heading="h2"
        />
      </div>
      <WorkspaceDivider />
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
            <h1 className={styles["statement"]}>
              That project isn’t here. It may have been removed, or the link is
              wrong.
            </h1>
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
