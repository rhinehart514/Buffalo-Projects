"use client";

import { useEffect } from "react";
import { create } from "zustand";

import { readYourShell } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { ShellYours } from "@/profile/shellYours";
import { useAuthStore } from "@/stores/authStore";

interface ShellYoursState {
  /** Null while it first loads, after a failed read, and signed out. */
  readonly yours: ShellYours | null;
  readonly refresh: () => Promise<void>;
}

let reading = 0;
/** Whose sidebar this page has already asked for: every part shares one read. */
let askedFor: string | null = null;

/**
 * The last read, kept for this tab only, so each page paints the sidebar at
 * once and reads again behind it. Keyed by who is signed in; it holds only
 * what the sidebar already showed this person.
 */
const KEPT = "bp-shell-yours";

function keep(uid: string, yours: ShellYours | null): void {
  try {
    if (yours) {
      sessionStorage.setItem(KEPT, JSON.stringify({ uid, yours }));
    } else {
      sessionStorage.removeItem(KEPT);
    }
  } catch {
    // Storage off (a private window): the sidebar reads each page instead.
  }
}

function kept(uid: string): ShellYours | null {
  try {
    const raw = sessionStorage.getItem(KEPT);
    if (!raw) {
      return null;
    }
    // SAFETY: only keep() writes this key, with a read the server made.
    const parsed = JSON.parse(raw) as { uid?: string; yours?: ShellYours };
    return parsed.uid === uid ? (parsed.yours ?? null) : null;
  } catch {
    return null;
  }
}

/** The sidebar's projects and strip, read once per sign-in and on refresh. */
export const useShellYoursStore = create<ShellYoursState>((set) => ({
  yours: null,
  refresh: async () => {
    const mine = ++reading;
    const uid = useAuthStore.getState().user?.uid ?? null;
    try {
      const result = await readYourShell(await ownerToken());
      if (mine === reading && uid) {
        const yours = result.ok ? result.value : null;
        set({ yours });
        keep(uid, yours);
      }
    } catch {
      // Signed out between the check and the read: the card waits.
      if (mine === reading) {
        set({ yours: null });
      }
    }
  },
}));

/** Paints what this tab last read, reads again on sign-in, clears on sign-out. */
export function useShellYours(): ShellYours | null {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const yours = useShellYoursStore((state) => state.yours);
  useEffect(() => {
    if (uid) {
      if (askedFor === uid) {
        return;
      }
      askedFor = uid;
      const last = kept(uid);
      if (last && !useShellYoursStore.getState().yours) {
        useShellYoursStore.setState({ yours: last });
      }
      void useShellYoursStore.getState().refresh();
    } else if (initialized) {
      // Signed out for real, not a sign-in still starting up.
      askedFor = null;
      reading += 1;
      useShellYoursStore.setState({ yours: null });
      try {
        sessionStorage.removeItem(KEPT);
      } catch {
        // Nothing kept to forget.
      }
    }
  }, [uid, initialized]);
  return uid ? yours : null;
}
