"use client";

import { useCallback, useState } from "react";

export function ShareButton() {
  const [copied, setCopied] = useState(false);

  const handleShare = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select text from a temporary input
      const input = document.createElement("input");
      input.value = window.location.href;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        /* unable to copy */
      }
      document.body.removeChild(input);
    }
  }, []);

  return (
    <button
      onClick={() => void handleShare()}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 hover:border-border-hover transition-colors"
    >
      {copied ? "Copied!" : "Share this page"}
    </button>
  );
}
