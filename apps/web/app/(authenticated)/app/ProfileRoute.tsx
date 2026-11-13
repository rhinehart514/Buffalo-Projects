"use client";

import { Link } from "next-view-transitions";
import { Suspense } from "react";

import styles from "@/profile/Instrument.module.css";
import { Screen, Standby } from "@/profile/parts";
import { ProjectScreen } from "@/profile/ProjectScreen";
import { ProjectsScreen } from "@/profile/ProjectsScreen";
import { useProfile } from "@/profile/useProfile";

/** What each screen names when its read is loading or fails. */
const STANDBY_WHAT = {
  projects: "your projects",
  project: "this project",
} as const;

/**
 * /app and /app/project/owner/name: the screens of the profile, all drawn from
 * one read. People and Calls are views of /app (?view=people, ?view=calls).
 */
export function ProfileRoute({
  screen = "projects",
  projectId,
}: {
  screen?: "projects" | "project";
  /** For the one-project screen: which project. */
  projectId?: string;
}) {
  const profile = useProfile();
  if (profile.status !== "ready") {
    return (
      <Screen>
        <Standby
          status={profile.status}
          what={STANDBY_WHAT[screen]}
          onRetry={profile.reload}
        />
      </Screen>
    );
  }
  const { model, actions } = profile;
  if (screen === "project") {
    const row = model.rows.find((item) => item.projectId === projectId);
    return (
      <Screen you={model.you} crumb={row?.name ?? "Not found"}>
        {row ? (
          <ProjectScreen row={row} model={model} actions={actions} />
        ) : (
          <div className={styles["states"]}>
            <p className={styles["statement"]}>Can’t find that project.</p>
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
    <Screen you={model.you}>
      {/* The view is read from the address, which needs a boundary. */}
      <Suspense fallback={null}>
        <ProjectsScreen model={model} actions={actions} />
      </Suspense>
    </Screen>
  );
}
