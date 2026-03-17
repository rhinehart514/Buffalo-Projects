"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useAuthStore } from "@/stores/authStore";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user, signOut } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");

  // Editor mode: floating pill in top-right
  if (isEditor) {
    return (
      <>
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#09090b]/90 backdrop-blur-sm px-4 py-2">
          <Link
            href="/dashboard"
            className="text-xs text-white/40 hover:text-white/70 transition-colors"
          >
            ← Dashboard
          </Link>
          <span className="text-white/10">|</span>
          <button
            onClick={() => void signOut()}
            className="text-xs text-white/30 hover:text-red-400 transition-colors"
          >
            Sign out
          </button>
        </div>
        {children}
      </>
    );
  }

  // Standard mode: top nav bar
  return (
    <div className="min-h-screen bg-[#09090b]">
      <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
        <Link
          href="/"
          className="text-sm font-mono text-white/30 tracking-wider hover:text-white/50 transition-colors"
        >
          Buffalo Projects
        </Link>
        <div className="flex items-center gap-4">
          {pathname !== "/dashboard" && (
            <Link
              href="/dashboard"
              className="text-sm text-white/30 hover:text-white/50 transition-colors"
            >
              Dashboard
            </Link>
          )}
          <span className="text-sm text-white/40">{user?.email}</span>
          <button
            onClick={() => void signOut()}
            className="text-sm text-white/30 hover:text-red-400 transition-colors"
          >
            Sign out
          </button>
        </div>
      </nav>
      {children}
    </div>
  );
}
