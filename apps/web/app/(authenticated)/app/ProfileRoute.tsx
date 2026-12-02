"use client";

import Link from "next/link";
import { Suspense } from "react";

import { nowLine } from "@/profile/dock/nowModel";
import styles from "@/profile/Instrument.module.css";
import { PublicPagesOpen } from "@/profile/ProfileShell";
import { ProjectScreen } from "@/profile/ProjectScreen";
import { ProjectsScreen } from "@/profile/ProjectsScreen";
import { Screen } from "@/profile/Screen";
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
 * /app and /app/project/owner/name: the screens of the profile, all drawn from
 * one read. This week, Projects, People and Jobs are views of /app (?view=projects, ?view=people, ?view=jobs).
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
    <PublicPagesOpen open={publicOpen}>
      <ProfileScreens screen={screen} projectId={projectId} />
    </PublicPagesOpen>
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
      <Screen>
        <Standby
          status={profile.status}
          what={STANDBY_WHAT[screen]}
          detail={profile.problem}
          exits
          onRetry={profile.retry}
        />
      </Screen>
    );
  }
  const { model, actions } = profile;
  if (screen === "project") {
    const row = model.rows.find(
      (item) =>
        item.projectId === projectId ||
        (item.coOwnerOf !== undefined && item.id === projectId),
    );
    return (
      <Screen
        you={model.you}
        crumb={row?.name ?? "Not found"}
        now={nowLine(model)}
      >
        <Stale problem={profile.problem} onRetry={profile.retry} />
        {row ? (
          <ProjectScreen row={row} model={model} actions={actions} />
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
      </Screen>
    );
  }
  return (
    <Screen you={model.you} now={nowLine(model)}>
      <Stale problem={profile.problem} onRetry={profile.retry} />
      {/* The view is read from the address, which needs a boundary. */}
      <Suspense fallback={null}>
        <ProjectsScreen model={model} actions={actions} />
      </Suspense>
    </Screen>
  );
}
