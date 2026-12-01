"use client";

import { BetaScreen } from "@/profile/BetaScreen";

/**
 * A person waiting in line sees the same beta door as everyone the beta
 * stops; the door reads their place itself, with the way to change their
 * answer, leave, or get in now with a room code.
 */
export function WaitingScreen(_standing: { place: number | null }) {
  return <BetaScreen signedIn />;
}
