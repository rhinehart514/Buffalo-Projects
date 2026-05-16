"use client";

import { useCallback, useState } from "react";

function useCopyToClipboard() {
  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_err) {
      const input = document.createElement("input");
      input.value = text;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        return true;
      } catch (_err) {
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
    const snippet = `Here is my Buffalo Projects project page with projects, evidence, and vouches: ${url}\n\nIt ties project evidence, milestones, skills, and validation to real work.`;
    const ok = await copy(snippet);
    if (ok) {
      setAppCopied(true);
      setTimeout(() => setAppCopied(false), 2000);
    }
  }, [copy]);

  const handleLinkedInShare = useCallback(() => {
    const url = encodeURIComponent(window.location.href);
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      "_blank",
      "noopener,noreferrer,width=600,height=600",
    );
  }, []);

  const handleTwitterShare = useCallback(() => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(
      "Check out my project-backed project page on Buffalo Projects.",
    );
    window.open(
      `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      "_blank",
      "noopener,noreferrer,width=600,height=400",
    );
  }, []);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        onClick={() => void handleShare()}
        className="inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-glass-fill px-4 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-glass-border-hover transition-colors"
      >
        {shareCopied ? "Copied!" : "Share"}
      </button>
      <button
        onClick={handleLinkedInShare}
        className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs text-primary/70 transition-colors hover:border-primary/30 hover:text-primary"
      >
        LinkedIn
      </button>
      <button
        onClick={handleTwitterShare}
        className="inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-glass-fill px-4 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-glass-border-hover transition-colors"
      >
        X / Twitter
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
