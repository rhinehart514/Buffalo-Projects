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
      window.localStorage.removeItem(SAVED_KEY);
    }
  }, []);

  const toggle = useCallback((id: string) => {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      window.localStorage.setItem(
        SAVED_KEY,
        JSON.stringify({ version: 1, ids: [...next] }),
      );
      return next;
    });
  }, []);

  return { saved, toggle };
}
