"use client";

import { shellPlaces, type ShellPlace } from "./publicNavigation";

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
