"use client";

import { useLinkStatus, type LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useSyncExternalStore } from "react";

/*
 * Whether a move between pages is under way, for the one loading signal at
 * the top of the shell (the brand's flames). The App Router owns the state:
 * every `Link` holds a `LinkPending`, which reads `useLinkStatus` (pending
 * from the click until the new page commits) and reports it here; a move
 * made in code reports its transition's `isPending` (`useReportPending`).
 * Next shows only the last link clicked as pending.
 *
 * A link can leave before its page arrives: the phone menu closes in the
 * same moment a place is tapped, so its link never shows as pending. Every
 * `Link` therefore also holds its move from Next's `onNavigate`
 * (`holdNavigation`) until the address changes (the path, or any new entry
 * where the browser has the Navigation API, or a link's own pending ending),
 * or for `HELD_AT_MOST` when none of those comes (a move that failed).
 */

const HELD_AT_MOST = 8000;

const pending = new Set<string>();
const held = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const snapshot = (): boolean => pending.size > 0 || held.size > 0;

/** The Navigation API, where the browser has it: it hears every new entry. */
function browserNavigation(): EventTarget | null {
  return "navigation" in window && window.navigation instanceof EventTarget
    ? window.navigation
    : null;
}

let holds = 0;

/**
 * From a `Link`'s `onNavigate`: a client move to `href` has begun. A move
 * to the page already open changes nothing to wait for, so it holds nothing.
 */
export function holdNavigation(href: LinkProps["href"]): void {
  // An address given as parts (pathname, query) is never the open page's.
  if (!(href instanceof Object)) {
    const to = new URL(href, window.location.href);
    if (to.href === window.location.href) {
      return;
    }
  }
  // Any new address, the query alone included, is the page arriving.
  browserNavigation()?.addEventListener("currententrychange", releaseHeld, {
    once: true,
  });
  holds += 1;
  const id = `hold-${holds}`;
  held.set(
    id,
    setTimeout(() => {
      held.delete(id);
      emit();
    }, HELD_AT_MOST),
  );
  emit();
}

function releaseHeld(): void {
  if (held.size === 0) {
    return;
  }
  for (const timer of held.values()) {
    clearTimeout(timer);
  }
  held.clear();
  emit();
}
const serverSnapshot = (): boolean => false;

/** True while a link's navigation is pending anywhere on the page. */
export function useNavigationPending(): boolean {
  const pathname = usePathname();
  // A new path is the page arriving: a move whose link has left is done.
  useEffect(() => {
    releaseHeld();
  }, [pathname]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/**
 * Reports a navigation of one's own as pending, such as a `router.push`
 * inside `useTransition` (its `isPending`), so the shell shows it too.
 */
export function useReportPending(on: boolean): void {
  const id = useId();
  useEffect(() => {
    if (!on) {
      return;
    }
    pending.add(id);
    emit();
    return () => {
      pending.delete(id);
      // The router finished this move: whatever was held for it is done.
      if (held.size > 0) {
        releaseHeld();
      } else {
        emit();
      }
    };
  }, [id, on]);
}

/** Inside a `Link`: tells the shell while this link's page is on its way. */
export function LinkPending() {
  useReportPending(useLinkStatus().pending);
  return null;
}
