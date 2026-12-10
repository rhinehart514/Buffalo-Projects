"use client";

import type { ReactNode } from "react";

import { ProfileShell } from "@/profile/ProfileShell";

/** Settings sits in the profile's own shell: the site's sidebar around it. */
export function SettingsShell({ children }: { children: ReactNode }) {
  return <ProfileShell>{children}</ProfileShell>;
}
