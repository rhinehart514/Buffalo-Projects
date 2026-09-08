"use client";

import { useCallback, useEffect, useState } from "react";

export const INTRODUCTION_KEY = "buffalo-projects:new-chapter-introduction:v1";

/** No campaign runs indefinitely or starts without an explicit rollout deadline. */
export function releaseIntroductionIsPromoted(
  deadline: string | undefined,
  now: Date,
) {
  if (
    !deadline ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(deadline)
  ) {
    return false;
  }
  const endsAt = Date.parse(deadline);
  return Number.isFinite(endsAt) && now.getTime() < endsAt;
}

export function useMapIntroduction(eligible: boolean) {
  const [open, setOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    if (
      !eligible ||
      !releaseIntroductionIsPromoted(
        process.env["NEXT_PUBLIC_RELEASE_INTRO_UNTIL"],
        new Date(),
      )
    ) {
      return;
    }
    try {
      const dismissed =
        window.localStorage.getItem(INTRODUCTION_KEY) === "dismissed";
      const seen = window.sessionStorage.getItem(INTRODUCTION_KEY) === "seen";
      setAnimate(!seen);
      setOpen(!dismissed);
      if (!dismissed) {
        window.sessionStorage.setItem(INTRODUCTION_KEY, "seen");
      }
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
  return {
    open,
    animate,
    dismiss,
    replay: () => {
      setAnimate(false);
      setOpen(true);
    },
  };
}
