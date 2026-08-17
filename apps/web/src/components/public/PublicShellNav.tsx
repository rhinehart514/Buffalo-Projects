"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1267f5]";

/** Minimal public navigation for Buffalo Projects and its public utilities. */
export function PublicShellNav() {
  const pathname = usePathname();
  const tabs = [
    { href: "/", label: "Map" },
    { href: "/jobs", label: "Jobs" },
    { href: "/events", label: "Events" },
  ] as const;
  return (
    <header
      data-public-shell-nav
      className="fixed inset-x-0 top-0 z-50 h-14 border-b border-black/10 bg-[#fbfaf7]/90 text-[#101522] backdrop-blur-xl"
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
        <div className="flex items-center gap-1 rounded-full border border-black/10 bg-white/70 p-1 shadow-[0_5px_20px_rgba(20,30,50,.06)]">
          {tabs.map((tab) => {
            const current =
              pathname === tab.href ||
              (tab.href !== "/" && pathname.startsWith(`${tab.href}/`));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-8 items-center rounded-full px-3 text-[12px] ${current ? "bg-white font-medium text-[#1267f5] shadow-sm" : "text-[#667085] hover:text-[#101522]"} ${focusRing}`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/about"
            className={`hidden min-h-11 shrink-0 items-center text-[12px] text-[#667085] transition-colors hover:text-[#101522] md:inline-flex ${focusRing}`}
          >
            About
          </Link>
          <Link
            href="/#interest"
            className={`inline-flex min-h-9 shrink-0 items-center rounded-full bg-[#1267f5] px-4 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(18,103,245,.2)] ${focusRing}`}
          >
            Register interest
          </Link>
        </div>
      </nav>
    </header>
  );
}
