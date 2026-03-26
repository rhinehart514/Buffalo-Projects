"use client";

import { useCallback, useState } from "react";

function useCopyToClipboard() {
  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const input = document.createElement("input");
      input.value = text;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        return true;
      } catch {
        return false;
      } finally {
        document.body.removeChild(input);
      }
    }
  }, []);
  return copy;
}

export function ShareButton() {
  const [shareCopied, setShareCopied] = useState(false);
  const [appCopied, setAppCopied] = useState(false);
  const copy = useCopyToClipboard();

  const handleShare = useCallback(async () => {
    const ok = await copy(window.location.href);
    if (ok) {
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  }, [copy]);

  const handleApplication = useCallback(async () => {
    const url = window.location.href;
    const snippet = `Here's my project page instead of a resume: ${url}\n\nIt includes my live project, GitHub activity, weekly milestones, and peer endorsements — all verified.`;
    const ok = await copy(snippet);
    if (ok) {
      setAppCopied(true);
      setTimeout(() => setAppCopied(false), 2000);
    }
  }, [copy]);

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => void handleShare()}
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 hover:border-border-hover transition-colors"
      >
        {shareCopied ? "Copied!" : "Share"}
      </button>
      <button
        onClick={() => void handleApplication()}
        className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs text-primary/70 hover:text-primary hover:border-primary/30 transition-colors"
      >
        {appCopied ? "Copied!" : "Send as application"}
      </button>
    </div>
  );
}
