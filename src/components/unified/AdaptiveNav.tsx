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
  const { user, loading, signOut, builderHandle } = useAuthStore();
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

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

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
    window.requestAnimationFrame(() => button?.focus());
  }, [isAuthenticated]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/")
      ? "text-foreground font-medium border-b-2 border-primary py-3"
      : "text-muted-foreground hover:text-foreground border-b-2 border-transparent py-3";

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  // Don't render nav links until auth state resolves
  if (loading) {
    return (
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur-sm">
        <div className="flex items-center justify-between px-6 md:px-12 py-5">
          <Link
            href="/"
            className="text-sm font-mono text-muted-foreground tracking-wider hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Buffalo, NY
          </Link>
          <div className="h-4 w-20 animate-pulse rounded bg-border" />
        </div>
      </nav>
    );
  }

  // Editor mode: floating pill in top-right
  if (isEditor) {
    return (
      <nav
        aria-label="Editor navigation"
        className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-full border border-border bg-background/90 backdrop-blur-sm px-4 py-2"
      >
        <Link
          href="/dashboard"
          className="text-xs text-muted-foreground/80 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          ← Dashboard
        </Link>
        <span className="text-border">|</span>
        <button
          onClick={handleSignOut}
          className="text-xs text-muted-foreground hover:text-red-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Sign out
        </button>
      </nav>
    );
  }

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur-sm">
      <nav aria-label="Main navigation">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-foreground focus:rounded"
        >
          Skip to content
        </a>
        <div className="flex items-center justify-between px-6 md:px-12 py-2">
          <Link
            href="/"
            className="text-sm font-mono text-muted-foreground tracking-wider hover:text-foreground transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {isAuthenticated ? "Buffalo Projects" : "Buffalo, NY"}
          </Link>

          <div className="flex items-center gap-6">
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className={`text-sm transition-colors ${isActive("/dashboard")} hidden sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                >
                  Dashboard
                </Link>
                <Link
                  href="/builders"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/builders")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                >
                  Builders
                </Link>
                <Link
                  href="/opportunities"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/opportunities")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                >
                  Opportunities
                </Link>
                <Link
                  href={builderHandle ? `/b/${builderHandle}` : "/dashboard"}
                  className="hidden text-sm text-muted-foreground hover:text-foreground transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Proof Page
                </Link>
                <span className="hidden max-w-[150px] truncate text-sm text-muted-foreground/80 sm:inline">
                  {user.email}
                </span>
                <Link
                  href="/dashboard/settings"
                  className="hidden text-sm text-muted-foreground/80 hover:text-foreground transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Settings
                </Link>
                <button
                  onClick={handleSignOut}
                  className="hidden text-sm text-muted-foreground/80 hover:text-red-400 transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Sign out
                </button>
                {/* Mobile hamburger — authenticated */}
                <button
                  ref={hamburgerAuthRef}
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="sm:hidden flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] p-2.5 -m-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                >
                  <span
                    className={`block h-0.5 w-5 bg-muted-foreground transition-transform ${mobileOpen ? "translate-y-1.5 rotate-45" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-muted-foreground transition-opacity ${mobileOpen ? "opacity-0" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-muted-foreground transition-transform ${mobileOpen ? "-translate-y-1.5 -rotate-45" : ""}`}
                  />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/program"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/program")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                >
                  Program
                </Link>
                <Link
                  href="/builders"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/builders")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                >
                  Builders
                </Link>
                <Link
                  href="/opportunities"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/opportunities")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                >
                  Opportunities
                </Link>
                <Link
                  href="/signin"
                  className="hidden text-sm text-muted-foreground hover:text-foreground transition-colors py-3 sm:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="hidden text-sm font-medium text-foreground bg-primary px-5 py-2 rounded-full hover:brightness-110 transition-all sm:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Apply →
                </Link>
                {/* Mobile hamburger */}
                <button
                  ref={hamburgerPublicRef}
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="sm:hidden flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] p-2.5 -m-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                >
                  <span
                    className={`block h-0.5 w-5 bg-muted-foreground transition-transform ${mobileOpen ? "translate-y-1.5 rotate-45" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-muted-foreground transition-opacity ${mobileOpen ? "opacity-0" : ""}`}
                  />
                  <span
                    className={`block h-0.5 w-5 bg-muted-foreground transition-transform ${mobileOpen ? "-translate-y-1.5 -rotate-45" : ""}`}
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
            className="border-t border-border px-6 py-4 flex flex-col sm:hidden bg-background"
          >
            <Link
              href="/dashboard"
              className={`text-sm transition-colors ${isActive("/dashboard")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              onClick={closeMobileMenu}
            >
              Dashboard
            </Link>
            <Link
              href="/builders"
              className={`text-sm transition-colors ${isActive("/builders")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              onClick={closeMobileMenu}
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className={`text-sm transition-colors ${isActive("/opportunities")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href={builderHandle ? `/b/${builderHandle}` : "/dashboard"}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              onClick={closeMobileMenu}
            >
              Proof Page
            </Link>
            <span className="max-w-[150px] truncate py-3 text-sm text-muted-foreground/80">
              {user?.email}
            </span>
            <Link
              href="/dashboard/settings"
              className="text-sm text-muted-foreground/80 hover:text-foreground transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              onClick={closeMobileMenu}
            >
              Settings
            </Link>
            <button
              onClick={() => {
                handleSignOut();
                closeMobileMenu();
              }}
              className="py-3 text-sm text-muted-foreground/80 hover:text-red-400 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Sign out
            </button>
          </div>
        )}

        {/* Mobile menu — public */}
        {mobileOpen && !isAuthenticated && (
          <div
            ref={menuRef}
            className="border-t border-border px-6 py-4 flex flex-col sm:hidden bg-background"
          >
            <Link
              href="/program"
              className={`text-sm transition-colors ${isActive("/program")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              onClick={closeMobileMenu}
            >
              Program
            </Link>
            <Link
              href="/builders"
              className={`text-sm transition-colors ${isActive("/builders")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              onClick={closeMobileMenu}
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className={`text-sm transition-colors ${isActive("/opportunities")} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href="/signin"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              onClick={closeMobileMenu}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="text-sm font-medium text-primary hover:text-primary transition-colors py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
