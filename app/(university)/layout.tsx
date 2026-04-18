"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useAuthStore } from "@/stores/authStore";

export default function UniversityLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const { user, loading, initialized } = useAuthStore();
  const [checked, setChecked] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!initialized || loading) {
      return;
    }
    if (!user) {
      router.replace("/signin?redirect=/university");
      return;
    }
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          router.replace("/signin?redirect=/university");
          return;
        }
        const res = await fetch("/api/university/roster", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        // 400 = role ok but missing school param — still authorized
        setAuthorized(res.status !== 403 && res.status !== 401);
      } finally {
        setChecked(true);
      }
    })();
  }, [user, loading, initialized, router]);

  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary" />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold text-foreground">
            University access required
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Your account isn&apos;t linked to a university organization. Contact
            an admin to get access to the campus dashboard.
          </p>
        </div>
      </div>
    );
  }

  return <main id="main-content">{children}</main>;
}
