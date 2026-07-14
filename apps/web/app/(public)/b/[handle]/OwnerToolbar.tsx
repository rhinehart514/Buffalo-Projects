"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Badge, Button, MaterialLayer } from "@/components/ui-next";

interface Props {
  builderUid: string;
  privacy?: string;
}

const PRIVACY_LABELS: Record<string, string> = {
  private: "Private",
  public: "Public",
  link: "Link-only",
};

/** Owner-only essentials: know visibility, edit the work, or copy the link. */
export function OwnerToolbar({ builderUid, privacy }: Props) {
  const [isOwner, setIsOwner] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        unsubscribe = onAuthStateChanged(getAuth(), (user) => {
          setIsOwner(user?.uid === builderUid);
        });
      })
      .catch(() => undefined);
    return () => unsubscribe?.();
  }, [builderUid]);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, []);

  if (!isOwner) {
    return null;
  }

  return (
    <div
      aria-label="Owner-only page tools"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md"
    >
      <MaterialLayer
        tone="strong"
        className="flex flex-wrap items-center justify-center gap-2 rounded-shell p-2"
      >
        <Link href="/app/settings" title="Change visibility in settings">
          <Badge
            variant={privacy === "public" ? "success" : "secondary"}
            appearance="light"
            size="sm"
          >
            {PRIVACY_LABELS[privacy ?? "private"] ?? "Private"}
          </Badge>
        </Link>
        <Button asChild size="sm" className="min-h-11">
          <Link href="/app">Edit work</Link>
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="min-h-11"
          onClick={() => void copyLink()}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
      </MaterialLayer>
    </div>
  );
}
