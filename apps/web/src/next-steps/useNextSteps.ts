"use client";
import { useCallback } from "react";

import {
  importGuestSavesRequest,
  loadNextStepsRequest,
  type NextStepChange,
  nextStepsRequest,
} from "./client";
import { emptyNextSteps, type NextStepsData } from "./contracts";

import { peekOwnerRead, readOwner, useOwnerRead } from "@/profile/ownerReads";
import { useAuthStore } from "@/stores/authStore";

const KEY = "next-steps";

/** When the newest read left, so a change knows if it is older than itself. */
let readLeftAt = 0;
const load = () => {
  readLeftAt = performance.now();
  return loadNextStepsRequest();
};

/** Read again after a change; true once what is held includes the change. */
async function reread(uid: string): Promise<boolean> {
  if (useAuthStore.getState().user?.uid !== uid) {
    return false;
  }
  const changedAt = performance.now();
  await readOwner(uid, KEY, load, { force: true });
  if (readLeftAt < changedAt) {
    // That was a read already on its way when the change was made.
    await readOwner(uid, KEY, load, { force: true });
  }
  return peekOwnerRead(uid, KEY).error === null;
}

/**
 * What the signed-in person saved, read once for every button, row and page
 * that shows it, and kept while they move between pages.
 */
export function useNextSteps() {
  const uid = useAuthStore((state) => state.user?.uid);
  const authLoading = useAuthStore((state) => state.loading);
  const read = useOwnerRead<NextStepsData>(
    uid && !authLoading ? uid : null,
    KEY,
    load,
  );
  /** Rejects when it didn't save; false when it did but wasn't read again. */
  const change = useCallback(
    async (mutation: NextStepChange) => {
      await nextStepsRequest(mutation);
      return uid ? reread(uid) : false;
    },
    [uid],
  );
  const importSaves = useCallback(
    async (ids: string[], expectedUid: string) => {
      const result = await importGuestSavesRequest(ids, expectedUid);
      await reread(expectedUid);
      return result;
    },
    [],
  );
  return {
    data: read.value ?? emptyNextSteps,
    loading: !!uid && !read.value && !read.error,
    error: read.error && !read.value ? "Could not load what you saved." : "",
    again: read.again,
    change,
    importSaves,
  };
}
