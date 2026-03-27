"use client";

import Link from "next/link";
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
    <div className="border-b border-border bg-card/50 px-6 py-3">
      <div className="mx-auto max-w-2xl flex items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          You&apos;re viewing a verified project page. Projects, milestones, and
          endorsements are verified through GitHub and named endorsers.
          <Link
            href="/for-organizations"
            className="text-xs text-primary/60 hover:text-primary transition-colors ml-1"
          >
            What&apos;s this?
          </Link>
        </p>
        <button
          onClick={dismiss}
          aria-label="Dismiss banner"
          className="text-muted-foreground/40 hover:text-muted-foreground transition-colors text-sm"
        >
          &times;
        </button>
      </div>
    </div>
  );
}
