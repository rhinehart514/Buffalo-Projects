"use client";

import Link from "next/link";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

const LINKS = [
  { href: "/#mission", label: "Mission" },
  { href: "/#cohorts", label: "First room" },
  { href: "/events", label: "Calendar" },
] as const;

/** Minimal public navigation for Buffalo Projects and its first room. */
export function PublicShellNav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-14 border-b border-white/20 bg-black text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-3 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-5 px-6 md:px-10"
      >
        <Link
          href="/"
          className={`shrink-0 text-[15px] font-semibold tracking-tight ${focusRing}`}
        >
          Buffalo Projects
        </Link>
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`hidden shrink-0 text-[13px] text-white/60 transition-colors hover:text-white sm:inline ${focusRing}`}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/#interest"
            className={`shrink-0 border-b border-current pb-0.5 text-xs font-semibold sm:text-[13px] ${focusRing}`}
          >
            Register interest
          </Link>
        </div>
      </nav>
    </header>
  );
}
