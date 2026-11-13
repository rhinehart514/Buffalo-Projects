"use client";

import type { ReactNode } from "react";

import { Screen } from "@/profile/workspace/parts";
import { useProfile } from "@/profile/workspace/useProfile";

/** Settings sits in Home's own shell: the same dock, the same field. */
export function SettingsShell({ children }: { children: ReactNode }) {
  const profile = useProfile();
  return (
    <Screen you={profile.status === "ready" ? profile.model.you : undefined}>
      {children}
    </Screen>
  );
}
