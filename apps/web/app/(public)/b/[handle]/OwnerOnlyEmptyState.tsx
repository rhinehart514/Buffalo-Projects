"use client";

import { useEffect, useState } from "react";

import { Button, Card, CardDescription } from "@/components/ui-next";

interface Props {
  builderUid: string;
  message: string;
  /** Section label shown above the prompt. Defaults to a neutral label so
   *  two empty sections never read as the same "THE JOURNEY" heading. */
  eyebrow?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

/**
 * Renders an encouraging empty state, but only when the logged-in user
 * is the page owner. Visitors see nothing -- empty sections simply
 * collapse so the page feels intentional, not incomplete.
 */
export function OwnerOnlyEmptyState({
  builderUid,
  message,
  eyebrow = "On the record",
  actionLabel,
  actionHref,
  onAction,
}: Props) {
  const [isOwner, setIsOwner] = useState(false);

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

  if (!isOwner) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
          {eyebrow}
        </p>
      </div>
      <Card
        variant="minimal"
        padding="lg"
        radius="lg"
        className="flex flex-col items-center justify-center border-dashed bg-transparent text-center"
      >
        <CardDescription className="mb-3 text-sm">{message}</CardDescription>
        {actionLabel && actionHref && (
          <a
            href={actionHref}
            className="text-xs font-medium text-foreground-secondary transition-colors hover:text-foreground"
          >
            {actionLabel} &rarr;
          </a>
        )}
        {actionLabel && onAction && !actionHref && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onAction}
            className="h-auto px-0 py-0 text-xs text-foreground-secondary hover:bg-transparent hover:text-foreground"
          >
            {actionLabel}
          </Button>
        )}
      </Card>
    </div>
  );
}
