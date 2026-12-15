"use client";

import { useSyncExternalStore } from "react";

import {
  PROJECTS_PATH,
  shellPlaces,
  type ShellPlace,
} from "./publicNavigation";

import { useAuthStore } from "@/stores/authStore";

/**
 * Buffalo's places, the same for everyone. Signed in, the sidebar lifts
 * Projects into the person's own group (`yourPlaces`).
 */
export function useShellPlaces(): ShellPlace[] {
  return shellPlaces();
}

/** Whether to show the signed-in person's own places. */
export function useSignedIn(): boolean {
  return useAuthStore((state) => Boolean(state.user));
}

const noSubscribe = () => () => undefined;

/**
 * Who the shell is drawn for. The server and the first paint can't know (the
 * sign-in lives in this browser), so until the page is live it is "pending"
 * and the shell holds the room for either, never the signed-out version
 * first. Once live, the kept sign-in says which at once.
 */
export function useShellSession(): "pending" | "in" | "out" {
  const live = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const signedIn = useSignedIn();
  if (!live) {
    return "pending";
  }
  return signedIn ? "in" : "out";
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
