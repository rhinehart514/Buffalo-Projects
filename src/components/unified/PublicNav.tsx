"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function PublicNav() {
  const pathname = usePathname();
  const { user, loading, signOut, builderHandle, builderMode } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const isAuthenticated = !!user;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  // Scroll-glass: transparent at top, .glass after 40px (rAF-throttled)
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 40);
    };
    const onScroll = () => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  // Close on Escape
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

  // Close on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Focus trap
  useEffect(() => {
    if (!mobileOpen || !menuRef.current) {
      return;
    }
    const menu = menuRef.current;
    const sel =
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const handleTrap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") {
        return;
      }
      const focusable = Array.from(menu.querySelectorAll<HTMLElement>(sel));
      if (focusable.length === 0) {
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const focusable = menu.querySelectorAll<HTMLElement>(sel);
    if (focusable.length > 0) {
      focusable[0]!.focus();
    }
    document.addEventListener("keydown", handleTrap);
    return () => document.removeEventListener("keydown", handleTrap);
  }, [mobileOpen]);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
    window.requestAnimationFrame(() => hamburgerRef.current?.focus());
  }, []);

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  // Loading
  if (loading) {
    return (
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-glass-border/50 bg-glass-fill/80 backdrop-blur-md">
        <div className="flex items-center justify-between px-6 md:px-10 h-[60px]">
          <Link href="/" className={`flex items-center gap-2 ${focusRing}`}>
            <span
              aria-hidden="true"
              className="h-[22px] w-[22px] rounded bg-cover bg-center"
              style={{ backgroundImage: "url('/logo.png')" }}
            />
            <span className="text-sm font-medium text-foreground tracking-tight">
              Buffalo Projects
            </span>
          </Link>
          <div className="h-3 w-16 animate-pulse rounded bg-glass-fill-elevated" />
        </div>
      </nav>
    );
  }

  // Editor — floating pill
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
          &larr; My Project Page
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

  const hamburgerIcon = (open: boolean) => (
    <>
      <span
        className={`block h-0.5 w-4 bg-foreground/60 transition-transform ${open ? "translate-y-[5px] rotate-45" : ""}`}
      />
      <span
        className={`block h-0.5 w-4 bg-foreground/60 transition-opacity ${open ? "opacity-0" : ""}`}
      />
      <span
        className={`block h-0.5 w-4 bg-foreground/60 transition-transform ${open ? "-translate-y-[5px] -rotate-45" : ""}`}
      />
    </>
  );

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 transition-all duration-200 ease-out ${
        scrolled ? "glass" : "bg-transparent"
      }`}
    >
      <nav aria-label="Main navigation">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-foreground focus:rounded"
        >
          Skip to content
        </a>

        <div className="flex items-center justify-between px-6 md:px-10 h-[60px]">
          {/* Logo */}
          <Link
            href="/"
            className={`flex items-center gap-2.5 no-underline ${focusRing}`}
          >
            <span
              aria-hidden="true"
              className="h-[22px] w-[22px] rounded bg-cover bg-center"
              style={{ backgroundImage: "url('/logo.png')" }}
            />
            <span className="text-sm font-medium text-foreground tracking-tight">
              Buffalo Projects
            </span>
          </Link>

          {/* Right side */}
          <div className="flex items-center gap-5">
            {isAuthenticated ? (
              <>
                <Link
                  href="/app"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors sm:block ${focusRing}`}
                >
                  Cockpit
                </Link>
                <Link
                  href="/app/projects"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors md:block ${focusRing}`}
                >
                  Artifacts
                </Link>
                <Link
                  href="/app/log"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors lg:block ${focusRing}`}
                >
                  Log work
                </Link>
                <Link
                  href="/app/proof"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors lg:block ${focusRing}`}
                >
                  Proof page
                </Link>
                <Link
                  href="/app/opportunities"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors lg:block ${focusRing}`}
                >
                  Matches
                </Link>
                {builderMode === "cohort" && (
                  <Link
                    href="/app/cohort"
                    className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors lg:block ${focusRing}`}
                  >
                    Cohort
                  </Link>
                )}
                <Link
                  href={builderHandle ? `/b/${builderHandle}` : "/app"}
                  className={`hidden text-sm font-medium text-foreground sm:block ${focusRing}`}
                >
                  Open page &rarr;
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/how-it-works"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors sm:block ${focusRing}`}
                >
                  How it works
                </Link>
                <Link
                  href="/example"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors md:block ${focusRing}`}
                >
                  Example
                </Link>
                <Link
                  href="/cohorts"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors lg:block ${focusRing}`}
                >
                  Cohorts
                </Link>
                <Link
                  href="/signin"
                  className={`hidden text-sm text-foreground-secondary hover:text-foreground transition-colors sm:block ${focusRing}`}
                >
                  Sign in
                </Link>
                <Link
                  href="/join"
                  className={`hidden text-sm font-medium text-[#0A0D14] bg-[#EAEDF3] px-4 py-2 rounded-[12px] hover:bg-white transition-all shadow-[0_2px_12px_rgba(59,130,246,0.08)] sm:inline-flex ${focusRing}`}
                >
                  Start proof page
                </Link>
              </>
            )}

            {/* Mobile hamburger */}
            <button
              ref={hamburgerRef}
              onClick={() => setMobileOpen(!mobileOpen)}
              className={`sm:hidden flex flex-col items-center justify-center gap-[5px] min-w-[44px] min-h-[44px] p-2.5 -m-1.5 ${focusRing}`}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-menu"
            >
              {hamburgerIcon(mobileOpen)}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div
            id="public-mobile-menu"
            ref={menuRef}
            className="fixed inset-x-0 bottom-0 top-[60px] flex flex-col gap-1 overflow-y-auto border-t border-glass-border/50 bg-background px-6 py-5 shadow-2xl sm:hidden"
          >
            {isAuthenticated ? (
              <>
                <Link
                  href="/app"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Cockpit
                </Link>
                <Link
                  href="/app/projects"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Artifacts
                </Link>
                <Link
                  href="/app/log"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Log work
                </Link>
                <Link
                  href="/app/proof"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Proof page
                </Link>
                <Link
                  href="/app/opportunities"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Matches
                </Link>
                <Link
                  href={builderHandle ? `/b/${builderHandle}` : "/app"}
                  className={`text-sm text-foreground font-medium transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Open proof page
                </Link>
                <Link
                  href="/app/profile"
                  className={`text-sm text-foreground-secondary/70 hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Identity
                </Link>
                <Link
                  href="/app/integrations"
                  className={`text-sm text-foreground-secondary/70 hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Sources
                </Link>
                {builderMode === "cohort" && (
                  <Link
                    href="/app/cohort"
                    className={`text-sm text-foreground-secondary/70 hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                    onClick={closeMobile}
                  >
                    Cohort
                  </Link>
                )}
                <Link
                  href="/app/settings"
                  className={`text-sm text-foreground-secondary/70 hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Settings
                </Link>
                <div className="border-t border-glass-border/50 mt-2 pt-2">
                  <button
                    onClick={() => {
                      handleSignOut();
                      closeMobile();
                    }}
                    className={`text-sm text-foreground-secondary/70 hover:text-destructive transition-colors py-2.5 text-left ${focusRing}`}
                  >
                    Sign out
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/how-it-works"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  How it works
                </Link>
                <Link
                  href="/example"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Example
                </Link>
                <Link
                  href="/cohorts"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Cohorts
                </Link>
                <Link
                  href="/signin"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Sign in
                </Link>
                <Link
                  href="/join"
                  className={`text-sm text-primary font-medium transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Start proof page &rarr;
                </Link>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
