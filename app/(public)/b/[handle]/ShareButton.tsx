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
      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-4 py-1.5 text-xs text-white/50 hover:text-white/70 hover:border-white/15 transition-colors"
    >
      {copied ? "Copied!" : "Share this page"}
    </button>
  );
}
