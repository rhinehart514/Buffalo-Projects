"use client";

import { createContext, useContext, type ReactNode } from "react";

import { Screen } from "./Screen";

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
 * The shell for every signed-in profile page: the site's own sidebar, with
 * Builders in it while public pages are open, around the profile's field.
 */
export function ProfileShell({
  publicOpen = false,
  children,
}: {
  publicOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <PublicPagesOpen open={publicOpen}>
      <Screen builders={publicOpen}>{children}</Screen>
    </PublicPagesOpen>
  );
}
