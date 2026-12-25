"use client";

import { Fragment, type ReactNode, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

/**
 * Starts what is inside over when someone else signs in without anyone
 * signing out, so nothing the last person read or typed is left on screen.
 * Signing in from nobody keeps it: what they typed first is theirs.
 */
export function PerPerson({ children }: { children: ReactNode }) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const [last, setLast] = useState({ uid, turn: 0 });
  if (uid && uid !== last.uid) {
    setLast({ uid, turn: last.uid ? last.turn + 1 : last.turn });
  }
  return <Fragment key={last.turn}>{children}</Fragment>;
}
