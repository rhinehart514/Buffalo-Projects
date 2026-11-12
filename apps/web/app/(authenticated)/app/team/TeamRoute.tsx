"use client";

import { Screen } from "@/profile/workspace/parts";
import { TeamScreen } from "@/profile/workspace/TeamScreen";

/** /app/team: the second and last signed-in place, beside Projects. */
export function TeamRoute() {
  return (
    <Screen>
      <TeamScreen />
    </Screen>
  );
}
