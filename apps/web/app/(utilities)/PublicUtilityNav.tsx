"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const utilityLinks = [
  { href: "/events", label: "Calendar" },
  { href: "/jobs", label: "Jobs" },
  { href: "/guides/learn-ai-buffalo", label: "AI guide" },
  { href: "/reports/buffalo-jobs-august-2026", label: "Jobs report" },
] as const;

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

/** Shared route rail for Buffalo Projects' free public utilities. */
export function PublicUtilityNav() {
  const pathname = usePathname();

  return (
    <header className="border-b border-border bg-black text-foreground">
      <nav
        aria-label="Buffalo Projects public tools"
        className="mx-auto flex h-14 w-full max-w-[1320px] items-center gap-5 px-5 sm:px-8"
      >
        <Link
          href="/"
          className={`inline-flex min-h-11 shrink-0 items-center text-[13px] font-semibold tracking-tight ${focusRing}`}
        >
          Buffalo Projects
        </Link>
        <div className="h-5 w-px shrink-0 bg-border" aria-hidden />
        <div className="flex min-w-0 flex-1 items-center gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {utilityLinks.map((link) => {
            const current =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center border-b text-[12px] transition-colors ${focusRing} ${
                  current
                    ? "border-foreground text-foreground"
                    : "border-transparent text-foreground-secondary hover:text-foreground"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/#interest"
            className={`ml-auto inline-flex min-h-11 shrink-0 items-center text-[12px] text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
          >
            Register interest
          </Link>
        </div>
      </nav>
    </header>
  );
}
