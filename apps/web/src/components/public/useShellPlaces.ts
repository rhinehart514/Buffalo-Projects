"use client";

import { shellPlaces, type ShellPlace } from "./publicNavigation";

import { useAuthStore } from "@/stores/authStore";

/**
 * The places, as this reader needs them. Signed out, Builders is the door
 * (/builders). Signed in, it is Your projects (/projects): the canvas you
 * work from, so the sidebar never sends you back out to the door.
 */
export function useShellPlaces(): ShellPlace[] {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  return shellPlaces().map((place) =>
    place.key === "builders" && uid
      ? {
          ...place,
          href: "/projects",
          label: "Your projects",
        }
      : place,
  );
}
