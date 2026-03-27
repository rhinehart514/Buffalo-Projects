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
  const applicationSnippet = `Here's my project page instead of a resume: ${pageUrl}\n\nIt includes my live project, GitHub activity, weekly milestones, and peer endorsements — all verified.`;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card/95 backdrop-blur-sm px-4 py-3 shadow-lg">
        {/* Nav row */}
        <div className="flex items-center gap-2">
          <Link
            href={`/b/${window.location.pathname.split("/b/")[1]}/edit`}
            className="bg-primary text-primary-foreground px-4 py-1.5 rounded-full text-xs font-medium hover:bg-primary-hover transition-colors no-underline"
          >
            Edit page
          </Link>
          <span className="text-border">|</span>
          <Link
            href="/dashboard"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
          >
            Dashboard
          </Link>
          <span className="text-border">|</span>
          <Link
            href="/dashboard/settings"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
          >
            Edit profile
          </Link>
          <span className="text-border">|</span>
          <Link
            href="/dashboard/projects"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
          >
            Projects
          </Link>
          <span className="text-border">|</span>
          <Link
            href="/dashboard/log"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
          >
            Log work
          </Link>
        </div>
        {/* Use your page row */}
        <div className="flex items-center gap-2 border-t border-border pt-1.5">
          <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider mr-1">
            Use your page
          </span>
          <button
            onClick={() => void copyText(pageUrl, "link")}
            className="text-[11px] text-primary/60 hover:text-primary transition-colors"
          >
            {copied === "link" ? "Copied!" : "Copy link"}
          </button>
          <span className="text-border">·</span>
          <button
            onClick={() => void copyText(applicationSnippet, "app")}
            className="text-[11px] text-primary/60 hover:text-primary transition-colors"
          >
            {copied === "app" ? "Copied!" : "Copy for application"}
          </button>
          <span className="text-border">·</span>
          <button
            onClick={() =>
              window.open(
                `/api/export/pdf?handle=${window.location.pathname.split("/b/")[1]}`,
                "_blank",
              )
            }
            className="text-[11px] text-primary/60 hover:text-primary transition-colors"
          >
            Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}
