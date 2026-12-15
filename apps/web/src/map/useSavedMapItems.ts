"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import { importGuestSavesRequest, nextStepsRequest } from "@/next-steps/client";
import { useNextSteps } from "@/next-steps/useNextSteps";
import { useAuthStore } from "@/stores/authStore";

const SAVED_KEY = "buffalo-projects:public-map:saved:v1";
const IMPORT_DISMISS_KEY = "buffalo-projects:public-map:save-import-dismissed";
const importDismissKey = (uid: string) => `${IMPORT_DISMISS_KEY}:${uid}`;
const savedItemsSchema = z.object({
  version: z.literal(1),
  ids: z.array(z.string()),
});

export function useSavedMapItems() {
  const uid = useAuthStore((state) => state.user?.uid);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    if (!initialized) {
      void initialize?.();
    }
  }, [initialize, initialized]);
  const account = useNextSteps();
  const accountSaved = useMemo(
    () => new Set(account.data.items.map((item) => item.id)),
    [account.data.items],
  );
  /** What changed since each account save, for saves that remembered their facts. */
  const changes = useMemo(
    () =>
      new Map(
        account.data.items.flatMap((item) =>
          item.changed?.length ? [[item.id, item.changed] as const] : [],
        ),
      ),
    [account.data.items],
  );
  const pending = useRef(new Set<string>());
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [importStatus, setImportStatus] = useState<
    "idle" | "importing" | "error"
  >("idle");
  const [hiddenForUid, setHiddenForUid] = useState<string>();
  const [unavailableIds, setUnavailableIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    if (!uid) {
      setHiddenForUid(undefined);
      return;
    }
    try {
      setHiddenForUid(
        window.sessionStorage.getItem(importDismissKey(uid)) === "1"
          ? uid
          : undefined,
      );
    } catch {
      setHiddenForUid(undefined);
    }
  }, [uid]);

  useEffect(() => {
    try {
      const value = window.localStorage.getItem(SAVED_KEY);
      if (!value) {
        return;
      }
      const parsed = savedItemsSchema.safeParse(JSON.parse(value));
      if (parsed.success) {
        setSaved(new Set(parsed.data.ids));
      }
    } catch {
      // Browser storage may be disabled; saving remains available for this visit.
    }
  }, []);

  const importAll = useCallback(async () => {
    if (!uid || saved.size === 0 || importStatus === "importing") {
      return { imported: 0, alreadySaved: 0, unavailable: 0, failed: 0 };
    }
    const importingForUid = uid;
    const ids = [...saved];
    const imported: string[] = [];
    const alreadySaved: string[] = [];
    const unavailable: string[] = [];
    let failed = 0;
    setImportStatus("importing");
    try {
      for (let start = 0; start < ids.length; start += 100) {
        const batch = ids.slice(start, start + 100);
        const result = await importGuestSavesRequest(batch, importingForUid);
        imported.push(...result.imported);
        alreadySaved.push(...result.alreadySaved);
        unavailable.push(...result.unavailable);
        if (useAuthStore.getState().user?.uid !== importingForUid) {
          setImportStatus("idle");
          return {
            imported: imported.length,
            alreadySaved: alreadySaved.length,
            unavailable: unavailable.length,
            failed: ids.length - start - batch.length,
          };
        }
      }
    } catch {
      failed =
        ids.length - imported.length - alreadySaved.length - unavailable.length;
    }
    if (useAuthStore.getState().user?.uid !== importingForUid) {
      setImportStatus("idle");
      return {
        imported: imported.length,
        alreadySaved: alreadySaved.length,
        unavailable: unavailable.length,
        failed,
      };
    }
    const confirmed = new Set([...imported, ...alreadySaved]);
    const remaining = new Set(ids.filter((id) => !confirmed.has(id)));
    setSaved(remaining);
    setUnavailableIds(new Set(unavailable));
    try {
      if (remaining.size === 0) {
        window.localStorage.removeItem(SAVED_KEY);
      } else {
        window.localStorage.setItem(
          SAVED_KEY,
          JSON.stringify({ version: 1, ids: [...remaining] }),
        );
      }
    } catch {
      // Account copies are confirmed. A later retry is safe and idempotent.
    }
    setImportStatus(failed > 0 ? "error" : "idle");
    return {
      imported: imported.length,
      alreadySaved: alreadySaved.length,
      unavailable: unavailable.length,
      failed,
    };
  }, [importStatus, saved, uid]);

  const toggle = useCallback(
    async (id: string) => {
      if (uid) {
        if (pending.current.has(id)) {
          return "pending";
        }
        if (account.error || account.loading) {
          return "error";
        }
        if (account.data.items.some((item) => item.id === id)) {
          return "account";
        }
        pending.current.add(id);
        try {
          await nextStepsRequest({ action: "save", id });
          return "account";
        } catch {
          return "error";
        } finally {
          pending.current.delete(id);
        }
      }
      const next = new Set(saved);
      const removing = next.has(id);
      if (removing) {
        next.delete(id);
      } else {
        next.add(id);
      }
      setSaved(next);
      try {
        window.localStorage.setItem(
          SAVED_KEY,
          JSON.stringify({ version: 1, ids: [...next] }),
        );
        return removing ? "removed" : "saved";
      } catch {
        return removing ? "removed" : "session";
      }
    },
    [saved, uid, account.error, account.loading, account.data.items],
  );

  /**
   * Unsave at once. Resolves to the undo, which puts the save back as it was
   * (saved time, note and remembered facts), or null if the remove failed.
   */
  const unsave = useCallback(
    async (id: string): Promise<(() => Promise<boolean>) | null> => {
      if (uid) {
        const record = account.data.items.find((item) => item.id === id);
        if (!record || pending.current.has(id)) {
          return null;
        }
        pending.current.add(id);
        try {
          await nextStepsRequest({ action: "remove", id });
        } catch {
          return null;
        } finally {
          pending.current.delete(id);
        }
        const { changed: _changed, ...item } = record;
        return async () => {
          try {
            await nextStepsRequest({ action: "restore", item });
            return true;
          } catch {
            return false;
          }
        };
      }
      if (!saved.has(id)) {
        return null;
      }
      // Both write from the latest set, so an undo never acts on a stale one.
      const writeGuest = (change: (ids: Set<string>) => void) =>
        setSaved((current) => {
          const next = new Set(current);
          change(next);
          try {
            window.localStorage.setItem(
              SAVED_KEY,
              JSON.stringify({ version: 1, ids: [...next] }),
            );
          } catch {
            // Kept for this visit when browser storage is unavailable.
          }
          return next;
        });
      writeGuest((ids) => ids.delete(id));
      return () => {
        writeGuest((ids) => ids.add(id));
        return Promise.resolve(true);
      };
    },
    [uid, account.data.items, saved],
  );

  return {
    saved: uid ? accountSaved : saved,
    changes,
    toggle,
    unsave,
    account: !!uid,
    guestImport:
      uid &&
      saved.size > 0 &&
      hiddenForUid !== uid &&
      !account.loading &&
      !account.error
        ? {
            count: saved.size,
            unavailableCount: [...saved].filter((id) => unavailableIds.has(id))
              .length,
            status: importStatus,
            importAll,
            keepOnDevice: () => {
              setHiddenForUid(uid);
              try {
                window.sessionStorage.setItem(importDismissKey(uid), "1");
              } catch {
                // The current view still respects the choice when storage is unavailable.
              }
            },
            forgetUnavailable: () => {
              const remaining = new Set(
                [...saved].filter((id) => !unavailableIds.has(id)),
              );
              setSaved(remaining);
              setUnavailableIds(new Set());
              try {
                if (remaining.size === 0) {
                  window.localStorage.removeItem(SAVED_KEY);
                } else {
                  window.localStorage.setItem(
                    SAVED_KEY,
                    JSON.stringify({ version: 1, ids: [...remaining] }),
                  );
                }
              } catch {
                // Keep the in-memory choice for this visit when storage is unavailable.
              }
            },
          }
        : null,
  };
}
