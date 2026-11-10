"use client";

import { CallsScreen } from "@/profile/workspace/CallsScreen";
import { Screen, Standby } from "@/profile/workspace/parts";
import { PeopleScreen } from "@/profile/workspace/PeopleScreen";
import { ProjectScreen } from "@/profile/workspace/ProjectScreen";
import { ProjectsScreen } from "@/profile/workspace/ProjectsScreen";
import { useProfile } from "@/profile/workspace/useProfile";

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
        <Standby status={profile.status} onRetry={profile.reload} />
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
          <div style={{ padding: "72px 0", fontSize: 20 }}>
            That project isn’t on your table.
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
