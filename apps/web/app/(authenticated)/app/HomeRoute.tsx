"use client";

import { CallsScreen } from "@/profile/workspace/CallsScreen";
import { Screen, Standby } from "@/profile/workspace/parts";
import { PeopleScreen } from "@/profile/workspace/PeopleScreen";
import { ProjectsScreen } from "@/profile/workspace/ProjectsScreen";
import { useProfile } from "@/profile/workspace/useProfile";

/** /app, /app/people and /app/calls: the three screens of the profile. */
export function HomeRoute({
  screen = "projects",
}: {
  screen?: "projects" | "people" | "calls";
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
  return (
    <Screen name={model.name}>
      {screen === "people" ? (
        <PeopleScreen model={model} actions={actions} />
      ) : screen === "calls" ? (
        <CallsScreen model={model} />
      ) : (
        <ProjectsScreen model={model} actions={actions} />
      )}
    </Screen>
  );
}
