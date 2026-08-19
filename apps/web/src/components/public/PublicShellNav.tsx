"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { PUBLIC_UTILITY_LINKS } from "./publicNavigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]";

/** Minimal public navigation for Buffalo Projects and its public utilities. */
export function PublicShellNav() {
  const pathname = usePathname();
  const tabs = PUBLIC_UTILITY_LINKS.slice(0, 3);
  return (
    <header
      data-public-shell-nav
      className="bp-system fixed inset-x-0 top-0 z-50 h-14 border-b border-[var(--bp-border)] bg-[var(--bp-surface-translucent)] text-[var(--bp-text)] backdrop-blur-xl"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-3 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-4 px-4 md:px-8"
      >
        <Link
          href="/"
          data-brand-link
          className={`inline-flex min-h-11 shrink-0 items-center gap-2 text-[12px] font-semibold tracking-[.08em] ${focusRing}`}
        >
          <BuffaloProjectsMark className="size-8" />
          <span className="hidden sm:inline">BUFFALO PROJECTS</span>
        </Link>
        <div className="flex items-center gap-5 sm:gap-7">
          {tabs.map((tab) => {
            const current =
              pathname === tab.href ||
              (tab.href !== "/" && pathname.startsWith(`${tab.href}/`));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={`relative inline-flex min-h-11 items-center text-[12px] transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:bg-[var(--bp-signal-active)] after:transition-transform after:duration-[var(--bp-motion-move)] after:ease-[var(--bp-ease-settle)] motion-reduce:transition-none motion-reduce:after:transition-none ${current ? "font-semibold text-[var(--bp-text)] after:scale-x-100" : "text-[var(--bp-text-muted)] after:scale-x-0 hover:text-[var(--bp-text)] hover:after:scale-x-100"} ${focusRing}`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/about"
            aria-current={pathname === "/about" ? "page" : undefined}
            className={`relative hidden min-h-11 shrink-0 items-center text-[12px] transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:bg-[var(--bp-signal-active)] after:transition-transform after:duration-[var(--bp-motion-move)] after:ease-[var(--bp-ease-settle)] motion-reduce:transition-none motion-reduce:after:transition-none md:inline-flex ${pathname === "/about" ? "font-semibold text-[var(--bp-text)] after:scale-x-100" : "text-[var(--bp-text-muted)] after:scale-x-0 hover:text-[var(--bp-text)] hover:after:scale-x-100"} ${focusRing}`}
          >
            About
          </Link>
          <Link
            href="/open-cohort"
            className={`inline-flex min-h-9 shrink-0 items-center rounded-full bg-[var(--bp-signal-active)] px-4 text-xs font-semibold text-[var(--bp-on-signal)] shadow-[var(--bp-shadow-signal)] transition-[background-color,box-shadow,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] hover:-translate-y-px hover:bg-[var(--bp-signal-selected)] active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none ${focusRing}`}
          >
            Open Cohort
          </Link>
        </div>
      </nav>
    </header>
  );
}
