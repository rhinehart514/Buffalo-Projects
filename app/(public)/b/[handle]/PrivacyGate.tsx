"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

interface Props {
  builderUid: string;
  builderName: string;
  children: ReactNode;
}

/**
 * Client-side privacy gate. If the profile is private, only the page
 * owner (matched via Firebase Auth) sees the full content. Everyone
 * else gets a minimal "private profile" screen.
 */
export function PrivacyGate({ builderUid, builderName, children }: Props) {
  const [status, setStatus] = useState<"loading" | "owner" | "blocked">(
    "loading",
  );

  useEffect(() => {
    import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          setStatus(user?.uid === builderUid ? "owner" : "blocked");
        });
        return unsub;
      })
      .catch(() => {
        setStatus("blocked");
      });
  }, [builderUid]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-foreground/20 border-t-primary" />
      </div>
    );
  }

  if (status === "blocked") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
        <p className="text-sm font-medium text-foreground">{builderName}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          This profile is private.
        </p>
        <Link
          href="/"
          className="mt-6 text-xs text-primary/60 hover:text-primary transition-colors"
        >
          &larr; Buffalo Projects
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
