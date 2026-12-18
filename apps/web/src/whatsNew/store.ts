"use client";

import { create } from "zustand";

import type { FeedbackNote } from "./feedback";

export type WhatsNewTab = "new" | "feedback";

/** Stands in for an account while nobody is signed in: this browser. */
export const VISITOR = "visitor";

/** Last ship day this person has seen, per account, in this browser. */
export function seenKey(uid: string): string {
  return `bp.whatsNew.seen.${uid}`;
}

export function readSeen(
  uid: string,
  storage: Pick<Storage, "getItem">,
): string | null {
  try {
    return storage.getItem(seenKey(uid));
  } catch {
    return null;
  }
}

export function writeSeen(
  uid: string,
  day: string,
  storage: Pick<Storage, "setItem">,
): void {
  try {
    storage.setItem(seenKey(uid), day);
  } catch {
    // Private mode: the pop-up just opens again next visit.
  }
}

interface WhatsNewState {
  open: boolean;
  tab: WhatsNewTab;
  /** The ship day last seen, read once per account; undefined until read. */
  seen: string | null | undefined;
  notes: FeedbackNote[] | null;
  show: (tab: WhatsNewTab) => void;
  setOpen: (open: boolean) => void;
  setTab: (tab: WhatsNewTab) => void;
  setSeen: (seen: string | null) => void;
  setNotes: (notes: FeedbackNote[] | null) => void;
}

/** One pop-up for the shell: the sidebar rows open it, the host renders it. */
export const useWhatsNewStore = create<WhatsNewState>()((set) => ({
  open: false,
  tab: "new",
  seen: undefined,
  notes: null,
  show: (tab) => set({ open: true, tab }),
  setOpen: (open) => set({ open }),
  setTab: (tab) => set({ tab }),
  setSeen: (seen) => set({ seen }),
  setNotes: (notes) => set({ notes }),
}));
