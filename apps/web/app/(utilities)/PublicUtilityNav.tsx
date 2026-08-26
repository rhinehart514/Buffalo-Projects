"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { PUBLIC_UTILITY_LINKS } from "@/components/public/publicNavigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]";

/** Shared route rail for Buffalo Projects' free public utilities. */
export function PublicUtilityNav() {
  const pathname = usePathname();

  if (pathname === "/jobs" || pathname === "/events") {
    return null;
  }

  return (
    <header
      data-public-utility-nav
      className="sticky top-0 z-50 border-b border-[var(--bp-border)] bg-[var(--bp-surface-translucent)] text-[var(--bp-text)] backdrop-blur-xl"
    >
      <nav
        aria-label="Buffalo Projects public tools"
        className="mx-auto flex h-16 w-full max-w-[1320px] items-center gap-4 px-4 sm:px-8"
      >
        <Link
          href="/"
          data-brand-link
          className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 text-[13px] font-semibold tracking-[0.08em] ${focusRing}`}
        >
          <BuffaloProjectsMark className="size-9" />
          <span className="hidden sm:inline">BUFFALO PROJECTS</span>
        </Link>
        <div className="mx-auto flex items-center gap-5 sm:gap-8">
          {PUBLIC_UTILITY_LINKS.map((link) => {
            const current =
              pathname === link.href ||
              (link.href !== "/" && pathname.startsWith(`${link.href}/`));
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`relative inline-flex min-h-11 shrink-0 items-center text-[12px] font-medium transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:bg-[var(--bp-signal-active)] after:transition-transform after:duration-[var(--bp-motion-move)] after:ease-[var(--bp-ease-settle)] motion-reduce:transition-none motion-reduce:after:transition-none ${focusRing} ${
                  current
                    ? "text-[var(--bp-text)] after:scale-x-100"
                    : "text-[var(--bp-text-muted)] after:scale-x-0 hover:text-[var(--bp-text)] hover:after:scale-x-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        <Link
          href="/methodology/jobs-and-events"
          className={`bp-hover-link hidden min-h-11 shrink-0 items-center text-[12px] text-[var(--bp-text-muted)] hover:text-[var(--bp-text)] md:inline-flex ${focusRing}`}
        >
          How sources work
        </Link>
        <span className="hidden text-[12px] text-[var(--bp-text-muted)] lg:inline">
          No account required
        </span>
      </nav>
    </header>
  );
}
