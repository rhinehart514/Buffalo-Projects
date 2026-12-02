"use client";

import { createContext, useContext, type ReactNode } from "react";

import { person } from "./modelShared";
import { Screen } from "./Screen";
import { useProfile } from "./useProfile";

import { useAuthStore } from "@/stores/authStore";

/**
 * Whether public pages are open, as the server reads it (PUBLIC_PROFILES_OPEN).
 * The flag lives on the server; a server page passes it in here.
 */
const PublicPagesContext = createContext(false);

export function usePublicPagesOpen(): boolean {
  return useContext(PublicPagesContext);
}

/** Hands the server's reading of PUBLIC_PROFILES_OPEN to the screens under it. */
export function PublicPagesOpen({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  return (
    <PublicPagesContext.Provider value={open}>
      {children}
    </PublicPagesContext.Provider>
  );
}

/**
 * The profile's shell for every signed-in page that is not Projects itself:
 * the dock, with the same face as /app. The face comes from the one profile
 * read; until it lands (or if it fails) it is drawn from the account's own
 * name, so the dock is never an empty circle.
 */
export function ProfileShell({
  publicOpen = false,
  children,
}: {
  publicOpen?: boolean;
  children: ReactNode;
}) {
  const profile = useProfile();
  const user = useAuthStore((state) => state.user);
  const name = user?.displayName?.trim() || user?.email?.split("@")[0] || "You";
  const you =
    profile.status === "ready" ? profile.model.you : person(name, undefined);
  return (
    <PublicPagesOpen open={publicOpen}>
      <Screen you={you}>{children}</Screen>
    </PublicPagesOpen>
  );
}
