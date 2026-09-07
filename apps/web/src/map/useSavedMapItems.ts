"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

const SAVED_KEY = "buffalo-projects:public-map:saved:v1";
const savedItemsSchema = z.object({
  version: z.literal(1),
  ids: z.array(z.string()),
});

export function useSavedMapItems() {
  const [saved, setSaved] = useState<Set<string>>(() => new Set());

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
    (id: string) => {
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
    [saved],
  );

  return { saved, toggle };
}
