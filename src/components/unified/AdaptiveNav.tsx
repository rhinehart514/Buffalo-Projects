"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";

/**
 * AdaptiveNav — single nav component for the entire product.
 * Morphs based on auth state:
 *   - Public: Program | Builders | Opportunities | Sign in | [Apply →]
 *   - Authenticated: Dashboard | Builders | Opportunities | Proof Page | user | Settings | Sign out
 *   - Editor: floating pill (← Dashboard | Sign out)
 */
export function AdaptiveNav() {
  const pathname = usePathname();
  const { user, loading, signOut } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const isAuthenticated = !!user;
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerAuthRef = useRef<HTMLButtonElement>(null);
  const hamburgerPublicRef = useRef<HTMLButtonElement>(null);

  // Close mobile menu on Escape key
  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Focus trap: cycle Tab through menu items only when open
  useEffect(() => {
    if (!mobileOpen || !menuRef.current) {
      return;
    }

    const menu = menuRef.current;
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const handleTrap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") {
        return;
      }

      const focusable = Array.from(
        menu.querySelectorAll<HTMLElement>(focusableSelector),
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    // Focus first menu item on open
    const focusable = menu.querySelectorAll<HTMLElement>(focusableSelector);
    if (focusable.length > 0) {
      focusable[0]!.focus();
    }

    document.addEventListener("keydown", handleTrap);
    return () => document.removeEventListener("keydown", handleTrap);
  }, [mobileOpen]);

  // Return focus to hamburger button on close
  const closeMobileMenu = useCallback(() => {
    setMobileOpen(false);
    const button = isAuthenticated
      ? hamburgerAuthRef.current
      : hamburgerPublicRef.current;
    requestAnimationFrame(() => button?.focus());
  }, [isAuthenticated]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/")
      ? "text-white font-medium border-b-2 border-blue-500 py-3"
      : "text-white/50 hover:text-white border-b-2 border-transparent py-3";

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  // Don't render nav links until auth state resolves
  if (loading) {
    return (
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-white/[0.06] bg-[#09090b]/90 backdrop-blur-sm">
        <div className="flex items-center justify-between px-6 md:px-12 py-5">
          <Link
            href="/"
            className="text-sm font-mono text-white/50 tracking-wider hover:text-white/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
          >
            Buffalo, NY
          </Link>
          <div className="h-4 w-20 animate-pulse rounded bg-white/[0.06]" />
        </div>
      </nav>
    );
  }

  // Editor mode: floating pill in top-right
  if (isEditor) {
    return (
      <nav
        aria-label="Editor navigation"
        className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#09090b]/90 backdrop-blur-sm px-4 py-2"
      >
        <Link
          href="/dashboard"
          className="text-xs text-white/40 hover:text-white/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
        >
          ← Dashboard
        </Link>
        <span className="text-white/10">|</span>
        <button
          onClick={handleSignOut}
          className="text-xs text-white/50 hover:text-red-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
        >
          Sign out
        </button>
      </nav>
    );
  }

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-white/[0.06] bg-[#09090b]/90 backdrop-blur-sm">
      <nav aria-label="Main navigation">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-600 focus:text-white focus:rounded"
        >
          Skip to content
        </a>
        <div className="flex items-center justify-between px-6 md:px-12 py-2">
          <Link
            href="/"
            className="text-sm font-mono text-white/50 tracking-wider hover:text-white/70 transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
          >
            {isAuthenticated ? "Buffalo Projects" : "Buffalo, NY"}
          </Link>

          <div className="flex items-center gap-6">
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className={`text-sm transition-colors ${isActive("/dashboard")} hidden sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]`}
                >
                  Dashboard
                </Link>
                <Link
                  href="/builders"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/builders")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]`}
                >
                  Builders
                </Link>
                <Link
                  href="/opportunities"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/opportunities")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]`}
                >
                  Opportunities
                </Link>
                <Link
                  href="/dashboard"
                  className="hidden text-sm text-white/50 hover:text-white transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Proof Page
                </Link>
                <span className="hidden max-w-[150px] truncate text-sm text-white/40 sm:inline">
                  {user.email}
                </span>
                <Link
                  href="/dashboard/settings"
                  className="hidden text-sm text-white/40 hover:text-white transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Settings
                </Link>
                <button
                  onClick={handleSignOut}
                  className="hidden text-sm text-white/40 hover:text-red-400 transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Sign out
                </button>
                {/* Mobile hamburger — authenticated */}
                <button
                  ref={hamburgerAuthRef}
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="sm:hidden flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] p-2.5 -m-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                >
                  <span
                    className={`block h-0.5 w-5 bg-white/50 transition-transform ${mobileOpen ? "translate-y-1.5 rotate-45" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-white/50 transition-opacity ${mobileOpen ? "opacity-0" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-white/50 transition-transform ${mobileOpen ? "-translate-y-1.5 -rotate-45" : ""}`}
                  />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/program"
                  className="hidden text-sm text-white/50 hover:text-white transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Program
                </Link>
                <Link
                  href="/builders"
                  className="hidden text-sm text-white/50 hover:text-white transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Builders
                </Link>
                <Link
                  href="/opportunities"
                  className="hidden text-sm text-white/50 hover:text-white transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Opportunities
                </Link>
                <Link
                  href="/signin"
                  className="hidden text-sm text-white/50 hover:text-white transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Sign in
                </Link>
                <Link
                  href="/apply"
                  className="hidden text-sm font-medium text-white bg-blue-500 px-5 py-2 rounded-full hover:brightness-110 transition-all sm:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                >
                  Apply →
                </Link>
                {/* Mobile hamburger */}
                <button
                  ref={hamburgerPublicRef}
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="sm:hidden flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] p-2.5 -m-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                >
                  <span
                    className={`block h-0.5 w-5 bg-white/50 transition-transform ${mobileOpen ? "translate-y-1.5 rotate-45" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-white/50 transition-opacity ${mobileOpen ? "opacity-0" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-white/50 transition-transform ${mobileOpen ? "-translate-y-1.5 -rotate-45" : ""}`}
                  />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile menu — authenticated */}
        {mobileOpen && isAuthenticated && (
          <div
            ref={menuRef}
            className="border-t border-white/[0.06] px-6 py-4 flex flex-col sm:hidden bg-[#09090b]"
          >
            <Link
              href="/dashboard"
              className={`text-sm transition-colors ${isActive("/dashboard")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]`}
              onClick={closeMobileMenu}
            >
              Dashboard
            </Link>
            <Link
              href="/builders"
              className={`text-sm transition-colors ${isActive("/builders")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]`}
              onClick={closeMobileMenu}
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className={`text-sm transition-colors ${isActive("/opportunities")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href="/dashboard"
              className="text-sm text-white/50 hover:text-white transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Proof Page
            </Link>
            <span className="max-w-[150px] truncate py-3 text-sm text-white/40">
              {user?.email}
            </span>
            <Link
              href="/dashboard/settings"
              className="text-sm text-white/40 hover:text-white transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Settings
            </Link>
            <button
              onClick={() => {
                handleSignOut();
                closeMobileMenu();
              }}
              className="py-3 text-sm text-white/40 hover:text-red-400 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
            >
              Sign out
            </button>
          </div>
        )}

        {/* Mobile menu — public */}
        {mobileOpen && !isAuthenticated && (
          <div
            ref={menuRef}
            className="border-t border-white/[0.06] px-6 py-4 flex flex-col sm:hidden bg-[#09090b]"
          >
            <Link
              href="/program"
              className="text-sm text-white/50 hover:text-white transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Program
            </Link>
            <Link
              href="/builders"
              className="text-sm text-white/50 hover:text-white transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className="text-sm text-white/50 hover:text-white transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href="/signin"
              className="text-sm text-white/50 hover:text-white transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Sign in
            </Link>
            <Link
              href="/apply"
              className="text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              onClick={closeMobileMenu}
            >
              Apply →
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
