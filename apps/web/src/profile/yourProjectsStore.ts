"use client";

import { useEffect, useSyncExternalStore } from "react";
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
  /** `days: false` reads the projects only, not each one's readings. */
  readonly refresh: (options?: { days?: boolean }) => Promise<void>;
}

let reading = 0;
/** Whose sidebar this page has already asked for: every part shares one read. */
let askedFor: string | null = null;
/** Whose days it has asked for: every project's readings, read where shown. */
let daysAskedFor: string | null = null;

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

/** The days as this tab last read them, or none: never a guess of no work. */
function withLastDays(yours: ShellYours, last: ShellYours | null): ShellYours {
  const rows = new Map(last?.projects.map((project) => [project.id, project]));
  return {
    ...(last ?? yours),
    name: yours.name,
    sourced: last?.sourced ?? null,
    projects: yours.projects.map((project) => {
      const row = rows.get(project.id);
      return {
        ...project,
        week: row?.week ?? null,
        quiet: row?.quiet ?? false,
      };
    }),
  };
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
  reads: ShellReads = { fetchYourProjects, readReadings },
) {
  return create<ShellYoursState>((set) => ({
    yours: null,
    refresh: async ({ days = true } = {}) => {
      const mine = ++reading;
      const uid = useAuthStore.getState().user?.uid ?? null;
      if (!uid) {
        set({ yours: null });
        return;
      }
      await readOwner(uid, PROJECTS, reads.fetchYourProjects);
      const projects = peekOwnerRead<ShellProjectsRead | null>(uid, PROJECTS);
      if (!projects.at) {
        // The read failed with nothing held: the card waits.
        if (mine === reading) {
          set({ yours: null });
        }
        return;
      }
      const items = projects.value?.projects ?? [];
      const looked = peekOwnerRead<string | null>(uid, LOOKED).value ?? null;
      const now = Date.now();
      const due = days
        ? items
            .map((item) => item.project.id)
            .filter((id) => now - heldFor(uid, id, looked).at >= FRESH_MS)
            .slice(0, MOST)
        : [];
      if (due.length) {
        await reads.readReadings(uid, due);
      }
      if (mine !== reading || useAuthStore.getState().user?.uid !== uid) {
        return;
      }
      const read = shellYours(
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
      const yours = days ? read : withLastDays(read, kept(uid));
      set({ yours });
      keep(uid, yours);
    },
  }));
}

export const useShellYoursStore = createShellYoursStore();

/** From here the sidebar is on screen, with its strip and rows of days. */
const SIDEBAR = "(min-width: 1024px)";

function subscribeSidebar(notify: () => void): () => void {
  const query = window.matchMedia(SIDEBAR);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Paints what this tab last read, reads again on sign-in, clears on sign-out.
 * The days cost every project's readings, so they are read only where they
 * show: the sidebar on a wide screen, or a part that passes `days`.
 */
export function useShellYours(days = false): ShellYours | null {
  const sidebar = useSyncExternalStore(
    subscribeSidebar,
    () => window.matchMedia(SIDEBAR).matches,
    () => false,
  );
  const showsDays = days || sidebar;
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const yours = useShellYoursStore((state) => state.yours);
  useEffect(() => {
    if (uid) {
      if (daysAskedFor === uid || (askedFor === uid && !showsDays)) {
        return;
      }
      askedFor = uid;
      if (showsDays) {
        daysAskedFor = uid;
      }
      const last = kept(uid);
      if (last && !useShellYoursStore.getState().yours) {
        useShellYoursStore.setState({ yours: last });
      }
      void useShellYoursStore.getState().refresh({ days: showsDays });
    } else if (initialized) {
      // Signed out for real, not a sign-in still starting up.
      askedFor = null;
      daysAskedFor = null;
      reading += 1;
      useShellYoursStore.setState({ yours: null });
      try {
        sessionStorage.removeItem(KEPT);
      } catch {
        // Nothing kept to forget.
      }
    }
  }, [uid, initialized, showsDays]);
  return uid ? yours : null;
}
