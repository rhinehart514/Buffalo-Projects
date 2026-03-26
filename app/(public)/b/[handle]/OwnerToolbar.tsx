"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface Props {
  builderUid: string;
}

/**
 * Floating toolbar shown only when the logged-in user views their own project page.
 * Provides quick access back to dashboard and key actions.
 * This is the seed of the v5 "owner mode" — project page as workspace.
 */
export function OwnerToolbar({ builderUid }: Props) {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    // Check if the current Firebase user owns this project page
    import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          setIsOwner(user?.uid === builderUid);
        });
        return unsub;
      })
      .catch(() => {
        // Firebase not initialized — not logged in
      });
  }, [builderUid]);

  if (!isOwner) {
    return null;
  }

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-2 rounded-full border border-border bg-card/95 backdrop-blur-sm px-4 py-2 shadow-lg">
        <Link
          href="/dashboard"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
        >
          Dashboard
        </Link>
        <span className="text-border">|</span>
        <Link
          href={`/dashboard/settings`}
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
    </div>
  );
}
