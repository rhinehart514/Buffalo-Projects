"use client";

import { useEffect } from "react";
import { create } from "zustand";

import {
  type ShellProjectInput,
  type ShellYours,
  shellYours,
} from "./yourProjects";

import {
  fetchYourProjects,
  LOOKED,
  PROJECTS,
  readingsKey,
  readReadings,
} from "@/profile/ownerData";
import type { ProjectReadings } from "@/projectRecord/readings";
import { useAuthStore } from "@/stores/authStore";
import { FRESH_MS, peekOwnerRead, readOwner } from "@/stores/ownerReads";

interface ShellYoursState {
  /** Null while it first loads, after a failed read, and signed out. */
  readonly yours: ShellYours | null;
  readonly refresh: () => Promise<void>;
}

let reading = 0;
/** Whose sidebar this page has already asked for: every part shares one read. */
let askedFor: string | null = null;
/** The last read failed, whole or in part: ask again at the next chance. */
let missed = false;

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

/** One request reads at most this many projects' readings. */
const MOST = 200;

/**
 * A project's readings as last read for this person, with or without the
 * marks of what arrived since they looked: the days are the same in both.
 */
function heldFor(uid: string, projectId: string, looked: string | null) {
  const plain = peekOwnerRead<ProjectReadings | null>(
    uid,
    readingsKey(projectId),
  );
  const marked = looked
    ? peekOwnerRead<ProjectReadings | null>(uid, readingsKey(projectId, looked))
    : plain;
  return marked.at > plain.at ? marked : plain;
}

/** What the sidebar needs of your projects: who you are and each one's row. */
export interface ShellProjectsRead {
  readonly name: string;
  readonly projects: readonly {
    readonly project: Omit<ShellProjectInput, "readings">;
  }[];
}

/** Where the sidebar's reads come from; a test passes its own. */
export interface ShellReads {
  readonly fetchYourProjects: () => Promise<ShellProjectsRead | null>;
  readonly readReadings: (
    uid: string,
    projectIds: readonly string[],
  ) => Promise<void>;
}

/**
 * The sidebar's projects and strip. It is drawn from the projects and
 * readings every signed-in page already reads (ownerData), so opening a page
 * costs those reads once, not once for the page and again for the sidebar.
 */
export function createShellYoursStore(
  reads: ShellReads = {
    fetchYourProjects,
    readReadings: async (uid, projectIds) => {
      await readReadings(uid, projectIds);
    },
  },
) {
  return create<ShellYoursState>((set) => ({
    yours: null,
    refresh: async () => {
      const mine = ++reading;
      const uid = useAuthStore.getState().user?.uid ?? null;
      if (!uid) {
        set({ yours: null });
        return;
      }
      missed = false;
      await readOwner(uid, PROJECTS, reads.fetchYourProjects);
      const projects = peekOwnerRead<ShellProjectsRead | null>(uid, PROJECTS);
      if (!projects.at) {
        // The read failed with nothing held: the card waits.
        if (mine === reading) {
          missed = true;
          set({ yours: null });
        }
        return;
      }
      const items = projects.value?.projects ?? [];
      const looked = peekOwnerRead<string | null>(uid, LOOKED).value ?? null;
      const now = Date.now();
      const due = items
        .map((item) => item.project.id)
        .filter((id) => now - heldFor(uid, id, looked).at >= FRESH_MS)
        .slice(0, MOST);
      if (due.length) {
        await reads.readReadings(uid, due);
      }
      if (mine !== reading || useAuthStore.getState().user?.uid !== uid) {
        return;
      }
      missed = due.some((id) => {
        const held = heldFor(uid, id, looked);
        return !held.at || held.error !== null;
      });
      const yours = shellYours(
        projects.value?.name ?? null,
        items.map(({ project }) => ({
          id: project.id,
          name: project.name,
          path: project.path,
          stage: project.stage,
          picture: project.picture,
          // Null when its readings could not be read: no dots, never guessed.
          readings: heldFor(uid, project.id, looked).value ?? null,
        })),
      );
      set({ yours });
      keep(uid, yours);
    },
  }));
}

export const useShellYoursStore = createShellYoursStore();

/** Paints what this tab last read, reads again on sign-in, clears on sign-out. */
export function useShellYours(): ShellYours | null {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const yours = useShellYoursStore((state) => state.yours);
  useEffect(() => {
    if (uid) {
      if (askedFor === uid) {
        // A phone's menu mounts this each time it opens: a second chance.
        if (missed) {
          void useShellYoursStore.getState().refresh();
        }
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
  useEffect(() => {
    if (!uid) {
      return undefined;
    }
    const back = () => {
      if (missed) {
        void useShellYoursStore.getState().refresh();
      }
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [uid]);
  return uid ? yours : null;
}
