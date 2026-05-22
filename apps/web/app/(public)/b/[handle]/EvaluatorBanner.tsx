"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui-next";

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
    <div className="border-b border-border bg-muted/50 px-4 sm:px-6 py-3">
      <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
        <p className="text-xs text-foreground-secondary">
          You&apos;re viewing a sendable project page. Projects, milestones, and
          endorsements are tied to inspectable evidence.
        </p>
        <Button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss banner"
          variant="ghost"
          size="icon-lg"
          className="shrink-0 text-lg text-foreground-secondary/40"
        >
          &times;
        </Button>
      </div>
    </div>
  );
}
