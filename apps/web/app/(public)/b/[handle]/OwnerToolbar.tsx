"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Badge, Button, Card } from "@/components/ui-next";

interface Props {
  builderUid: string;
  /** The record's live visibility ("public" | "link"), from the server page. */
  privacy?: string;
}

const PRIVACY_LABELS: Record<string, string> = {
  public: "Public",
  link: "Link-only",
};

export function OwnerToolbar({ builderUid, privacy }: Props) {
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
      {/* Floating chrome over the record: translucent material with an edge
          highlight; the record beneath stays flat and opaque. */}
      <Card
        variant="raised"
        padding="sm"
        className="flex flex-col gap-1 border-border bg-card/65 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_8px_32px_-8px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:px-4 sm:py-3"
      >
        {/* Nav row */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <Badge
            variant="secondary"
            appearance="light"
            size="xs"
            className="mr-1 uppercase tracking-[0.12em]"
          >
            Owner tools
          </Badge>
          {privacy && PRIVACY_LABELS[privacy] && (
            <Link
              href="/app/settings"
              aria-label="Record visibility — change in settings"
              title="Change visibility in settings"
            >
              <Badge
                variant={privacy === "public" ? "success" : "secondary"}
                appearance="light"
                size="xs"
                className="mr-1 uppercase tracking-[0.12em]"
              >
                {PRIVACY_LABELS[privacy]}
              </Badge>
            </Link>
          )}
          <Button asChild size="sm" className="h-7 px-4 text-xs">
            <Link href={`/b/${window.location.pathname.split("/b/")[1]}/edit`}>
              Edit page
            </Link>
          </Button>
          <span className="text-border hidden sm:inline">|</span>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          >
            <Link href="/app">Workspace</Link>
          </Button>
          <span className="text-border hidden sm:inline">|</span>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          >
            <Link href="/app/settings">Identity</Link>
          </Button>
          <span className="text-border hidden sm:inline">|</span>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          >
            <Link href="/app/projects">Projects</Link>
          </Button>
          <span className="text-border hidden sm:inline">|</span>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          >
            <Link href="/app">Add evidence</Link>
          </Button>
        </div>
        {/* Send your work row */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-border pt-1.5">
          <span className="text-[10px] text-foreground-secondary/50 uppercase tracking-wider mr-1">
            Send your work
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void copyText(pageUrl, "link")}
            className="min-h-11 min-w-11 text-[11px]"
          >
            {copied === "link" ? "Copied!" : "Copy link"}
          </Button>
          <span className="text-border">·</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void copyText(applicationSnippet, "app")}
            className="min-h-11 min-w-11 text-[11px]"
          >
            {copied === "app" ? "Copied!" : "Copy for application"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
