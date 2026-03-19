"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { AdaptiveNav } from "@/components/unified/AdaptiveNav";
import { useAuthStore } from "@/stores/authStore";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");

  // Auth guard — redirect unauthenticated users to sign in
  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/signin?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [user, loading, pathname, router]);

  // Show nothing while auth resolves or redirecting
  if (loading || !user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  // Editor mode: AdaptiveNav renders its own floating pill
  if (isEditor) {
    return (
      <>
        <AdaptiveNav />
        <main id="main-content">{children}</main>
      </>
    );
  }

  // Standard mode: nav bar + content
  return (
    <div className="min-h-screen bg-black">
      <AdaptiveNav />
      <main id="main-content">{children}</main>
    </div>
  );
}
