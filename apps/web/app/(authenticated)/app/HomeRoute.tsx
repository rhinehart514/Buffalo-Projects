"use client";

import { Link } from "next-view-transitions";

import { CallsScreen } from "@/profile/workspace/CallsScreen";
import styles from "@/profile/workspace/Instrument.module.css";
import { Screen, Standby } from "@/profile/workspace/parts";
import { PeopleScreen } from "@/profile/workspace/PeopleScreen";
import { ProjectScreen } from "@/profile/workspace/ProjectScreen";
import { ProjectsScreen } from "@/profile/workspace/ProjectsScreen";
import { useProfile } from "@/profile/workspace/useProfile";

/** What each screen names when its read is loading or fails. */
const STANDBY_WHAT = {
  projects: "your projects",
  people: "your people",
  calls: "your calls",
  project: "this project",
} as const;

/**
 * /app, /app/people, /app/calls and /app/project/owner/name: the screens of
 * the profile, all drawn from one read.
 */
export function HomeRoute({
  screen = "projects",
  projectId,
}: {
  screen?: "projects" | "people" | "calls" | "project";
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
      {screen === "people" ? (
        <PeopleScreen model={model} actions={actions} />
      ) : screen === "calls" ? (
        <CallsScreen model={model} actions={actions} />
      ) : (
        <ProjectsScreen model={model} actions={actions} />
      )}
    </Screen>
  );
}
