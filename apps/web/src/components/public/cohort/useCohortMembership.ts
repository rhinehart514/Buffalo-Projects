"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";

import { cohortRoomSchema, type CohortRoom } from "@/incubator/cohortRoom";
import { getIdToken } from "@/lib/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";

const OUTSIDE: CohortRoom = { joined: false, members: 0 };

// One lookup per account per visit; both navs and every panel share it.
const lookups = new Map<string, Promise<CohortRoom>>();
const useMembershipRevision = create(() => ({ revision: 0 }));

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
        return cohortRoomSchema.parse(await response.json());
      })
      .catch(() => {
        if (lookups.get(uid) === pending) {
          lookups.delete(uid);
        }
        return OUTSIDE;
      });
    lookups.set(uid, pending);
  }
  return pending;
}

/** Call after a signup so the next panel shows the ticket instead of Join. */
export function forgetCohortMembership() {
  lookups.clear();
  useMembershipRevision.setState(({ revision }) => ({
    revision: revision + 1,
  }));
}

/**
 * The signed-in account's place on the weekly night's list: outside when
 * signed out, `null` while the answer is on its way.
 */
export function useCohortRoom(): CohortRoom | null {
  const uid = useAuthStore((state) => state.user?.uid);
  const revision = useMembershipRevision((state) => state.revision);
  const [answer, setAnswer] = useState<{
    uid: string;
    revision: number;
    room: CohortRoom;
  }>();

  useEffect(() => {
    if (!uid) {
      return;
    }
    let live = true;
    void lookup(uid).then((room) => {
      if (live) {
        setAnswer({ uid, revision, room });
      }
    });
    return () => {
      live = false;
    };
  }, [uid, revision]);

  if (!uid) {
    return OUTSIDE;
  }
  return answer?.uid === uid && answer.revision === revision
    ? answer.room
    : null;
}

/** Whether the signed-in account is on the list: `null` while loading. */
export function useCohortMembership(): boolean | null {
  return useCohortRoom()?.joined ?? null;
}
