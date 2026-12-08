"use client";

import { shellPlaces, type ShellPlace } from "./publicNavigation";
import { useOwnHandle } from "./YouMenu";

import { useAuthStore } from "@/stores/authStore";

/**
 * The places, as this reader needs them. Signed out, Builders is the door
 * (/builders). Signed in, it is your own projects: the page you work from,
 * so the sidebar never sends you back out to the door.
 */
export function useShellPlaces(): ShellPlace[] {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const handle = useOwnHandle(uid);
  return shellPlaces().map((place) =>
    place.key === "builders" && uid
      ? {
          ...place,
          href: handle ? `/b/${encodeURIComponent(handle)}` : "/app",
          label: "Your projects",
        }
      : place,
  );
}
