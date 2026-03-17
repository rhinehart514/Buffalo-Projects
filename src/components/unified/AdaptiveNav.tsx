"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuthStore } from "@/stores/authStore";

/**
 * AdaptiveNav — single nav component for the entire product.
 * Morphs based on auth state:
 *   - Public: Home | Curriculum | Program | Sign in | [Join]
 *   - Authenticated: Home | Dashboard | Curriculum | user | Sign out
 *   - Editor: floating pill (← Dashboard | Sign out)
 */
export function AdaptiveNav() {
  const pathname = usePathname();
  const { user, signOut } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const isAuthenticated = !!user;

  // Editor mode: floating pill in top-right
  if (isEditor) {
    return (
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
    );
  }

  return (
    <nav className="fixed left-0 right-0 top-0 z-50 border-b border-white/[0.06] bg-[#09090b]/90 backdrop-blur-sm">
      <div className="flex items-center justify-between px-6 md:px-12 py-5">
        <Link
          href="/"
          className="text-sm font-mono text-white/50 tracking-wider hover:text-white/70 transition-colors"
        >
          {isAuthenticated ? "Buffalo Projects" : "Buffalo, NY"}
        </Link>

        <div className="flex items-center gap-6">
          {isAuthenticated ? (
            <>
              {pathname !== "/dashboard" && (
                <Link
                  href="/dashboard"
                  className="text-sm text-white/50 hover:text-white transition-colors"
                >
                  Dashboard
                </Link>
              )}
              <Link
                href="/curriculum"
                className="hidden text-sm text-white/50 hover:text-white transition-colors sm:block"
              >
                Curriculum
              </Link>
              <span className="text-sm text-white/40">{user.email}</span>
              <button
                onClick={() => void signOut()}
                className="text-sm text-white/40 hover:text-red-400 transition-colors"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/curriculum"
                className="hidden text-sm text-white/50 hover:text-white transition-colors sm:block"
              >
                Curriculum
              </Link>
              <Link
                href="/program"
                className="hidden text-sm text-white/50 hover:text-white transition-colors sm:block"
              >
                Program
              </Link>
              <Link
                href="/signin"
                className="text-sm text-white/50 hover:text-white transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/apply"
                className="text-sm font-medium text-white bg-blue-500 px-5 py-2 rounded-full hover:brightness-110 transition-all"
              >
                Join
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
