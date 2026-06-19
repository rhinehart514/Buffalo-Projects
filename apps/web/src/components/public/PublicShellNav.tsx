"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { usePublicTheme } from "./PublicThemeProvider";

import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

// Cohort-first IA: lead with how the cohort works. Developers/Agents stay as
// secondary substrate. No Mentors link — that concept is the weekly speaker and
// the room now (/mentors redirects into /how-it-works).
const PRIMARY_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/developers", label: "Developers" },
  { href: "/agents", label: "Agents" },
];

const navLinkClass = `text-[13px] text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`;

/**
 * The shared public navigation. Works on every public page: wordmark + primary
 * IA on the left, account actions + light/dark toggle on the right, and an
 * accessible bottom-sheet mobile menu (focus trap, Escape, body-scroll lock).
 *
 * Uses only semantic token classes, so it renders correctly in both the
 * `.landing-light` and `.dark` scopes applied by PublicThemeProvider.
 */
export function PublicShellNav() {
  const pathname = usePathname();
  const { user, initialized } = useAuthStore();
  const { theme, toggleTheme } = usePublicTheme();

  const [mounted, setMounted] = useState(false);
  const isAuthenticated = mounted && initialized && !!user;

  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  // On the landing, the nav floats transparently over the cinematic dusk scene
  // (the backdrop carries its own top scrim for legibility). Every other public
  // page keeps the solid hairline bar.
  const isLanding = pathname === "/";

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close on Escape.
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

  // Close on route change.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock body scroll while the sheet is open.
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Focus trap inside the sheet.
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

  const themeToggle = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        theme === "light" ? "Switch to dark mode" : "Switch to light mode"
      }
      className={`flex size-8 items-center justify-center rounded-full border border-border text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
    >
      {theme === "light" ? (
        <Moon className="size-4" strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <Sun className="size-4" strokeWidth={1.8} aria-hidden="true" />
      )}
    </button>
  );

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
    <header
      className={
        isLanding
          ? "fixed inset-x-0 top-0 z-50 h-14 border-b border-transparent bg-transparent"
          : "fixed inset-x-0 top-0 z-50 h-14 border-b border-border bg-background/90 backdrop-blur-sm"
      }
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-button focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        Skip to content
      </a>

      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-4 px-6 md:px-10"
      >
        {/* Left — wordmark + primary IA */}
        <div className="flex min-w-0 items-center gap-7">
          <Link
            href="/"
            className={`shrink-0 text-[15px] font-semibold tracking-tight text-foreground no-underline ${focusRing}`}
          >
            Buffalo Projects
          </Link>
          <div className="hidden items-center gap-6 md:flex">
            {PRIMARY_LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? `text-[13px] font-medium text-foreground ${focusRing}`
                      : navLinkClass
                  }
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Right — account actions + theme toggle */}
        <div className="flex items-center gap-3 sm:gap-4">
          {isAuthenticated ? (
            <Link
              href="/app"
              className={`hidden text-[13px] font-medium text-foreground sm:inline ${focusRing}`}
            >
              Open workspace
            </Link>
          ) : (
            <>
              <Link
                href="/signin"
                className={`hidden sm:inline ${navLinkClass}`}
              >
                Sign in
              </Link>
              <Link
                href="/how-it-works"
                className={`hidden rounded-full bg-foreground px-3.5 py-1.5 text-[12.5px] font-medium text-background sm:inline ${focusRing}`}
              >
                Join a cohort
              </Link>
            </>
          )}

          {themeToggle}

          {/* Mobile hamburger */}
          <button
            type="button"
            ref={hamburgerRef}
            onClick={() => setMobileOpen((open) => !open)}
            className={`-m-1.5 flex size-9 items-center justify-center rounded-full md:hidden ${focusRing}`}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="public-shell-mobile-menu"
          >
            {hamburgerIcon(mobileOpen)}
          </button>
        </div>
      </nav>

      {/* Mobile sheet — bottom-anchored, lifted clear of the home indicator. */}
      {mobileOpen && (
        <div
          id="public-shell-mobile-menu"
          ref={menuRef}
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] top-20 z-50 flex flex-col gap-1 overflow-y-auto rounded-card border border-border bg-background/95 px-5 py-5 shadow-sm backdrop-blur-sm md:hidden"
        >
          {PRIMARY_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`py-3 text-sm text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
              onClick={closeMobile}
            >
              {link.label}
            </Link>
          ))}

          <div className="mt-2 border-t border-border/50 pt-2">
            {isAuthenticated ? (
              <Link
                href="/app"
                className={`block py-3 text-sm font-medium text-foreground ${focusRing}`}
                onClick={closeMobile}
              >
                Open workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/signin"
                  className={`block py-3 text-sm text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
                  onClick={closeMobile}
                >
                  Sign in
                </Link>
                <Link
                  href="/how-it-works"
                  className={`block py-3 text-sm font-medium text-foreground ${focusRing}`}
                  onClick={closeMobile}
                >
                  Join a cohort &rarr;
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
