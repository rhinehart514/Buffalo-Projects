"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground";
const linkClass = `text-[13px] text-foreground/60 transition-colors hover:text-foreground ${focusRing}`;

const LINKS = [
  { href: "/#format", label: "Open Cohorts" },
  { href: "/events", label: "Buffalo calendar" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
] as const;

export function PublicShellFooter() {
  const landing = usePathname() === "/";

  return (
    <footer
      className={
        landing
          ? "border-t border-white/20 bg-black text-white"
          : "border-t border-border bg-background text-foreground"
      }
    >
      <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <Link
          href="/"
          className={`text-[13px] font-semibold tracking-tight text-foreground ${focusRing}`}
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
