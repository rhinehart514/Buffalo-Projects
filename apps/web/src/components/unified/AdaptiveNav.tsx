"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button, Skeleton } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * AdaptiveNav — single nav component for the entire product.
 * Morphs based on auth state:
 *   - Public: How it works | Example | Sign in | [Drop a project]
 *   - Authenticated: Now | [user dropdown]
 *   - Editor: floating pill (← My Project Page | Sign out)
 */
export function AdaptiveNav() {
  const pathname = usePathname();
  const { user, loading, initialized, signOut, builderHandle } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const [mounted, setMounted] = useState(false);
  const isAuthenticated = mounted && initialized && !!user;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const hamburgerAuthRef = useRef<HTMLButtonElement>(null);
  const hamburgerPublicRef = useRef<HTMLButtonElement>(null);
  const userButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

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
      ? "text-foreground font-medium border-b-2 border-foreground py-3"
      : "text-foreground-secondary hover:text-foreground border-b-2 border-transparent py-3";

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  // User initial for avatar
  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "?";

  // Loading state — minimal nav
  if (!mounted || loading || !initialized) {
    return (
      <nav
        aria-label="Main navigation"
        className="fixed left-0 right-0 top-0 z-50 border-b border-border/50 bg-card/95"
      >
        <div className="flex items-center justify-between px-6 md:px-12 py-5">
          <Link
            href="/"
            className={`text-sm font-mono text-foreground-secondary tracking-wider hover:text-foreground transition-colors ${focusRing}`}
          >
            Buffalo
          </Link>
          <Skeleton
            className="h-4 w-20 bg-card"
            role="status"
            aria-label="Checking account status"
          />
        </div>
      </nav>
    );
  }

  // Editor mode — floating pill
  if (isEditor) {
    return (
      <nav
        aria-label="Editor navigation"
        className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-card border border-border bg-card/95 px-4 py-2 shadow-sm"
      >
        <Link
          href={builderHandle ? `/b/${builderHandle}` : "/app"}
          className={`text-xs text-foreground-secondary/80 hover:text-foreground transition-colors ${focusRing}`}
        >
          ← My Project Page
        </Link>
        <span className="text-border">|</span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={handleSignOut}
          className={`h-auto px-0 py-0 text-xs text-foreground-secondary hover:bg-transparent hover:text-destructive ${focusRing}`}
        >
          Sign out
        </Button>
      </nav>
    );
  }

  // Hamburger icon shared between public/auth
  const hamburgerIcon = (open: boolean) => (
    <span className="flex flex-col items-center justify-center gap-1">
      <span
        className={`block h-0.5 w-5 bg-foreground-secondary transition-transform ${open ? "translate-y-1.5 rotate-45" : ""}`}
      />
      <span
        className={`block h-0.5 w-5 bg-foreground-secondary transition-opacity ${open ? "opacity-0" : ""}`}
      />
      <span
        className={`block h-0.5 w-5 bg-foreground-secondary transition-transform ${open ? "-translate-y-1.5 -rotate-45" : ""}`}
      />
    </span>
  );

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-border/50 bg-card/95">
      <nav aria-label="Main navigation">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-button focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
        >
          Skip to content
        </a>
        <div className="flex items-center justify-between px-6 md:px-10 py-1.5">
          <Link
            href="/"
            className={`text-sm font-mono text-foreground-secondary tracking-wider hover:text-foreground transition-colors py-3 ${focusRing}`}
          >
            Buffalo
          </Link>

          <div className="flex items-center gap-6">
            {isAuthenticated ? (
              <>
                {/* Core authenticated nav */}
                <Link
                  href="/app"
                  className={`text-sm transition-colors ${isActive("/app")} hidden sm:block ${focusRing}`}
                >
                  Now
                </Link>
                {/* User avatar dropdown */}
                <div className="relative hidden sm:block" ref={userMenuRef}>
                  <Button
                    type="button"
                    ref={userButtonRef}
                    variant="secondary"
                    size="icon-sm"
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className={`size-8 rounded-full bg-muted text-xs font-medium text-foreground hover:bg-muted/70 ${focusRing}`}
                    aria-label="User menu"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="true"
                  >
                    {userInitial}
                  </Button>

                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 rounded-card border border-border bg-card py-1 shadow-sm">
                      {/* Email display */}
                      <div className="px-3 py-2 border-b border-border">
                        <p className="text-xs text-foreground-secondary truncate">
                          {user.email}
                        </p>
                      </div>

                      <Link
                        href="/app/settings"
                        className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-card transition-colors ${focusRing}`}
                      >
                        Settings
                      </Link>
                      {builderHandle && (
                        <Link
                          href={`/b/${builderHandle}`}
                          className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-card transition-colors ${focusRing}`}
                        >
                          Public page
                        </Link>
                      )}
                      <div className="border-t border-border mt-1 pt-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleSignOut}
                          className={`w-full justify-start px-3 text-sm text-foreground-secondary hover:bg-muted hover:text-destructive ${focusRing}`}
                        >
                          Sign out
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Mobile hamburger */}
                <Button
                  type="button"
                  ref={hamburgerAuthRef}
                  variant="ghost"
                  size="icon-lg"
                  onClick={() => setMobileOpen(!mobileOpen)}
                  leftIcon={hamburgerIcon(mobileOpen)}
                  className={`-m-1.5 sm:hidden ${focusRing}`}
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                />
              </>
            ) : (
              <>
                {/* Public nav */}
                <Link
                  href="/discover"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 md:block ${focusRing}`}
                >
                  For orgs
                </Link>
                <Link
                  href="/developers"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 md:block ${focusRing}`}
                >
                  For developers
                </Link>
                <Link
                  href="/how-it-works"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 sm:block ${focusRing}`}
                >
                  How it works
                </Link>
                <Link
                  href="/example"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 lg:block ${focusRing}`}
                >
                  Example
                </Link>
                <Link
                  href="/signin"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 sm:block ${focusRing}`}
                >
                  Sign in
                </Link>
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className={`hidden rounded-full px-5 text-sm font-semibold sm:inline-flex ${focusRing}`}
                >
                  <Link href="/join">Drop a project</Link>
                </Button>

                {/* Mobile hamburger */}
                <Button
                  type="button"
                  ref={hamburgerPublicRef}
                  variant="ghost"
                  size="icon-lg"
                  onClick={() => setMobileOpen(!mobileOpen)}
                  leftIcon={hamburgerIcon(mobileOpen)}
                  className={`-m-1.5 sm:hidden ${focusRing}`}
                  aria-label="Menu"
                  aria-expanded={mobileOpen}
                />
              </>
            )}
          </div>
        </div>

        {/* Mobile menu — authenticated */}
        {mobileOpen && isAuthenticated && (
          <div
            ref={menuRef}
            className="border-t border-border px-6 py-4 flex flex-col sm:hidden bg-card/95"
          >
            <Link
              href={builderHandle ? `/b/${builderHandle}` : "/app"}
              className={`text-sm transition-colors ${isActive("/b")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              My work
            </Link>
            <Link
              href="/app"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Now
            </Link>
            <Link
              href="/app/settings"
              className={`text-sm text-foreground-secondary/80 hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Settings
            </Link>
            <div className="border-t border-border mt-2 pt-2">
              <span className="block max-w-full truncate py-2 text-xs text-foreground-secondary/60">
                {user?.email}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  handleSignOut();
                  closeMobileMenu();
                }}
                className={`h-auto justify-start px-0 py-3 text-sm text-foreground-secondary/80 hover:bg-transparent hover:text-destructive ${focusRing}`}
              >
                Sign out
              </Button>
            </div>
          </div>
        )}

        {/* Mobile menu — public */}
        {mobileOpen && !isAuthenticated && (
          <div
            ref={menuRef}
            className="border-t border-border px-6 py-4 flex flex-col sm:hidden bg-card/95"
          >
            <Link
              href="/discover"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              For orgs
            </Link>
            <Link
              href="/developers"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              For developers
            </Link>
            <Link
              href="/how-it-works"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              How it works
            </Link>
            <Link
              href="/example"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Example
            </Link>
            <Link
              href="/signin"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Sign in
            </Link>
            <Link
              href="/join"
              className={`text-sm font-medium text-foreground hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Drop a project
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
