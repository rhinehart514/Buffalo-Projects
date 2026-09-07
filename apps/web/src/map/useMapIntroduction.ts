"use client";

import { useCallback, useEffect, useState } from "react";

const INTRODUCTION_KEY = "buffalo-projects:map-introduction:v1";

export function useMapIntroduction(eligible: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!eligible) {
      return;
    }
    try {
      setOpen(window.localStorage.getItem(INTRODUCTION_KEY) !== "dismissed");
    } catch {
      // Without storage, keep first-use help available through Explore.
    }
  }, [eligible]);
  const dismiss = useCallback(() => {
    setOpen(false);
    try {
      window.localStorage.setItem(INTRODUCTION_KEY, "dismissed");
    } catch {
      // Dismissal still works for this visit when browser storage is unavailable.
    }
  }, []);
  return { open, dismiss, replay: () => setOpen(true) };
}
