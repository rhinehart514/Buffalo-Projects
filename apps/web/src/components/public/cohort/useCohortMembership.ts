"use client";

import { useEffect, useState } from "react";

import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

/** Whether you are on the weekly night's list, and how many people are. */
export interface CohortRoom {
  joined: boolean;
  members: number;
}

const OUTSIDE: CohortRoom = { joined: false, members: 0 };

// One lookup per account per visit; both navs and every panel share it.
const lookups = new Map<string, Promise<CohortRoom>>();

function lookup(uid: string): Promise<CohortRoom> {
  let pending = lookups.get(uid);
  if (!pending) {
    pending = getIdToken()
      .then((token) =>
        token
          ? fetch("/api/cohort-interest/me", {
              headers: { Authorization: `Bearer ${token}` },
            })
          : null,
      )
      .then(async (response) => {
        if (!response?.ok) {
          throw new Error("membership_unavailable");
        }
        const body = (await response.json()) as {
          joined?: unknown;
          members?: unknown;
        };
        return {
          joined: body.joined === true,
          members: typeof body.members === "number" ? body.members : 0,
        };
      })
      .catch(() => {
        lookups.delete(uid);
        return OUTSIDE;
      });
    lookups.set(uid, pending);
  }
  return pending;
}

/** Call after a signup so the next panel shows the ticket instead of Join. */
export function forgetCohortMembership() {
  lookups.clear();
}

/**
 * The signed-in account's place on the weekly night's list: outside when
 * signed out, `null` while the answer is on its way.
 */
export function useCohortRoom(): CohortRoom | null {
  const uid = useAuthStore((state) => state.user?.uid);
  const [answer, setAnswer] = useState<{ uid: string; room: CohortRoom }>();

  useEffect(() => {
    if (!uid) {
      return;
    }
    let live = true;
    void lookup(uid).then((room) => {
      if (live) {
        setAnswer({ uid, room });
      }
    });
    return () => {
      live = false;
    };
  }, [uid]);

  if (!uid) {
    return OUTSIDE;
  }
  return answer?.uid === uid ? answer.room : null;
}

/** Whether the signed-in account is on the list: `null` while loading. */
export function useCohortMembership(): boolean | null {
  return useCohortRoom()?.joined ?? null;
}
