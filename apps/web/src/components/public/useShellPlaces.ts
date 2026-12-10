"use client";

import {
  PROJECTS_PATH,
  shellPlaces,
  type ShellPlace,
} from "./publicNavigation";

import { useAuthStore } from "@/stores/authStore";

/**
 * The places, as this reader needs them. Projects is the same canvas signed
 * out or in (/projects); signed in, it reads as Your projects, the place you
 * work from.
 */
export function useShellPlaces(): ShellPlace[] {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  return shellPlaces().map((place) =>
    place.key === "projects" && uid
      ? { ...place, label: "Your projects" }
      : place,
  );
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
