"use client";

import { Screen } from "@/profile/parts";
import { TeamScreen } from "@/profile/TeamScreen";

/** /app/team: the second and last signed-in place, beside Projects. */
export function TeamRoute() {
  return (
    <Screen>
      <TeamScreen />
    </Screen>
  );
}
