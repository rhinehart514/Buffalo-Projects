"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";

import { seasonNow } from "./handoff";
import {
  SeasonNavItem,
  SeasonOverlay,
  SeasonPanel,
  SeasonToast,
  useSeasonFolded,
} from "./Workspace";

import { todayIso } from "@/time/buffaloDate";
import { useWhatsNewStore } from "@/whatsNew/store";
import { WhatsNewHost } from "@/whatsNew/WhatsNew";

/*
 * The holiday card wired into the workspace (canvas: Explore · Releases as
 * presents). Until you open it, the What's new pop-up carries it; once you
 * have, it lives in the sidebar until Jan 5 and the pop-up goes back to
 * what shipped.
 */

interface SeasonState {
  /** The card is over the workspace, lifted from this rect. */
  open: { from: DOMRect | null } | null;
  /** The toast after the card folds into the sidebar. */
  toast: boolean;
  lift: (from: DOMRect | null) => void;
  folded: () => void;
  dismissToast: () => void;
}

const useSeasonStore = create<SeasonState>((set) => ({
  open: null,
  toast: false,
  lift: (from) => set({ open: { from }, toast: false }),
  folded: () => set({ open: null, toast: true }),
  dismissToast: () => set({ toast: false }),
}));

const ITEM = "[data-season-item]";
const RAIL = '[aria-label="Shipped daily"]';

/** The rail is in the sidebar and in the phone menu; only one is on screen. */
function onScreen(selector: string): Element | undefined {
  return [...document.querySelectorAll(selector)].find(
    (element) => element.getClientRects().length > 0,
  );
}

/** Where the card folds to: its sidebar item, or the rail it will join. */
function foldTarget(): DOMRect | null {
  const target = onScreen(ITEM) ?? onScreen(RAIL);
  return target ? target.getBoundingClientRect() : null;
}

function useSeason() {
  const today = todayIso();
  const now = useMemo(() => seasonNow(today), [today]);
  const folded = useSeasonFolded();
  return { today, now, folded };
}

/** In the sidebar's shipped-daily rail, once the card has been opened. */
export function SeasonSidebarItem() {
  const { now, folded } = useSeason();
  const lift = useSeasonStore((state) => state.lift);
  if (!now.showing || !folded) {
    return null;
  }
  return (
    <div data-season-item="">
      <SeasonNavItem now={now} onOpen={() => lift(foldTarget())} />
    </div>
  );
}

/** Whether the card has taken What's new's place in the rail. */
export function useSeasonReplacesNew(): boolean {
  const { now, folded } = useSeason();
  return now.showing && folded;
}

/** The pop-up (carrying the card until it is opened), the card, the toast. */
export function SeasonHost({
  visitor = false,
  greet = true,
}: {
  /** Nobody is signed in: the card is offered once to this browser. */
  visitor?: boolean;
  /** Whether the pop-up may open by itself on this page. */
  greet?: boolean;
}) {
  const { today, now, folded } = useSeason();
  const {
    open,
    toast,
    lift,
    folded: onFolded,
    dismissToast,
  } = useSeasonStore();
  const setWhatsNewOpen = useWhatsNewStore((state) => state.setOpen);
  const offering = now.showing && !folded;

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = window.setTimeout(dismissToast, 8000);
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  return (
    <>
      <WhatsNewHost
        visitor={visitor}
        // Signed out there is only the card to offer, never the ship log.
        greet={greet && (!visitor || offering)}
        {...(offering
          ? {
              title: "A card came for you",
              newPanel: (
                <SeasonPanel
                  now={now}
                  onLater={() => setWhatsNewOpen(false)}
                  onOpen={(from) => {
                    setWhatsNewOpen(false);
                    lift(from);
                  }}
                />
              ),
            }
          : {})}
      />
      {open ? (
        <SeasonOverlay
          today={today}
          from={open.from}
          foldTo={foldTarget}
          onFolded={onFolded}
          {...(visitor ? { backLabel: "Back" } : {})}
        />
      ) : null}
      {toast && !open ? (
        <SeasonToast now={now} onReopen={() => lift(foldTarget())} />
      ) : null}
    </>
  );
}
