"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { changeDeviceSaves, deviceSaves, useDeviceSaves } from "./deviceSaves";

import { say } from "@/components/patterns/Say/say";
import { SAVED_BATCH } from "@/next-steps/contracts";
import { useNextSteps } from "@/next-steps/useNextSteps";
import { useAuthStore } from "@/stores/authStore";

const IMPORT_DISMISS_KEY = "buffalo-projects:public-map:save-import-dismissed";
const importDismissKey = (uid: string) => `${IMPORT_DISMISS_KEY}:${uid}`;

/**
 * Where a press left it: in the account, on this device (`session` when the
 * browser keeps nothing past this visit), removed, or not changed.
 */
export type SaveOutcome =
  | "account"
  | "device"
  | "session"
  | "removed"
  | "pending"
  | "error";

const failed = (text: string) =>
  say({ look: "toast", tone: "failed", text, irreversible: true });

/**
 * What this person saved, wherever they saved it: their account signed in,
 * this device signed out. The map's bookmarks, every record's Save and the
 * Saved page all read and change it here.
 */
export function useSaved() {
  const uid = useAuthStore((state) => state.user?.uid);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  // Only for someone already signed in here: a reader never loads Firebase.
  useEffect(() => {
    if (uid && !initialized) {
      void initialize();
    }
  }, [uid, initialized, initialize]);
  const account = useNextSteps();
  const { change, importSaves } = account;
  const items = account.data.items;
  const device = useDeviceSaves();
  /** Changes on their way to the account, shown at once. */
  const [moving, setMoving] = useState<ReadonlyMap<string, boolean>>(
    () => new Map(),
  );
  const pending = useRef(new Set<string>());

  const saved = useMemo<ReadonlySet<string>>(() => {
    if (!uid) {
      return new Set(device.keys());
    }
    const ids = new Set(items.map((item) => item.id));
    for (const [id, on] of moving) {
      if (on) {
        ids.add(id);
      } else {
        ids.delete(id);
      }
    }
    return ids;
  }, [uid, device, items, moving]);

  /** Show `on` now, run the change, and settle on what the account holds. */
  const move = useCallback(
    async (id: string, on: boolean, run: () => Promise<boolean>) => {
      const settle = () =>
        setMoving((current) => {
          const next = new Map(current);
          next.delete(id);
          return next;
        });
      pending.current.add(id);
      setMoving((current) => new Map(current).set(id, on));
      try {
        if (await run()) {
          settle();
        }
        return true;
      } catch {
        settle();
        return false;
      } finally {
        pending.current.delete(id);
      }
    },
    [],
  );

  const save = useCallback(
    async (id: string, name = ""): Promise<SaveOutcome> => {
      if (!uid) {
        return changeDeviceSaves((saves) => saves.set(id, name))
          ? "device"
          : "session";
      }
      if (pending.current.has(id)) {
        return "pending";
      }
      return (await move(id, true, () => change({ action: "save", id })))
        ? "account"
        : "error";
    },
    [uid, move, change],
  );

  /**
   * Unsave at once. Resolves to the undo, which puts the save back as it was
   * (saved time and remembered facts), or null if the remove failed.
   */
  const unsave = useCallback(
    async (id: string): Promise<(() => Promise<boolean>) | null> => {
      if (!uid) {
        const name = deviceSaves().get(id);
        if (name === undefined) {
          return null;
        }
        changeDeviceSaves((saves) => saves.delete(id));
        return () => {
          changeDeviceSaves((saves) => saves.set(id, name));
          return Promise.resolve(true);
        };
      }
      if (pending.current.has(id)) {
        return null;
      }
      const record = items.find((item) => item.id === id);
      if (!(await move(id, false, () => change({ action: "remove", id })))) {
        return null;
      }
      return () =>
        move(id, true, () => {
          if (!record) {
            return change({ action: "save", id });
          }
          const {
            changed: _changed,
            now: _now,
            missing: _missing,
            ...item
          } = record;
          return change({ action: "restore", item });
        });
    },
    [uid, items, move, change],
  );

  /** One press of a bookmark: save it, or take it off with an Undo. */
  const press = useCallback(
    async (id: string, title: string): Promise<SaveOutcome> => {
      if (pending.current.has(id)) {
        return "pending";
      }
      if (!saved.has(id)) {
        const outcome = await save(id, title);
        if (outcome === "error") {
          failed("That didn’t save. Try again.");
        }
        return outcome;
      }
      const undo = await unsave(id);
      if (!undo) {
        failed("Could not remove it from Saved. Try again.");
        return "error";
      }
      say({
        look: "toast",
        tone: "done",
        text: `${title} removed from Saved`,
        countdown: true,
        undo: () =>
          void undo().then((restored) => {
            if (!restored) {
              failed("Could not put it back. Save it again.");
            }
          }),
      });
      return "removed";
    },
    [saved, save, unsave],
  );

  return {
    saved,
    /** The account's saves; empty signed out. */
    items,
    device,
    loading: account.loading,
    error: account.error,
    again: account.again,
    save,
    unsave,
    press,
    importSaves,
  };
}

