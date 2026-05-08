"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";

const focusRing = "focus-visible:outline-none focus-visible:ring-0";

/**
 * AdaptiveNav — single nav component for the entire product.
 * Morphs based on auth state:
 *   - Public: Explore | How it works | Opportunities | Cohorts | Sign in | [Create page]
 *   - Authenticated: Home | Work | Update | My Page | Opportunities | [user dropdown]
 *   - Editor: floating pill (← My Project Page | Sign out)
 */
export function AdaptiveNav() {
  const pathname = usePathname();
  const { user, loading, initialized, signOut, builderHandle, builderMode } =
    useAuthStore();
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
      ? "text-foreground font-medium border-b-2 border-primary py-3"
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
        className="fixed left-0 right-0 top-0 z-50 border-b border-glass-border/50 bg-glass-fill/80 backdrop-blur-md"
      >
        <div className="flex items-center justify-between px-6 md:px-12 py-5">
          <Link
            href="/"
            className={`text-sm font-mono text-foreground-secondary tracking-wider hover:text-foreground transition-colors ${focusRing}`}
          >
            Buffalo
          </Link>
          <div
            className="h-4 w-20 animate-pulse rounded bg-glass-fill-elevated"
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
        className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-full border border-glass-border bg-glass-fill/95 backdrop-blur-sm px-4 py-2"
      >
        <Link
          href={builderHandle ? `/b/${builderHandle}` : "/app"}
          className={`text-xs text-foreground-secondary/80 hover:text-foreground transition-colors ${focusRing}`}
        >
          ← My Project Page
        </Link>
        <span className="text-border">|</span>
        <button
          onClick={handleSignOut}
          className={`text-xs text-foreground-secondary hover:text-destructive transition-colors ${focusRing}`}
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
        className={`block h-0.5 w-5 bg-foreground-secondary transition-transform ${open ? "translate-y-1.5 rotate-45" : ""}`}
      />
      <span
        className={`block h-0.5 w-5 bg-foreground-secondary transition-opacity ${open ? "opacity-0" : ""}`}
      />
      <span
        className={`block h-0.5 w-5 bg-foreground-secondary transition-transform ${open ? "-translate-y-1.5 -rotate-45" : ""}`}
      />
    </>
  );

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-glass-border/50 bg-glass-fill/80 backdrop-blur-md">
      <nav aria-label="Main navigation">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-foreground focus:rounded"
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
                  Home
                </Link>
                <Link
                  href="/app/projects"
                  className={`text-sm transition-colors ${isActive("/app/projects")} hidden md:block ${focusRing}`}
                >
                  Work
                </Link>
                <Link
                  href="/app/log"
                  className={`text-sm transition-colors ${isActive("/app/log")} hidden lg:block ${focusRing}`}
                >
                  Update
                </Link>
                <Link
                  href="/app/proof"
                  className={`text-sm transition-colors ${isActive("/app/proof")} hidden lg:block ${focusRing}`}
                >
                  My Page
                </Link>
                <Link
                  href="/app/opportunities"
                  className={`text-sm transition-colors ${isActive("/app/opportunities")} hidden lg:block ${focusRing}`}
                >
                  Opportunities
                </Link>
                {builderMode === "cohort" && (
                  <Link
                    href="/app/cohort"
                    className={`text-sm transition-colors ${isActive("/app/cohort")} hidden lg:block ${focusRing}`}
                  >
                    Cohort
                  </Link>
                )}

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
                    <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-glass-border bg-glass-fill-strong py-1 shadow-lg backdrop-blur-[56px]">
                      {/* Email display */}
                      <div className="px-3 py-2 border-b border-glass-border">
                        <p className="text-xs text-foreground-secondary truncate">
                          {user.email}
                        </p>
                      </div>

                      <Link
                        href="/app/proof"
                        className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
                      >
                        My Page
                      </Link>
                      <Link
                        href="/app/opportunities"
                        className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
                      >
                        Opportunities
                      </Link>
                      {builderHandle && (
                        <Link
                          href={`/b/${builderHandle}`}
                          className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
                        >
                          Public page
                        </Link>
                      )}
                      <Link
                        href="/app/profile"
                        className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
                      >
                        Identity
                      </Link>
                      <Link
                        href="/app/integrations"
                        className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
                      >
                        Integrations
                      </Link>
                      <Link
                        href="/app/settings"
                        className={`block px-3 py-2 text-sm text-foreground-secondary hover:text-foreground hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
                      >
                        Settings
                      </Link>
                      <div className="border-t border-glass-border mt-1 pt-1">
                        <button
                          onClick={handleSignOut}
                          className={`block w-full px-3 py-2 text-left text-sm text-foreground-secondary hover:text-destructive hover:bg-glass-fill-elevated transition-colors ${focusRing}`}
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
                  href="/how-it-works"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 sm:block ${focusRing}`}
                >
                  How it works
                </Link>
                <Link
                  href="/opportunities"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 md:block ${focusRing}`}
                >
                  Opportunities
                </Link>
                <Link
                  href="/example"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 lg:block ${focusRing}`}
                >
                  Example
                </Link>
                <Link
                  href="/cohorts"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 lg:block ${focusRing}`}
                >
                  Cohorts
                </Link>
                <Link
                  href="/signin"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 sm:block ${focusRing}`}
                >
                  Sign in
                </Link>
                <Link
                  href="/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew"
                  className={`hidden rounded-full bg-[#EAEDF3] px-5 py-2 text-sm font-semibold text-[#0A0D14] transition-all hover:bg-white sm:inline-flex ${focusRing}`}
                >
                  Create page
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
            className="border-t border-glass-border px-6 py-4 flex flex-col sm:hidden bg-glass-fill/95 backdrop-blur-md"
          >
            <Link
              href={builderHandle ? `/b/${builderHandle}` : "/app"}
              className={`text-sm transition-colors ${isActive("/b")} ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Open page
            </Link>
            <Link
              href="/app"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Home
            </Link>
            <Link
              href="/app/projects"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Work
            </Link>
            <Link
              href="/app/log"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Update
            </Link>
            <Link
              href="/app/proof"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              My Page
            </Link>
            <Link
              href="/app/opportunities"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            {builderMode === "cohort" && (
              <Link
                href="/app/cohort"
                className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
                onClick={closeMobileMenu}
              >
                Cohort
              </Link>
            )}
            <Link
              href="/app/profile"
              className={`text-sm text-foreground-secondary/80 hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Identity
            </Link>
            <Link
              href="/app/integrations"
              className={`text-sm text-foreground-secondary/80 hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Integrations
            </Link>
            <Link
              href="/app/settings"
              className={`text-sm text-foreground-secondary/80 hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Settings
            </Link>
            <div className="border-t border-glass-border mt-2 pt-2">
              <span className="block max-w-full truncate py-2 text-xs text-foreground-secondary/60">
                {user?.email}
              </span>
              <button
                onClick={() => {
                  handleSignOut();
                  closeMobileMenu();
                }}
                className={`py-3 text-sm text-foreground-secondary/80 hover:text-destructive transition-colors text-left ${focusRing}`}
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
            className="border-t border-glass-border px-6 py-4 flex flex-col sm:hidden bg-glass-fill/95 backdrop-blur-md"
          >
            <Link
              href="/how-it-works"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              How it works
            </Link>
            <Link
              href="/opportunities"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Opportunities
            </Link>
            <Link
              href="/example"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Example
            </Link>
            <Link
              href="/cohorts"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Cohorts
            </Link>
            <Link
              href="/signin"
              className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Sign in
            </Link>
            <Link
              href="/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew"
              className={`text-sm font-medium text-primary hover:text-primary transition-colors py-3 ${focusRing}`}
              onClick={closeMobileMenu}
            >
              Create page
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
