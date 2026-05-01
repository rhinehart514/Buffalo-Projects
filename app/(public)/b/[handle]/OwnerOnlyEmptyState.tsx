"use client";

import { useEffect, useState } from "react";

interface Props {
  builderUid: string;
  message: string;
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
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
          THE JOURNEY
        </p>
      </div>
      <div className="flex flex-col items-center justify-center py-8 text-center rounded-lg border border-dashed border-glass-border">
        <p className="text-sm text-foreground-secondary mb-3">{message}</p>
        {actionLabel && actionHref && (
          <a
            href={actionHref}
            className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
          >
            {actionLabel} &rarr;
          </a>
        )}
        {actionLabel && onAction && !actionHref && (
          <button
            onClick={onAction}
            className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
