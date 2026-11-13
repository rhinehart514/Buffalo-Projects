"use client";

import type { ReactNode } from "react";

import { ProfileShell } from "@/profile/ProfileShell";

/** Settings sits in the profile's own shell: the same dock, the same face. */
export function SettingsShell({
  publicOpen,
  children,
}: {
  publicOpen: boolean;
  children: ReactNode;
}) {
  return <ProfileShell publicOpen={publicOpen}>{children}</ProfileShell>;
}
