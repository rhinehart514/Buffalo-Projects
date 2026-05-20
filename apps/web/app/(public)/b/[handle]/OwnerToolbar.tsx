"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface Props {
  builderUid: string;
}

export function OwnerToolbar({ builderUid }: Props) {
  const [isOwner, setIsOwner] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          setIsOwner(user?.uid === builderUid);
        });
        return unsub;
      })
      .catch(() => {
        // Firebase not initialized
      });
  }, [builderUid]);

  const copyText = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    } catch (_err) {
      // Fallback
      const input = document.createElement("input");
      input.value = text;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        setCopied(label);
        setTimeout(() => setCopied(null), 2000);
      } catch (_err) {
        /* unable */
      }
      document.body.removeChild(input);
    }
  }, []);

  if (!isOwner) {
    return null;
  }

  const pageUrl = window.location.href;
  const applicationSnippet = `Here is my Buffalo Projects project page with projects, evidence, and vouches: ${pageUrl}\n\nIt ties project evidence, milestones, skills, and validation to real work.`;

  return (
    <div
      aria-label="Owner-only page tools"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-lg sm:w-auto"
    >
      <div className="flex flex-col gap-1 rounded-2xl border border-glass-border bg-glass-fill/95 backdrop-blur-sm px-3 py-2.5 sm:px-4 sm:py-3 shadow-lg">
        {/* Nav row */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span className="mr-1 rounded-full border border-glass-border bg-background px-2 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-foreground-secondary">
            Owner tools
          </span>
          <Link
            href={`/b/${window.location.pathname.split("/b/")[1]}/edit`}
            className="rounded-full bg-foreground px-4 py-1.5 text-xs font-medium text-background transition-colors hover:bg-foreground/90 no-underline"
          >
            Edit page
          </Link>
          <span className="text-border hidden sm:inline">|</span>
          <Link
            href="/app"
            className="text-xs text-foreground-secondary hover:text-foreground transition-colors no-underline py-1"
          >
            Now
          </Link>
          <span className="text-border hidden sm:inline">|</span>
          <Link
            href="/app/settings"
            className="text-xs text-foreground-secondary hover:text-foreground transition-colors no-underline py-1"
          >
            Identity
          </Link>
          <span className="text-border hidden sm:inline">|</span>
          <Link
            href="/app/projects"
            className="text-xs text-foreground-secondary hover:text-foreground transition-colors no-underline py-1"
          >
            Projects
          </Link>
          <span className="text-border hidden sm:inline">|</span>
          <Link
            href="/app"
            className="text-xs text-foreground-secondary hover:text-foreground transition-colors no-underline py-1"
          >
            Add evidence
          </Link>
        </div>
        {/* Send your work row */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-glass-border pt-1.5">
          <span className="text-[10px] text-foreground-secondary/50 uppercase tracking-wider mr-1">
            Send your work
          </span>
          <button
            onClick={() => void copyText(pageUrl, "link")}
            className="text-[11px] text-primary/60 hover:text-primary transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            {copied === "link" ? "Copied!" : "Copy link"}
          </button>
          <span className="text-border">·</span>
          <button
            onClick={() => void copyText(applicationSnippet, "app")}
            className="text-[11px] text-primary/60 hover:text-primary transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            {copied === "app" ? "Copied!" : "Copy for application"}
          </button>
        </div>
      </div>
    </div>
  );
}
