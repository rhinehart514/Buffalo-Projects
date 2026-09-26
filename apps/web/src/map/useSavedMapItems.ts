"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import { nextStepsRequest } from "@/next-steps/client";
import { useNextSteps } from "@/next-steps/useNextSteps";
import { useAuthStore } from "@/stores/authStore";

const SAVED_KEY = "buffalo-projects:public-map:saved:v1";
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
  const pending = useRef(new Set<string>());
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const accountSaved = useMemo(
    () => new Set(account.data.items.map((item) => item.id)),
    [account.data.items],
  );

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

  return {
    saved: uid ? accountSaved : saved,
    toggle,
    account: !!uid,
  };
}
