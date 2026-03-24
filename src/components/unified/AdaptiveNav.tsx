"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * AdaptiveNav — single nav component for the entire product.
 * Morphs based on auth state:
 *   - Public: Program | Builders | Opportunities | Sign in | [Sign up →]
 *   - Authenticated: Dashboard | Builders | Opportunities | [user dropdown]
 *   - Editor: floating pill (← Dashboard | Sign out)
 */
export function AdaptiveNav() {
  const pathname = usePathname();
  const { user, loading, signOut, builderHandle } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const isAuthenticated = !!user;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const hamburgerAuthRef = useRef<HTMLButtonElement>(null);
  const hamburgerPublicRef = useRef<HTMLButtonElement>(null);
  const userButtonRef = useRef<HTMLButtonElement>(null);

  // Close mobile menu on Escape key
  useEffect(() => {
    if (!mobileOpen && !userMenuOpen) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (userMenuOpen) {
          setUserMenuOpen(false);
          userButtonRef.current?.focus();
        } else {
          setMobileOpen(false);
        }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileOpen, userMenuOpen]);

  // Close user menu on click outside
  useEffect(() => {
    if (!userMenuOpen) {
      return;
    }
    const handleClick = (e: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [userMenuOpen]);

  // Close menus on route change
  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Focus trap: cycle Tab through menu items only when mobile menu open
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

    const focusable = menu.querySelectorAll<HTMLElement>(focusableSelector);
    if (focusable.length > 0) {
      focusable[0]!.focus();
    }

    document.addEventListener("keydown", handleTrap);
    return () => document.removeEventListener("keydown", handleTrap);
  }, [mobileOpen]);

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

  // User initial for avatar
  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "?";

  // Loading state — minimal nav
  if (loading) {
    return (
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur-sm">
        <div className="flex items-center justify-between px-6 md:px-12 py-5">
          <Link
            href="/"
            className={`text-sm font-mono text-muted-foreground tracking-wider hover:text-foreground transition-colors ${focusRing}`}
          >
            Buffalo Projects
          </Link>
          <div className="h-4 w-20 animate-pulse rounded bg-border" />
        </div>
      </nav>
    );
  }

  // Editor mode — floating pill
  if (isEditor) {
    return (
      <nav
        aria-label="Editor navigation"
        className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-full border border-border bg-background/90 backdrop-blur-sm px-4 py-2"
      >
        <Link
          href="/dashboard"
          className={`text-xs text-muted-foreground/80 hover:text-foreground transition-colors ${focusRing}`}
        >
          ← Dashboard
        </Link>
        <span className="text-border">|</span>
        <button
          onClick={handleSignOut}
          className={`text-xs text-muted-foreground hover:text-red-400 transition-colors ${focusRing}`}
        >
          Sign out
        </button>
      </nav>
    );
  }

  // Hamburger icon shared between public/auth
  const hamburgerIcon = (open: boolean) => (
    <>
      <span
        className={`block h-0.5 w-5 bg-muted-foreground transition-transform ${open ? "translate-y-1.5 rotate-45" : ""}`}
      />
      <span
        className={`block h-0.5 w-5 bg-muted-foreground transition-opacity ${open ? "opacity-0" : ""}`}
      />
      <span
        className={`block h-0.5 w-5 bg-muted-foreground transition-transform ${open ? "-translate-y-1.5 -rotate-45" : ""}`}
      />
    </>
  );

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
            className={`text-sm font-mono text-muted-foreground tracking-wider hover:text-foreground transition-colors py-3 ${focusRing}`}
          >
            Buffalo Projects
          </Link>

          <div className="flex items-center gap-6">
            {isAuthenticated ? (
              <>
                {/* Core nav — 3 items */}
                <Link
                  href="/dashboard"
                  className={`text-sm transition-colors ${isActive("/dashboard")} hidden sm:block ${focusRing}`}
                >
                  Dashboard
                </Link>
                <Link
                  href="/builders"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/builders")} ${focusRing}`}
                >
                  Builders
                </Link>
                <Link
                  href="/opportunities"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/opportunities")} ${focusRing}`}
                >
                  Opportunities
                </Link>

                {/* User avatar dropdown */}
                <div className="relative hidden sm:block" ref={userMenuRef}>
                  <button
                    ref={userButtonRef}
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className={`flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-xs font-medium text-primary hover:bg-primary/25 transition-colors ${focusRing}`}
                    aria-label="User menu"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="true"
                  >
                    {userInitial}
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-background shadow-lg py-1">
                      {/* Email display */}
                      <div className="px-3 py-2 border-b border-border">
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                      </div>

                      <Link
                        href={
                          builderHandle
                            ? `/b/${builderHandle}`
                            : "/dashboard"
                        }
                        className={`block px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors ${focusRing}`}
                      >
                        Proof Page
                      </Link>
                      <Link
                        href="/dashboard/settings"
                        className={`block px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors ${focusRing}`}
                      >
                        Settings
                      </Link>
                      <div className="border-t border-border mt-1 pt-1">
                        <button
                          onClick={handleSignOut}
                          className={`block w-full px-3 py-2 text-left text-sm text-muted-foreground hover:text-red-400 hover:bg-muted/50 transition-colors ${focusRing}`}
                        >
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Mobile hamburger */}
                <button
                  ref={hamburgerAuthRef}
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className={`sm:hidden flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] p-2.5 -m-1.5 ${focusRing}`}
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                >
                  {hamburgerIcon(mobileOpen)}
                </button>
              </>
            ) : (
              <>
                {/* Public nav */}
                <Link
                  href="/program"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/program")} ${focusRing}`}
                >
                  Program
                </Link>
                <Link
                  href="/builders"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/builders")} ${focusRing}`}
                >
                  Builders
                </Link>
                <Link
                  href="/opportunities"
                  className={`hidden text-sm transition-colors sm:block ${isActive("/opportunities")} ${focusRing}`}
                >
                  Opportunities
                </Link>
                <Link
                  href="/signin"
                  className={`hidden text-sm text-muted-foreground hover:text-foreground transition-colors py-3 sm:block ${focusRing}`}
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className={`hidden text-sm font-medium text-foreground bg-primary px-5 py-2 rounded-full hover:brightness-110 transition-all sm:inline-flex ${focusRing}`}
                >
                  Sign up
                </Link>

                {/* Mobile hamburger */}
                <button
                  ref={hamburgerPublicRef}
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className={`sm:hidden flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] p-2.5 -m-1.5 ${focusRing}`}
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                >
                  {hamburgerIcon(mobileOpen)}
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
              className={`text-sm transition-colors ${isActive("/dashboard")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Dashboard
            </Link>
            <Link
              href="/builders"
              className={`text-sm transition-colors ${isActive("/builders")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className={`text-sm transition-colors ${isActive("/opportunities")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href={builderHandle ? `/b/${builderHandle}` : "/dashboard"}
              className={`text-sm text-muted-foreground hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Proof Page
            </Link>
            <Link
              href="/dashboard/settings"
              className={`text-sm text-muted-foreground/80 hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Settings
            </Link>
            <div className="border-t border-border mt-2 pt-2">
              <span className="block max-w-full truncate py-2 text-xs text-muted-foreground/60">
                {user?.email}
              </span>
              <button
                onClick={() => {
                  handleSignOut();
                  closeMobileMenu();
                }}
                className={`py-3 text-sm text-muted-foreground/80 hover:text-red-400 transition-colors text-left ${focusRing}`}
              >
                Sign out
              </button>
            </div>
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
              className={`text-sm transition-colors ${isActive("/program")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Program
            </Link>
            <Link
              href="/builders"
              className={`text-sm transition-colors ${isActive("/builders")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Builders
            </Link>
            <Link
              href="/opportunities"
              className={`text-sm transition-colors ${isActive("/opportunities")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href="/signin"
              className={`text-sm text-muted-foreground hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className={`text-sm font-medium text-primary hover:text-primary transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Sign up
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
