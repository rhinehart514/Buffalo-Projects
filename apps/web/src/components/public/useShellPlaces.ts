"use client";

import {
  PROJECTS_PATH,
  shellPlaces,
  type ShellPlace,
} from "./publicNavigation";

import { useAuthStore } from "@/stores/authStore";

/**
 * Buffalo's places, the same for everyone. Signed in, the sidebar lifts
 * Projects into the person's own group (`YOUR_PLACES`).
 */
export function useShellPlaces(): ShellPlace[] {
  return shellPlaces();
}

/** Whether to show the signed-in person's own places. */
export function useSignedIn(): boolean {
  return useAuthStore((state) => Boolean(state.user));
}

/**
 * Where the Buffalo Projects mark goes: the map for a visitor, Your projects
 * for someone signed in, so the home gesture never takes a builder out of
 * their work. The map stays one click away under Jobs and Events.
 */
export function useHomeHref(): string {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  return uid ? PROJECTS_PATH : "/";
}
