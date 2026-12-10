"use client";

import type { ReactNode } from "react";

import { Screen } from "./Screen";

/**
 * The shell for every signed-in profile page: the site's own sidebar around
 * the profile's field.
 */
export function ProfileShell({ children }: { children: ReactNode }) {
  return <Screen>{children}</Screen>;
}
