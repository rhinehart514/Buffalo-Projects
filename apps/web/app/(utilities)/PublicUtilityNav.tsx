"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";

const utilityLinks = [
  { href: "/", label: "Map" },
  { href: "/jobs", label: "Jobs" },
  { href: "/events", label: "Events" },
] as const;

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1267f5]";

/** Shared route rail for Buffalo Projects' free public utilities. */
export function PublicUtilityNav() {
  const pathname = usePathname();

  return (
    <header
      data-public-utility-nav
      className="sticky top-0 z-50 border-b border-black/10 bg-[#fbfaf7]/90 text-[#101522] backdrop-blur-xl"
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
        <div className="mx-auto flex items-center gap-1 rounded-full border border-black/10 bg-white/76 p-1 shadow-[0_8px_28px_rgba(20,30,50,.07)]">
          {utilityLinks.map((link) => {
            const current =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-4 text-[12px] font-medium transition-colors ${focusRing} ${
                  current
                    ? "bg-white text-[#1267f5] shadow-[0_3px_12px_rgba(20,30,50,.09)]"
                    : "text-[#667085] hover:text-[#101522]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        <Link
          href="/methodology/jobs-and-events"
          className={`hidden min-h-11 shrink-0 items-center text-[12px] text-[#667085] hover:text-[#101522] md:inline-flex ${focusRing}`}
        >
          How sources work
        </Link>
        <span className="hidden text-[12px] text-[#667085] lg:inline">
          No account required
        </span>
      </nav>
    </header>
  );
}
