"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "buffalo_evaluator_banner_dismissed";

export default function EvaluatorBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== "true") {
        setVisible(true);
      }
    } catch (_err) {
      // localStorage unavailable — show banner by default
      setVisible(true);
    }
  }, []);

  if (!visible) {
    return null;
  }

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch (_err) {
      // silent
    }
  }

  return (
    <div className="border-b border-glass-border bg-glass-fill/50 px-4 sm:px-6 py-3">
      <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
        <p className="text-xs text-foreground-secondary">
          You&apos;re viewing a verified project page. Projects, milestones, and
          endorsements are verified through GitHub and named endorsers.
        </p>
        <button
          onClick={dismiss}
          aria-label="Dismiss banner"
          className="text-foreground-secondary/40 hover:text-foreground-secondary transition-colors text-lg shrink-0 flex items-center justify-center h-11 w-11"
        >
          &times;
        </button>
      </div>
    </div>
  );
}
