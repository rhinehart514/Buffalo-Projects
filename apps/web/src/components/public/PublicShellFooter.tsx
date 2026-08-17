"use client";

import Link from "next/link";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1267f5]";
const linkClass = `text-[12px] text-[#667085] transition-colors hover:text-[#101522] ${focusRing}`;

const LINKS = [
  { href: "/events", label: "Buffalo calendar" },
  { href: "/jobs", label: "Buffalo jobs" },
  { href: "/guides/learn-ai-buffalo", label: "Buffalo AI guide" },
  { href: "/reports/buffalo-jobs-august-2026", label: "Jobs report" },
  { href: "/methodology/jobs-and-events", label: "Methodology" },
  { href: "/about", label: "About" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
] as const;

export function PublicShellFooter() {
  return (
    <footer
      data-public-shell-footer
      className="border-t border-black/10 bg-[#f7f6f2] text-[#101522]"
    >
      <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <Link
          href="/"
          className={`text-[13px] font-semibold tracking-[.06em] text-[#101522] ${focusRing}`}
        >
          Buffalo Projects
        </Link>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
          <a
            href="https://x.com/buffaloprojects"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            X
          </a>
        </nav>
      </div>
    </footer>
  );
}
