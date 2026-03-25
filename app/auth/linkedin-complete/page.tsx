"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";

import { auth } from "@/services/firebase";

function LinkedInCompleteInner() {
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setError("No authentication token received.");
      return;
    }

    const firebaseAuth = auth;
    if (!firebaseAuth) {
      setError("Firebase is not configured.");
      return;
    }

    void signInWithCustomToken(firebaseAuth, token)
      .then(() => {
        // Session cookie was already set by the callback route.
        // Also set it client-side for immediate availability.
        document.cookie = `buffalo-auth=1; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax; Secure`;
        window.location.href = "/dashboard";
      })
      .catch((err: unknown) => {
        console.error("LinkedIn sign-in completion failed:", err);
        setError("Sign-in failed. Please try again.");
      });
  }, [searchParams]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="max-w-md text-center">
          <p className="text-destructive mb-4">{error}</p>
          <a
            href="/signin"
            className="text-primary hover:text-primary/80 transition-colors"
          >
            Back to sign in
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <div className="mb-4 h-8 w-8 mx-auto animate-spin rounded-full border-2 border-muted-foreground border-t-primary" />
        <p className="text-muted-foreground">Completing sign-in...</p>
      </div>
    </div>
  );
}

export default function LinkedInCompletePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <LinkedInCompleteInner />
    </Suspense>
  );
}
