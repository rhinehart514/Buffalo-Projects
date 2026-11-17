"use client";

import { createContext, useContext, type ReactNode } from "react";

/** A person in line for the beta, as the workspace knows them. */
export interface Waiting {
  /** 1 is next. Null when the place couldn't be read. Shown only to them. */
  readonly place: number | null;
}

const WaitingContext = createContext<Waiting | null>(null);

/**
 * Says to everything under it that the signed-in person is waiting in line.
 * The workspace layout sets it; the board reads it to close what reaches
 * other people. Like the beta gate it sits beside, it is client-side only.
 */
export function WaitingProvider({
  waiting,
  children,
}: {
  waiting: Waiting;
  children: ReactNode;
}) {
  return (
    <WaitingContext.Provider value={waiting}>
      {children}
    </WaitingContext.Provider>
  );
}

/** The person's place in line while they wait, or null once they're let in. */
export function useWaiting(): Waiting | null {
  return useContext(WaitingContext);
}

/**
 * The /app paths a waiting person may open: the board, and bringing work in
 * from GitHub. Everything else under /app shows the waiting state.
 */
export function openWhileWaiting(pathname: string): boolean {
  return /^\/app(?:\/import)?\/?$/u.test(pathname);
}

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st. */
export function ordinal(place: number): string {
  const lastTwo = place % 100;
  const last = place % 10;
  const suffix =
    lastTwo >= 11 && lastTwo <= 13
      ? "th"
      : last === 1
        ? "st"
        : last === 2
          ? "nd"
          : last === 3
            ? "rd"
            : "th";
  return `${place}${suffix}`;
}
