"use client";

import { IconCopy, IconCheck } from "@tabler/icons-react";
import { useState, useCallback } from "react";

interface ShareCardProps {
  handle: string;
  views: number;
}

export function ShareCard({ handle, views }: ShareCardProps) {
  const [copied, setCopied] = useState(false);
  const url = `buffaloprojects.com/b/${handle}`;
  const shareText = `I build things. Here's the proof: ${url}`;

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(shareText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [shareText]);

  const handleCopyUrl = useCallback(() => {
    void navigator.clipboard.writeText(`https://${url}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [url]);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <h3 className="text-sm font-semibold text-foreground">Share your page</h3>

      {views === 0 ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            No views yet. Add your project page URL to your LinkedIn bio to get
            started.
          </p>
          <button
            onClick={handleCopyUrl}
            className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/[0.04] px-3 py-1.5 text-xs text-primary hover:bg-primary/[0.08] transition-colors"
          >
            {copied ? <IconCheck size={12} /> : <IconCopy size={12} />}
            {copied ? "Copied!" : "Copy URL"}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-start gap-2 rounded-lg bg-secondary/50 p-3">
            <p className="text-xs text-muted-foreground flex-1">{shareText}</p>
            <button
              onClick={handleCopy}
              className="shrink-0 p-1.5 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Copy share text"
            >
              {copied ? (
                <IconCheck size={14} className="text-emerald-500" />
              ) : (
                <IconCopy size={14} />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
