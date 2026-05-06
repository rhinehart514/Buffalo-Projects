"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useAuthStore } from "@/stores/authStore";

export default function OperatorLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, loading, initialized } = useAuthStore();
  const [checked, setChecked] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!initialized || loading) {
      return;
    }
    if (!user) {
      router.replace("/signin?redirect=/operator");
      return;
    }
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          router.replace("/signin?redirect=/operator");
          return;
        }
        // Check operator authorization
        const res = await fetch("/api/operator/me", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        setAuthorized(res.ok);
      } finally {
        setChecked(true);
      }
    })();
  }, [user, loading, initialized, router]);

  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary" />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold text-foreground">
            Operator access required
          </h1>
          <p className="mt-3 text-sm text-foreground-secondary">
            Your account is not registered as an operator. Contact us to get
            access to the builder pipeline.
          </p>
        </div>
      </div>
    );
  }

  return <main id="main-content">{children}</main>;
}
