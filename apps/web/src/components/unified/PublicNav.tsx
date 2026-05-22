"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function PublicNav() {
  const pathname = usePathname();
  const { user, initialized, signOut, builderHandle } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const [mounted, setMounted] = useState(false);
  const isAuthenticated = mounted && initialized && !!user;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Tighten the public header only after the page starts moving.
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

  const shellClass = scrolled
    ? "border-border bg-background/92 shadow-sm"
    : "border-border/70 bg-background/90";

  const navLinkClass = `text-sm text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`;

  // Editor — floating pill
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
          &larr; My Project Page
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

  const hamburgerIcon = (open: boolean) => (
    <span className="flex flex-col items-center justify-center gap-[5px]">
      <span
        className={`block h-0.5 w-4 bg-foreground/60 transition-transform ${open ? "translate-y-[5px] rotate-45" : ""}`}
      />
      <span
        className={`block h-0.5 w-4 bg-foreground/60 transition-opacity ${open ? "opacity-0" : ""}`}
      />
      <span
        className={`block h-0.5 w-4 bg-foreground/60 transition-transform ${open ? "-translate-y-[5px] -rotate-45" : ""}`}
      />
    </span>
  );

  return (
    <header className="fixed left-0 right-0 top-0 z-50 px-4 pt-3 md:px-6">
      <nav aria-label="Main navigation">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-button focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
        >
          Skip to content
        </a>

        <div
          className={`buffalo-public-nav-shell mx-auto flex h-12 max-w-[1180px] items-center justify-between border px-3.5 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-200 ease-out md:px-4 ${shellClass}`}
        >
          {/* Logo */}
          <Link
            href="/"
            className={`flex min-w-0 items-center gap-2.5 rounded-control no-underline ${focusRing}`}
          >
            <span
              aria-hidden="true"
              className="size-7 shrink-0 rounded-control bg-cover bg-center grayscale ring-1 ring-border"
              style={{ backgroundImage: "url('/logo.png')" }}
            />
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              Buffalo Projects
            </span>
          </Link>

          {/* Right side */}
          <div className="flex items-center gap-3 md:gap-5">
            {isAuthenticated ? (
              <>
                <Link
                  href="/programs"
                  className={`hidden md:block ${navLinkClass}`}
                >
                  Programs
                </Link>
                <Link
                  href="/discover"
                  className={`hidden md:block ${navLinkClass}`}
                >
                  For orgs
                </Link>
                <Link
                  href="/mentors"
                  className={`hidden md:block ${navLinkClass}`}
                >
                  For mentors
                </Link>
                <Link
                  href="/developers"
                  className={`hidden lg:block ${navLinkClass}`}
                >
                  For developers
                </Link>
                <Link
                  href={builderHandle ? `/b/${builderHandle}` : "/app"}
                  className={`hidden sm:block ${navLinkClass}`}
                >
                  My work
                </Link>
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className={`buffalo-nav-action inline-flex px-4 sm:hidden ${focusRing}`}
                >
                  <Link href="/app">Open</Link>
                </Button>
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className={`buffalo-nav-action hidden px-4 sm:inline-flex ${focusRing}`}
                >
                  <Link href="/app">Open app</Link>
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/programs"
                  className={`hidden md:block ${navLinkClass}`}
                >
                  Programs
                </Link>
                <Link
                  href="/discover"
                  className={`hidden md:block ${navLinkClass}`}
                >
                  For orgs
                </Link>
                <Link
                  href="/mentors"
                  className={`hidden md:block ${navLinkClass}`}
                >
                  For mentors
                </Link>
                <Link
                  href="/developers"
                  className={`hidden lg:block ${navLinkClass}`}
                >
                  For developers
                </Link>
                <Link
                  href="/how-it-works"
                  className={`hidden sm:block ${navLinkClass}`}
                >
                  How it works
                </Link>
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className={`buffalo-nav-action inline-flex px-4 sm:hidden ${focusRing}`}
                >
                  <Link href="/signup?intent=project-page">Start</Link>
                </Button>
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className={`buffalo-nav-action hidden px-4 sm:inline-flex ${focusRing}`}
                >
                  <Link href="/signup?intent=project-page">Show your work</Link>
                </Button>
              </>
            )}

            {/* Mobile hamburger */}
            <Button
              type="button"
              ref={hamburgerRef}
              variant="ghost"
              size="icon-lg"
              onClick={() => setMobileOpen(!mobileOpen)}
              leftIcon={hamburgerIcon(mobileOpen)}
              className={`-m-1.5 hidden ${focusRing}`}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-menu"
            />
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div
            id="public-mobile-menu"
            ref={menuRef}
            className="fixed inset-x-3 bottom-3 top-20 flex flex-col gap-1 overflow-y-auto rounded-card border border-border bg-background/95 px-5 py-5 shadow-sm sm:hidden"
          >
            {isAuthenticated ? (
              <>
                <Link
                  href="/programs"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Programs
                </Link>
                <Link
                  href="/discover"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For orgs
                </Link>
                <Link
                  href="/mentors"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For mentors
                </Link>
                <Link
                  href="/developers"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For developers
                </Link>
                <Link
                  href="/agents"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For agents
                </Link>
                <Link
                  href="/example"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Example
                </Link>
                <Link
                  href="/how-it-works"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  How it works
                </Link>
                <Link
                  href={builderHandle ? `/b/${builderHandle}` : "/app"}
                  className={`text-sm text-foreground font-medium transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  My work
                </Link>
                <Link
                  href="/app"
                  className={`text-sm text-foreground font-medium transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Open app
                </Link>
                <div className="border-t border-border/50 mt-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleSignOut();
                      closeMobile();
                    }}
                    className={`h-auto justify-start px-0 py-2.5 text-sm text-foreground-secondary/70 hover:bg-transparent hover:text-destructive ${focusRing}`}
                  >
                    Sign out
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/programs"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Programs
                </Link>
                <Link
                  href="/discover"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For orgs
                </Link>
                <Link
                  href="/mentors"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For mentors
                </Link>
                <Link
                  href="/developers"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For developers
                </Link>
                <Link
                  href="/agents"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  For agents
                </Link>
                <Link
                  href="/example"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Example
                </Link>
                <Link
                  href="/how-it-works"
                  className={`text-sm text-foreground-secondary hover:text-foreground transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  How it works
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
                  className={`text-sm text-foreground font-medium transition-colors py-2.5 ${focusRing}`}
                  onClick={closeMobile}
                >
                  Drop a project &rarr;
                </Link>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
