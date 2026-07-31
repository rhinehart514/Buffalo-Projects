"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground";

const LINKS = [
  { href: "/#format", label: "Format" },
  { href: "/#how-it-works", label: "In the room" },
  { href: "/events", label: "Buffalo calendar" },
] as const;

/** Minimal public navigation for Open Cohorts and published project pages. */
export function PublicShellNav() {
  const pathname = usePathname();
  const landing = pathname === "/";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 h-14 border-b ${
        landing
          ? "border-white/20 bg-black text-white"
          : "border-border bg-background text-foreground"
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-foreground focus:px-3 focus:py-2 focus:text-background"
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
              className={`hidden shrink-0 text-[13px] text-current opacity-65 transition-opacity hover:opacity-100 sm:inline ${focusRing}`}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/#interest"
            className={`shrink-0 border-b border-current pb-0.5 text-xs font-semibold sm:text-[13px] ${focusRing}`}
          >
            I’m interested
          </Link>
        </div>
      </nav>
    </header>
  );
}
