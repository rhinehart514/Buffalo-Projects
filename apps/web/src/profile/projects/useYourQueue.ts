"use client";

import type { DeliveredLine } from "@buffalo/schema";
import { useEffect, useMemo, useState } from "react";

import {
  heldReadings,
  readReadings,
  useHeldReads,
  useYourProjects,
} from "@/profile/ownerData";
import { readWaitingOnYou } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { Waiting } from "@/projectRecord/handoffStore";
import { queueOf, type QueueItem } from "@/projectRecord/queue";

/**
 * What waits on the signed-in person across every project: handoffs that
 * are their move, and what they asked for that sits with someone else.
 * Read once `enabled`, and again when the page comes back into view.
 * Undefined until the first read answers; null when it failed.
 */
export function useWaitingOnYou(
  uid: string | null,
  enabled: boolean,
): Waiting | null | undefined {
  const [waiting, setWaiting] = useState<Waiting | null | undefined>(undefined);
  useEffect(() => {
    if (!uid || !enabled) {
      return undefined;
    }
    let live = true;
    const read = () =>
      void ownerToken()
        .then(readWaitingOnYou)
        .then((result) => {
          if (live) {
            setWaiting((held) =>
              result.ok ? result.value : held === undefined ? null : held,
            );
          }
        })
        .catch(() => live && setWaiting((held) => held ?? null));
    read();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        read();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [uid, enabled]);
  return waiting;
}

/**
 * The action queue outside Projects (Your week opens on it): the same
 * items from the same reads. Null while it reads; empty with no projects.
 */
export function useYourQueue(uid: string | null): {
  readonly items: readonly QueueItem[] | null;
  readonly projects: number;
  /** What the person and their agents finished, private to them, newest first. */
  readonly delivered: readonly DeliveredLine[];
} {
  const projectsRead = useYourProjects(uid);
  const kept = useMemo(
    () =>
      (projectsRead.value?.projects ?? []).filter(
        (item) => item.project.status !== "paused",
      ),
    [projectsRead.value],
  );
  const ids = useMemo(() => kept.map((item) => item.project.id), [kept]);
  useHeldReads();
  useEffect(() => {
    if (uid && ids.length) {
      void readReadings(uid, ids);
    }
  }, [uid, ids]);
  const waiting = useWaitingOnYou(uid, projectsRead.value !== undefined);
  const readings = heldReadings(uid, ids);
  const ready = readings.status === "ready" ? readings.value : null;
  // heldReadings builds a new object each render: key the queue on what
  // was read, not on its identity.
  const readKey = ready
    ? ids
        .map(
          (id) =>
            `${id}:${ready[id]?.checkedAt ?? ""}:${ready[id]?.sinceEvidence ?? ""}`,
        )
        .join(",")
    : "";
  const items = useMemo(
    () =>
      uid &&
      projectsRead.value !== undefined &&
      waiting !== undefined &&
      (ready || !ids.length)
        ? queueOf({
            projects: kept.map((item) => ({
              id: item.project.id,
              name: item.project.name,
              href: item.project.path,
              owner: item.ownerName,
            })),
            readings: ready ?? {},
            waiting,
            viewerUid: uid,
            now: new Date(),
          })
        : null,
    // ready is read through readKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uid, projectsRead.value, readKey, ids.length, kept, waiting],
  );
  return {
    items,
    projects: kept.length,
    delivered: waiting?.delivered ?? [],
  };
}