export interface ImportOutcome {
  readonly imported: number;
  readonly alreadySaved: number;
  readonly unavailable: number;
  readonly failed: number;
}

/**
 * Signed in with saves still on this device: the offer to add them to the
 * account. Never on its own, since the device may be shared.
 */
export function useDeviceImport({
  device,
  loading,
  error,
  importSaves,
}: Pick<
  ReturnType<typeof useSaved>,
  "device" | "loading" | "error" | "importSaves"
>) {
  const uid = useAuthStore((state) => state.user?.uid);
  const [status, setStatus] = useState<"idle" | "importing" | "error">("idle");
  const [hiddenForUid, setHiddenForUid] = useState<string>();
  const [unavailableIds, setUnavailableIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  useEffect(() => {
    let hidden = false;
    try {
      hidden =
        !!uid && window.sessionStorage.getItem(importDismissKey(uid)) === "1";
    } catch {
      // Storage is blocked: offer again.
    }
    setHiddenForUid(hidden ? uid : undefined);
  }, [uid]);

  const importAll = async (): Promise<ImportOutcome> => {
    const ids = [...device.keys()];
    if (!uid || !ids.length || status === "importing") {
      return { imported: 0, alreadySaved: 0, unavailable: 0, failed: 0 };
    }
    const confirmed: string[] = [];
    const unavailable: string[] = [];
    let imported = 0;
    let notDone = 0;
    setStatus("importing");
    try {
      for (let start = 0; start < ids.length; start += SAVED_BATCH) {
        const result = await importSaves(
          ids.slice(start, start + SAVED_BATCH),
          uid,
        );
        imported += result.imported.length;
        confirmed.push(...result.imported, ...result.alreadySaved);
        unavailable.push(...result.unavailable);
        if (useAuthStore.getState().user?.uid !== uid) {
          break;
        }
      }
    } catch {
      notDone = ids.length - confirmed.length - unavailable.length;
    }
    const outcome = {
      imported,
      alreadySaved: confirmed.length - imported,
      unavailable: unavailable.length,
      failed: notDone,
    };
    setStatus(notDone ? "error" : "idle");
    // Another account signed in meanwhile: this device's copy stays.
    if (useAuthStore.getState().user?.uid === uid) {
      changeDeviceSaves((saves) => confirmed.forEach((id) => saves.delete(id)));
      setUnavailableIds(new Set(unavailable));
    }
    return outcome;
  };

  if (!uid || !device.size || hiddenForUid === uid || loading || error) {
    return null;
  }
  return {
    count: device.size,
    unavailableCount: [...device.keys()].filter((id) => unavailableIds.has(id))
      .length,
    status,
    importAll,
    keepOnDevice: () => {
      setHiddenForUid(uid);
      try {
        window.sessionStorage.setItem(importDismissKey(uid), "1");
      } catch {
        // This view still respects the choice.
      }
    },
    forgetUnavailable: () => {
      changeDeviceSaves((saves) =>
        unavailableIds.forEach((id) => saves.delete(id)),
      );
      setUnavailableIds(new Set());
    },
  };
}
